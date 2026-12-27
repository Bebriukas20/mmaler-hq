import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Landmark, Percent, Receipt, Wallet } from "lucide-react";
import type { AppData, Job, OverviewPeriod } from "../types";
import { buildCashflowSeries, computeFinancialBreakdown, filterByOverviewPeriod } from "../lib/finance";
import { formatDateRange, formatMonthYear, formatNok, formatNokCompact } from "../lib/format";
import { getJobLoggedMinutes, isJobActive } from "../lib/jobs";
import { JobTypeBadge, StatusPill } from "./Icons";
import { LiveSiteMonitor } from "./LiveSiteMonitor";
import { LiveSitePreview } from "./LiveSitePreview";

type SegmentId = "spendable" | "expenses" | "mva" | "tax";

interface OverviewTabProps {
  data: AppData;
  selectedYear: number;
  selectedMonth: number; // 1-based
  period: OverviewPeriod;
  onChangePeriod: (p: OverviewPeriod) => void;
  onStepMonth: (delta: number) => void;
  onSeeAllJobs: () => void;
  onOpenJob: (job: Job) => void;
  onOpenSettings: () => void;
  isDesktop?: boolean;
}

const SEGMENTS: {
  id: SegmentId;
  label: string;
  upperLabel: string;
  swatch: string;
  tintBg: string;
  tintText: string;
  Icon: typeof Wallet;
}[] = [
  {
    id: "spendable",
    label: "Spendable profit",
    upperLabel: "SPENDABLE PROFIT",
    swatch: "#0D9F6E",
    tintBg: "#E6F7F1",
    tintText: "#087A54",
    Icon: Wallet,
  },
  {
    id: "expenses",
    label: "Expenses",
    upperLabel: "EXPENSES",
    swatch: "#F06429",
    tintBg: "#FFF0E9",
    tintText: "#C2410C",
    Icon: Receipt,
  },
  {
    id: "mva",
    label: "MVA pot · 25%",
    upperLabel: "MVA POT · 25%",
    swatch: "#1E6BFF",
    tintBg: "#EBF2FF",
    tintText: "#1554D6",
    Icon: Percent,
  },
  {
    id: "tax",
    label: "Income tax",
    upperLabel: "INCOME TAX",
    swatch: "#E6A100",
    tintBg: "#FEF7E0",
    tintText: "#8A6200",
    Icon: Landmark,
  },
];

export function OverviewTab({
  data,
  selectedYear,
  selectedMonth,
  period,
  onChangePeriod,
  onStepMonth,
  onSeeAllJobs,
  onOpenJob,
  onOpenSettings,
  isDesktop = false,
}: OverviewTabProps) {
  const [selectedSeg, setSelectedSeg] = useState<SegmentId>("spendable");
  const [activeChartIdx, setActiveChartIdx] = useState<number>(3);

  const periodJobs = useMemo(
    () => filterByOverviewPeriod(data.jobs, period, selectedYear, selectedMonth),
    [data.jobs, period, selectedYear, selectedMonth]
  );

  const periodExpenses = useMemo(
    () => filterByOverviewPeriod(data.expenses, period, selectedYear, selectedMonth),
    [data.expenses, period, selectedYear, selectedMonth]
  );

  const breakdown = useMemo(
    () => computeFinancialBreakdown(periodJobs, periodExpenses, data.settings, { invoicedOnly: false }),
    [periodJobs, periodExpenses, data.settings]
  );

  const cashflow = useMemo(
    () => buildCashflowSeries(data.jobs, data.expenses, data.settings, selectedYear, selectedMonth, 4),
    [data.jobs, data.expenses, data.settings, selectedYear, selectedMonth]
  );

  const activeJobs = useMemo(
    () =>
      data.jobs
        .filter((j) => isJobActive(j))
        .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
        .slice(0, 6),
    [data.jobs]
  );

  const values: Record<SegmentId, number> = {
    spendable: Math.round(breakdown.spendableProfit),
    expenses: Math.round(breakdown.expensesInclMva),
    mva: Math.round(breakdown.netMvaDue),
    tax: Math.round(breakdown.incomeTaxPot),
  };

  const ringTotal = Math.max(
    0,
    values.spendable + values.expenses + values.mva + values.tax
  );
  const revBase = breakdown.revenueInclMva > 0 ? breakdown.revenueInclMva : ringTotal;

  // SVG Ring geometry (DESIGN-SPEC.md: viewBox 220x220, r=81, stroke=22, 6deg gap)
  const R = 81;
  const C = 2 * Math.PI * R; // 508.938
  const nonZeroSegs = SEGMENTS.filter((s) => values[s.id] > 0);
  const gapDeg = nonZeroSegs.length > 1 ? 6 : 0;
  const gapLen = (gapDeg / 360) * C;
  const usableLen = Math.max(0, C - gapLen * nonZeroSegs.length);

  let cursor = gapLen / 2;
  const arcs = nonZeroSegs.map((seg) => {
    const share = ringTotal > 0 ? values[seg.id] / ringTotal : 0;
    const len = Math.max(2, share * usableLen);
    const start = cursor;
    cursor += len + gapLen;
    return { seg, start, len };
  });

  const activeSegMeta = SEGMENTS.find((s) => s.id === selectedSeg) ?? SEGMENTS[0];
  const activeSegValue = values[selectedSeg];
  const activeSegPct = revBase > 0 ? Math.round((activeSegValue / revBase) * 100) : 0;

  // Cashflow SVG plot. The viewBox matches the container's real CSS pixel size
  // 1:1 (measured with ResizeObserver), so labels, the tooltip pill, strokes and
  // dots keep their true pixel size at every screen width. Height is fixed:
  // 124px on mobile (close to the previous ~113px, so the floating + button
  // does not cover the expenses/spendable line under the chart), 210px on desktop.
  // v1.1.3: the selected-month pill now sits above the mobile chart and adds ~29px, so
  // mobile drops from 124px to 92px to keep that caption clear of the floating + button.
  // The selected-month pill is an HTML element under the Cashflow heading, so the
  // top of the SVG only needs room for the top axis label.
  const chartBoxRef = useRef<HTMLDivElement>(null);
  const [chartSize, setChartSize] = useState<{ w: number; desktop: boolean }>(() => {
    const desktop = typeof window !== "undefined" && window.innerWidth >= 1024;
    return { w: desktop ? 640 : 340, desktop };
  });
  useEffect(() => {
    const el = chartBoxRef.current;
    if (!el) return;
    const update = () => {
      const desktop = window.innerWidth >= 1024;
      const measured = Math.round(el.getBoundingClientRect().width);
      const w = measured > 0 ? measured : desktop ? 640 : 340;
      setChartSize((prev) => (prev.w === w && prev.desktop === desktop ? prev : { w, desktop }));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);
  const chartW = chartSize.w;
  const chartH = chartSize.desktop ? 210 : 92;
  const padL = 40;
  const padR = 14;
  const padT = chartSize.desktop ? 14 : 10;
  const padB = 24;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const maxVal = Math.max(
    20000,
    ...cashflow.map((p) => Math.max(p.revenue, p.expenses, p.spendable))
  );
  const yMax = Math.ceil(maxVal / 10000) * 10000;
  const yTicks = [0, Math.round(yMax / 2), yMax];

  const xFor = (i: number) =>
    cashflow.length <= 1 ? padL + plotW / 2 : padL + (i / (cashflow.length - 1)) * plotW;
  const yFor = (v: number) => padT + plotH - (Math.max(0, v) / yMax) * plotH;

  const revPts = cashflow.map((p, i) => ({ x: xFor(i), y: yFor(p.revenue), p }));
  const expPts = cashflow.map((p, i) => ({ x: xFor(i), y: yFor(p.expenses), p }));

  const revPath = revPts.map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(" ");
  const expPath = expPts.map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(" ");
  const areaPath =
    revPts.length > 0
      ? `${revPath} L ${revPts[revPts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${revPts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : "";

  const clampedIdx = Math.min(Math.max(0, activeChartIdx), Math.max(0, cashflow.length - 1));
  const activePt = revPts[clampedIdx];
  const tooltipLabel = activePt ? `${activePt.p.label} · ${formatNok(activePt.p.revenue)}` : "";

  const activeJobCount = data.jobs.filter((j) => isJobActive(j)).length;
  let loggedMinutesTotal = 0;
  let quotedForHours = 0;
  for (const j of periodJobs) {
    const m = getJobLoggedMinutes(j.id, data.hourLogs);
    if (m > 0 && j.quoteExMva > 0) {
      loggedMinutesTotal += m;
      quotedForHours += j.quoteExMva;
    }
  }
  const effectiveKrH = loggedMinutesTotal > 0 ? quotedForHours / (loggedMinutesTotal / 60) : null;

  const periodHeading =
    period === "month"
      ? "MONTH BREAKDOWN"
      : period === "year"
        ? `${selectedYear} BREAKDOWN`
        : "ALL-TIME BREAKDOWN";

  return (
    <div className="desk-page w-full max-w-[480px] mx-auto px-4 pb-28 flex flex-col gap-3">
      {/* Period switcher + Month stepper */}
      <div className="lg:hidden flex items-center justify-between gap-2">
        <div className="grid grid-cols-3 bg-white border border-[rgba(15,23,32,0.08)] rounded-full p-0.5">
          {(
            [
              { id: "month", label: "Month" },
              { id: "year", label: "Year" },
              { id: "all", label: "All" },
            ] as { id: OverviewPeriod; label: string }[]
          ).map((p) => {
            const on = period === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onChangePeriod(p.id)}
                className="px-3 h-8 rounded-full text-[12px] font-semibold transition-colors whitespace-nowrap"
                style={{
                  background: on ? "#11161C" : "transparent",
                  color: on ? "#FFFFFF" : "#5A6572",
                }}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {period === "month" && (
          <div className="flex items-center gap-1 bg-white border border-[rgba(15,23,32,0.08)] rounded-full px-1.5 h-9">
            <button
              type="button"
              onClick={() => onStepMonth(-1)}
              aria-label="Previous month"
              className="w-7 h-7 rounded-full flex items-center justify-center text-[#5A6572] active:bg-[#F7F8FA]"
            >
              <ChevronLeft size={16} strokeWidth={2} />
            </button>
            <span className="text-[12.5px] font-semibold text-[#11161C] px-1 whitespace-nowrap">
              {formatMonthYear(selectedYear, selectedMonth - 1)}
            </span>
            <button
              type="button"
              onClick={() => onStepMonth(1)}
              aria-label="Next month"
              className="w-7 h-7 rounded-full flex items-center justify-center text-[#5A6572] active:bg-[#F7F8FA]"
            >
              <ChevronRight size={16} strokeWidth={2} />
            </button>
          </div>
        )}
      </div>

      {/* Demo sample data banner */}
      {data.isSampleData && (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-[14px] bg-[#FEF7E0] border border-[rgba(230,161,0,0.22)]">
          <span className="text-[12.5px] font-semibold text-[#8A6200]">
            Showing sample demo data
          </span>
          <button
            type="button"
            onClick={onOpenSettings}
            className="text-[12px] font-bold text-[#8A6200] underline underline-offset-2 shrink-0"
          >
            Clear in Settings
          </button>
        </div>
      )}

      {/* HERO CARD: Segmented Radial Ring + 2x2 Legend + Cashflow Line Chart */}
      <section className="card-hero px-3.5 pt-3 pb-3 lg:bg-transparent lg:border-0 lg:shadow-none lg:p-0 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-stretch">
        <div className="flex items-center justify-between gap-2 mb-1 lg:hidden">
          <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#5A6572]">
            {periodHeading}
          </span>
          <span className="text-[12px] font-medium text-[#5A6572]">
            Revenue{" "}
            <strong className="font-mono-num font-semibold text-[#11161C]">
              {formatNok(breakdown.revenueInclMva)}
            </strong>
          </span>
        </div>

        <div className="lg:col-span-5 lg:card-hero lg:px-5 lg:pt-4 lg:pb-5 flex flex-col">
        <div className="hidden lg:flex items-center justify-between gap-2 mb-1">
          <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#5A6572]">
            {periodHeading}
          </span>
          <span className="text-[12px] font-medium text-[#5A6572]">
            Revenue{" "}
            <strong className="font-mono-num font-semibold text-[#11161C]">
              {formatNok(breakdown.revenueInclMva)}
            </strong>
          </span>
        </div>
        <div className="overview-ring relative mx-auto flex items-center justify-center my-1 lg:my-3">
          <svg viewBox="0 0 220 220" width="192" height="192" role="img" aria-label="Financial breakdown ring">
            <circle cx="110" cy="110" r={R} fill="none" stroke="#EEF1F5" strokeWidth="22" />
            <g transform="rotate(-90 110 110)">
              {arcs.map(({ seg, start, len }) => {
                const isSelected = selectedSeg === seg.id;
                return (
                  <circle
                    key={seg.id}
                    cx="110"
                    cy="110"
                    r={R}
                    fill="none"
                    stroke={seg.swatch}
                    strokeWidth={isSelected ? 25 : 22}
                    strokeLinecap="butt"
                    strokeDasharray={`${len.toFixed(2)} ${(C - len).toFixed(2)}`}
                    strokeDashoffset={`${(-start).toFixed(2)}`}
                    style={{
                      cursor: "pointer",
                      transition: "stroke-width 180ms ease-out, opacity 180ms ease-out",
                      opacity: isSelected ? 1 : 0.9,
                    }}
                    onClick={() => setSelectedSeg((prev) => (prev === seg.id ? "spendable" : seg.id))}
                  />
                );
              })}
            </g>
          </svg>

          {/* Centre Readout */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-7 text-center">
            {revBase <= 0 ? (
              <>
                <span className="text-[10px] font-bold uppercase tracking-[0.07em] text-[#5A6572]">
                  NO REVENUE YET
                </span>
                <span className="ring-num font-mono-num text-[22px] font-semibold text-[#11161C] mt-0.5">
                  0 kr
                </span>
              </>
            ) : (
              <>
                <span
                  className="text-[9.5px] font-bold uppercase tracking-[0.07em] leading-tight"
                  style={{ color: activeSegMeta.tintText }}
                >
                  {activeSegMeta.upperLabel}
                </span>
                <div className="mt-0.5 flex items-baseline justify-center gap-0.5 leading-none">
                  <span className="ring-num font-mono-num text-[22px] font-semibold tracking-[-0.04em] text-[#11161C]">
                    {formatNok(activeSegValue, { suffix: false })}
                  </span>
                  <span className="font-mono-num text-[13px] font-medium text-[#5A6572]">kr</span>
                </div>
                <span
                  className="mt-1.5 inline-flex items-center justify-center px-2 h-5 rounded-full text-[11px] font-bold"
                  style={{ background: activeSegMeta.tintBg, color: activeSegMeta.tintText }}
                >
                  {activeSegPct}% of rev
                </span>
              </>
            )}
          </div>
        </div>

        {/* 2x2 Interactive Legend Grid */}
        <div className="grid grid-cols-2 gap-2 mt-2">
          {SEGMENTS.map((seg) => {
            const val = values[seg.id];
            const pct = revBase > 0 ? Math.round((val / revBase) * 100) : 0;
            const isSelected = selectedSeg === seg.id;
            const Icon = seg.Icon;
            return (
              <button
                key={seg.id}
                type="button"
                onClick={() => setSelectedSeg((prev) => (prev === seg.id ? "spendable" : seg.id))}
                className="flex items-center gap-2 px-2 py-1.5 rounded-[12px] text-left min-h-[44px] transition-colors"
                style={{
                  background: isSelected ? seg.tintBg : "#F7F8FA",
                  border: isSelected ? `1.5px solid ${seg.swatch}` : "1.5px solid transparent",
                }}
              >
                <span
                  className="shrink-0 w-[30px] h-[30px] rounded-[10px] flex items-center justify-center"
                  style={{
                    background: isSelected ? seg.swatch : seg.tintBg,
                    color: isSelected ? "#FFFFFF" : seg.tintText,
                  }}
                >
                  <Icon size={15} strokeWidth={1.9} />
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#5A6572] truncate leading-tight">
                    {seg.label}
                  </div>
                  <div className="flex items-baseline gap-1.5 leading-tight mt-0.5">
                    <span className="kpi-num font-mono-num text-[12.5px] font-semibold text-[#11161C]">
                      {formatNok(val, { suffix: false })}
                    </span>
                    <span className="text-[11px] font-semibold text-[#7B8794]">{pct}%</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        </div>

        <div className="lg:col-span-7 lg:card-hero lg:px-5 lg:pt-4 lg:pb-5 flex flex-col">
        {/* Cashflow Line Chart */}
        <div className="mt-3 pt-3 border-t border-[rgba(15,23,32,0.07)] lg:mt-0 lg:pt-0 lg:border-t-0">
          <div className="flex items-start justify-between gap-2 mb-1.5 lg:mb-2">
            <div className="flex flex-col items-start gap-1.5 lg:gap-2">
              <span className="text-[13px] font-bold text-[#11161C]">Cashflow</span>
              {activePt && (
                <span
                  className="cashflow-month-pill inline-flex items-center rounded-full bg-[#11161C] px-3 py-1 text-[12.5px] font-medium leading-none text-white font-mono-num tabular-nums lg:h-[31px] lg:px-3.5 lg:text-[14px]"
                  data-testid="cashflow-month-pill"
                >
                  {tooltipLabel}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 pt-0.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5A6572]">
                <span className="inline-block w-3.5 h-[3px] rounded-full bg-[#1E6BFF]" />
                Revenue
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5A6572]">
                <span
                  className="inline-block w-3.5 h-0"
                  style={{ borderTop: "2px dashed #F06429" }}
                />
                Expenses
              </span>
            </div>
          </div>

          <div ref={chartBoxRef} className="w-full">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            width={chartW}
            height={chartH}
            className="cashflow-chart block select-none"
            style={{ width: "100%", height: chartH }}
            role="img"
            aria-label="4-month cashflow chart"
          >
            <defs>
              <linearGradient id="mmalerRevArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1E6BFF" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#1E6BFF" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Horizontal gridlines */}
            {yTicks.map((tick) => {
              const y = yFor(tick);
              return (
                <g key={tick}>
                  <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="#EEF1F5" strokeWidth={1} />
                  <text
                    x={padL - 7}
                    y={y + 4}
                    textAnchor="end"
                    fill="#7B8794"
                    fontSize={chartSize.desktop ? 12.5 : 11.5}
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {formatNokCompact(tick)}
                  </text>
                </g>
              );
            })}

            {/* Area & lines */}
            {areaPath && <path d={areaPath} fill="url(#mmalerRevArea)" />}
            {expPath && (
              <path
                d={expPath}
                fill="none"
                stroke="#F06429"
                strokeWidth={2}
                strokeDasharray="4 3.5"
                strokeLinecap="round"
              />
            )}
            {revPath && (
              <path
                d={revPath}
                fill="none"
                stroke="#1E6BFF"
                strokeWidth={chartSize.desktop ? 2.5 : 2.25}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Active vertical guide */}
            {activePt && (
              <g>
                <line
                  x1={activePt.x}
                  y1={padT - 2}
                  x2={activePt.x}
                  y2={padT + plotH}
                  stroke="#1E6BFF"
                  strokeOpacity="0.28"
                  strokeWidth={1.2}
                />
              </g>
            )}

            {/* Interactive data points */}
            {revPts.map((pt, i) => {
              const isAct = i === clampedIdx;
              return (
                <g
                  key={pt.p.key}
                  style={{ cursor: "pointer" }}
                  onClick={() => setActiveChartIdx(i)}
                >
                  <rect
                    x={pt.x - 24}
                    y={padT}
                    width={48}
                    height={plotH + padB}
                    fill="transparent"
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={chartSize.desktop ? (isAct ? 6 : 5) : isAct ? 5.5 : 4.5}
                    fill={isAct ? "#1E6BFF" : "#FFFFFF"}
                    stroke={isAct ? "#FFFFFF" : "#1E6BFF"}
                    strokeWidth={2}
                  />
                  <text
                    x={pt.x}
                    y={chartH - 6}
                    textAnchor="middle"
                    fill={isAct ? "#11161C" : "#7B8794"}
                    fontSize={chartSize.desktop ? 13 : 12}
                    fontWeight={isAct ? "700" : "600"}
                    fontFamily="Barlow, sans-serif"
                  >
                    {pt.p.label}
                  </text>
                </g>
              );
            })}
          </svg>
          </div>

          {activePt && (
            <div className="mt-1 flex items-center justify-between text-[11.5px] font-medium text-[#5A6572] px-1">
              <span>
                {activePt.p.label} expenses:{" "}
                <strong className="font-mono-num text-[#C2410C]">
                  {formatNok(activePt.p.expenses)}
                </strong>
              </span>
              <span>
                Spendable:{" "}
                <strong className="font-mono-num text-[#087A54]">
                  {formatNok(activePt.p.spendable)}
                </strong>
              </span>
            </div>
          )}
        </div>

        <div className="hidden lg:grid grid-cols-3 gap-3 mt-auto pt-4">
          <div className="rounded-[14px] bg-[#F7F8FA] px-3.5 py-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#5A6572]">Revenue ex MVA</div>
            <div className="stat-num font-mono-num text-[18px] font-semibold text-[#11161C] mt-1">{formatNok(breakdown.revenueExMva)}</div>
          </div>
          <div className="rounded-[14px] bg-[#F7F8FA] px-3.5 py-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#5A6572]">Effective kr/h</div>
            <div className="stat-num font-mono-num text-[18px] font-semibold text-[#11161C] mt-1">
              {effectiveKrH !== null ? `${Math.round(effectiveKrH)} kr/h` : "—"}
            </div>
            <div className="text-[11.5px] text-[#5A6572] mt-0.5">Goal {data.settings.hourlyBenchmarkExMva} kr/h ex MVA</div>
          </div>
          <div className="rounded-[14px] bg-[#F7F8FA] px-3.5 py-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#5A6572]">Active jobs</div>
            <div className="stat-num font-mono-num text-[18px] font-semibold text-[#11161C] mt-1">{activeJobCount}</div>
          </div>
        </div>
        </div>
      </section>

      {/* Active Jobs (2-line cards) */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[15px] font-bold text-[#11161C]">Active jobs</h2>
          <button
            type="button"
            onClick={onSeeAllJobs}
            className="text-[13px] font-semibold text-[#1554D6]"
          >
            See all
          </button>
        </div>

        {activeJobs.length === 0 ? (
          <div className="card-studio p-5 text-center">
            <p className="text-[14px] font-semibold text-[#11161C]">No active jobs yet</p>
            <p className="text-[12.5px] text-[#5A6572] mt-1">
              Tap the + button to add an on-site or workshop refinishing job.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2 active-jobs-grid lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-4">
            {activeJobs.map((job, jobIdx) => (
              <button
                key={job.id}
                type="button"
                onClick={() => onOpenJob(job)}
                className={`card-studio w-full px-3 py-2.5 lg:px-4 lg:py-3.5 items-center gap-3 text-left active:bg-[#F7F8FA] transition-colors ${jobIdx >= 4 ? "hidden lg:flex" : "flex"}`}
              >
                <JobTypeBadge jobType={job.jobType} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-semibold text-[#11161C] truncate leading-snug">
                    {job.title}
                  </div>
                  <div className="text-[12.5px] font-medium text-[#5A6572] truncate leading-snug">
                    {job.location || job.customer} · {formatDateRange(job.scheduledDate, job.endDate)}
                  </div>
                </div>
                <div className="shrink-0 flex flex-col items-end gap-1">
                  <span className="font-mono-num text-[13.5px] font-semibold text-[#11161C] leading-none">
                    {formatNok(job.quoteExMva)}
                  </span>
                  <StatusPill status={job.status} />
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Desktop-only live mmaler.no monitor (v1.2.0). Not mounted on mobile. */}
      {isDesktop && <LiveSiteMonitor />}

      {/* Desktop-only framed live mmaler.no preview (v1.2.1). Not mounted on mobile. */}
      {isDesktop && <LiveSitePreview />}
    </div>
  );
}
