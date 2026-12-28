import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Landmark, Percent, Upload } from "lucide-react";
import type { AppData, TaxPeriodMode } from "../types";
import type { Builder } from "../lib/builders";
import { buildExpensesCsv } from "../lib/fiken";
import { computeFinancialBreakdown, filterByTaxPeriod } from "../lib/finance";
import {
  BIMONTHLY_TERMS,
  ENGLISH_MONTHS,
  formatNok,
  getTermForMonth,
  todayIso,
} from "../lib/format";
import { parseBackupBuilders, parseBackupJson, serializeBackup } from "../lib/storage";

interface TaxTabProps {
  data: AppData;
  selectedYear: number;
  selectedMonth: number;
  onRestoreBackup: (restored: AppData, builders?: Builder[] | null) => void;
  desktopControlsTarget?: HTMLDivElement | null;
}

export function TaxTab({ data, selectedYear, selectedMonth, onRestoreBackup, desktopControlsTarget }: TaxTabProps) {
  const [mode, setMode] = useState<TaxPeriodMode>("bimonthly");
  const [year, setYear] = useState<number>(selectedYear);
  const [month, setMonth] = useState<number>(selectedMonth);
  const [term, setTerm] = useState<1 | 2 | 3 | 4 | 5 | 6>(() => getTermForMonth(selectedMonth).term);
  const [statusMsg, setStatusMsg] = useState<string>("");

  const filteredJobs = useMemo(
    () => filterByTaxPeriod(data.jobs, mode, year, month, term),
    [data.jobs, mode, year, month, term]
  );

  const filteredExpenses = useMemo(
    () => filterByTaxPeriod(data.expenses, mode, year, month, term),
    [data.expenses, mode, year, month, term]
  );

  const breakdown = useMemo(
    () => computeFinancialBreakdown(filteredJobs, filteredExpenses, data.settings, { invoicedOnly: true }),
    [filteredJobs, filteredExpenses, data.settings]
  );

  const triggerDownload = (filename: string, contents: string, mime: string) => {
    const blob = new Blob([contents], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const csv = buildExpensesCsv(filteredExpenses, data.jobs);
    const suffix =
      mode === "bimonthly"
        ? `${year}-term${term}`
        : mode === "month"
          ? `${year}-${String(month).padStart(2, "0")}`
          : String(year);
    triggerDownload(`mmaler-expenses-fiken-${suffix}.csv`, csv, "text/csv;charset=utf-8");
    setStatusMsg(`Exported ${filteredExpenses.length} expenses with Fiken Konto codes.`);
  };

  const handleExportJson = () => {
    const json = serializeBackup(data);
    triggerDownload(`mmaler-hq-backup-${todayIso()}.json`, json, "application/json");
    setStatusMsg("JSON backup downloaded.");
  };

  const handleImportJson = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const restored = parseBackupJson(text);
      if (!restored) {
        setStatusMsg("Invalid backup file.");
        return;
      }
      onRestoreBackup(restored, parseBackupBuilders(text));
      setStatusMsg("Backup restored cleanly.");
    } catch {
      setStatusMsg("Could not read backup file.");
    }
  };

  const taxControls = (
    <>
      {/* Period Mode Switcher */}
      <div className="grid grid-cols-3 gap-1 bg-white p-1 rounded-[14px] border border-[rgba(15,23,32,0.08)] lg:w-[340px]">
        {(
          [
            { id: "bimonthly", label: "MVA Terms" },
            { id: "month", label: "Monthly" },
            { id: "year", label: "Full Year" },
          ] as { id: TaxPeriodMode; label: string }[]
        ).map((m) => {
          const on = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className="h-9 rounded-[10px] text-[12.5px] font-semibold"
              style={{
                background: on ? "#11161C" : "transparent",
                color: on ? "#FFFFFF" : "#5A6572",
              }}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      {/* Period Selector */}
      <div className="grid grid-cols-2 gap-2 lg:flex">
        <select
          aria-label="Select year"
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className="h-11 px-3 rounded-[12px] bg-white border border-[rgba(15,23,32,0.08)] text-[#11161C] font-semibold"
        >
          {[year - 1, year, year + 1].map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>

        {mode === "bimonthly" ? (
          <select
            aria-label="Select MVA term"
            value={term}
            onChange={(e) => setTerm(Number(e.target.value) as 1 | 2 | 3 | 4 | 5 | 6)}
            className="h-11 px-3 rounded-[12px] bg-white border border-[rgba(15,23,32,0.08)] text-[#11161C] font-semibold"
          >
            {BIMONTHLY_TERMS.map((t) => (
              <option key={t.term} value={t.term}>
                {t.label}
              </option>
            ))}
          </select>
        ) : mode === "month" ? (
          <select
            aria-label="Select month"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="h-11 px-3 rounded-[12px] bg-white border border-[rgba(15,23,32,0.08)] text-[#11161C] font-semibold"
          >
            {ENGLISH_MONTHS.map((label, idx) => (
              <option key={label} value={idx + 1}>
                {label}
              </option>
            ))}
          </select>
        ) : (
          <div className="h-11 px-3 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.06)] flex items-center text-[13px] font-semibold text-[#5A6572]">
            Jan – Dec {year}
          </div>
        )}
      </div>

    </>
  );

  return (
    <div className="desk-page w-full max-w-[480px] mx-auto px-4 pb-28 flex flex-col gap-3">
      {desktopControlsTarget && createPortal(<div className="flex items-center gap-2">{taxControls}</div>, desktopControlsTarget)}
      <div className="lg:hidden flex flex-col gap-3">
      {/* Period Mode Switcher */}
      <div className="grid grid-cols-3 gap-1 bg-white p-1 rounded-[14px] border border-[rgba(15,23,32,0.08)]">
        {(
          [
            { id: "bimonthly", label: "MVA Terms" },
            { id: "month", label: "Monthly" },
            { id: "year", label: "Full Year" },
          ] as { id: TaxPeriodMode; label: string }[]
        ).map((m) => {
          const on = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className="h-9 rounded-[10px] text-[12.5px] font-semibold"
              style={{
                background: on ? "#11161C" : "transparent",
                color: on ? "#FFFFFF" : "#5A6572",
              }}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      {/* Period Selector */}
      <div className="grid grid-cols-2 gap-2">
        <select
          aria-label="Select year"
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className="h-11 px-3 rounded-[12px] bg-white border border-[rgba(15,23,32,0.08)] text-[#11161C] font-semibold"
        >
          {[year - 1, year, year + 1].map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>

        {mode === "bimonthly" ? (
          <select
            aria-label="Select MVA term"
            value={term}
            onChange={(e) => setTerm(Number(e.target.value) as 1 | 2 | 3 | 4 | 5 | 6)}
            className="h-11 px-3 rounded-[12px] bg-white border border-[rgba(15,23,32,0.08)] text-[#11161C] font-semibold"
          >
            {BIMONTHLY_TERMS.map((t) => (
              <option key={t.term} value={t.term}>
                {t.label}
              </option>
            ))}
          </select>
        ) : mode === "month" ? (
          <select
            aria-label="Select month"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="h-11 px-3 rounded-[12px] bg-white border border-[rgba(15,23,32,0.08)] text-[#11161C] font-semibold"
          >
            {ENGLISH_MONTHS.map((label, idx) => (
              <option key={label} value={idx + 1}>
                {label}
              </option>
            ))}
          </select>
        ) : (
          <div className="h-11 px-3 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.06)] flex items-center text-[13px] font-semibold text-[#5A6572]">
            Jan – Dec {year}
          </div>
        )}
      </div>

      </div>

      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:gap-6">
      {/* POT 1: MVA 25% (Cobalt) */}
      <section className="card-studio p-4 border-l-4" style={{ borderLeftColor: "#1E6BFF" }}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="w-8 h-8 rounded-[10px] flex items-center justify-center"
              style={{ background: "#EBF2FF", color: "#1554D6" }}
            >
              <Percent size={16} strokeWidth={2.1} />
            </span>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#1554D6]">
                MVA Pot · 25%
              </div>
              <div className="text-[12px] text-[#5A6572]">Invoiced &amp; paid jobs</div>
            </div>
          </div>
          <div className="stat-num font-mono-num text-[22px] font-semibold text-[#11161C]">
            {formatNok(breakdown.netMvaDue)}
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-[rgba(15,23,32,0.06)] flex flex-col gap-1.5 text-[13px]">
          <div className="flex justify-between">
            <span className="text-[#5A6572]">Output MVA collected (25%)</span>
            <span className="font-mono-num font-semibold text-[#11161C]">
              {formatNok(breakdown.outputMva)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#5A6572]">Input MVA deductible (expenses)</span>
            <span className="font-mono-num font-semibold text-[#087A54]">
              − {formatNok(breakdown.inputMva)}
            </span>
          </div>
        </div>
      </section>

      {/* POT 2: Income Tax Set-Aside (Saffron) */}
      <section className="card-studio p-4 border-l-4" style={{ borderLeftColor: "#E6A100" }}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="w-8 h-8 rounded-[10px] flex items-center justify-center"
              style={{ background: "#FEF7E0", color: "#8A6200" }}
            >
              <Landmark size={16} strokeWidth={2} />
            </span>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#8A6200]">
                Income Tax Pot · {data.settings.incomeTaxRate}%
              </div>
              <div className="text-[12px] text-[#5A6572]">Set aside from taxable profit</div>
            </div>
          </div>
          <div className="stat-num font-mono-num text-[22px] font-semibold text-[#11161C]">
            {formatNok(breakdown.incomeTaxPot)}
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-[rgba(15,23,32,0.06)] flex flex-col gap-1.5 text-[13px]">
          <div className="flex justify-between">
            <span className="text-[#5A6572]">Invoiced revenue ex MVA</span>
            <span className="font-mono-num font-semibold text-[#11161C]">
              {formatNok(breakdown.revenueExMva)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#5A6572]">Deductible expenses ex MVA</span>
            <span className="font-mono-num font-semibold text-[#C2410C]">
              − {formatNok(breakdown.expensesExMva)}
            </span>
          </div>
          <div className="flex justify-between pt-1 border-t border-[rgba(15,23,32,0.05)]">
            <span className="font-semibold text-[#11161C]">Taxable profit</span>
            <span className="font-mono-num font-semibold text-[#11161C]">
              {formatNok(breakdown.taxableProfit)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="font-semibold text-[#087A54]">Spendable after tax</span>
            <span className="font-mono-num font-semibold text-[#087A54]">
              {formatNok(breakdown.spendableProfit)}
            </span>
          </div>
        </div>
      </section>

      </div>

      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:gap-6 lg:items-start">
      <section className="hidden lg:flex card-studio p-5 flex-col gap-2.5">
        <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#5A6572] mb-1">Period breakdown</div>
        {[
          ["Invoiced revenue ex MVA", formatNok(breakdown.revenueExMva), "#11161C"],
          ["Output MVA collected (25%)", formatNok(breakdown.outputMva), "#1554D6"],
          ["Expenses ex MVA", formatNok(breakdown.expensesExMva), "#C2410C"],
          ["Input MVA deductible", formatNok(breakdown.inputMva), "#087A54"],
          ["Net MVA due", formatNok(breakdown.netMvaDue), "#1554D6"],
          ["Taxable profit", formatNok(breakdown.taxableProfit), "#11161C"],
          [`Income tax pot (${data.settings.incomeTaxRate}%)`, formatNok(breakdown.incomeTaxPot), "#8A6200"],
          ["Spendable after tax", formatNok(breakdown.spendableProfit), "#087A54"],
        ].map(([label, value, color]) => (
          <div key={label} className="flex items-center justify-between gap-3 py-2 border-b border-[rgba(15,23,32,0.05)] last:border-b-0 text-[14px]">
            <span className="text-[#5A6572] font-medium">{label}</span>
            <span className="font-mono-num font-semibold" style={{ color }}>{value}</span>
          </div>
        ))}
      </section>

      {/* Fiken CSV & JSON Backup Exports */}
      <section className="card-studio p-4 flex flex-col gap-2.5">
        <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#5A6572]">
          Fiken Export &amp; Phone Backup
        </div>

        {statusMsg && (
          <div className="px-3 py-2 rounded-[10px] bg-[#E6F7F1] text-[#087A54] text-[12.5px] font-semibold">
            {statusMsg}
          </div>
        )}

        <button
          type="button"
          onClick={handleExportCsv}
          className="w-full h-12 rounded-[12px] bg-[#11161C] text-white text-[14px] font-bold inline-flex items-center justify-center gap-2"
        >
          <Download size={16} />
          Export Expenses CSV (Fiken Konto)
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="h-11 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.08)] text-[#11161C] text-[13px] font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Download size={15} />
            JSON Backup
          </button>
          <label className="h-11 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.08)] text-[#11161C] text-[13px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
            <Upload size={15} />
            Restore JSON
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => handleImportJson(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>
      </section>
      </div>
    </div>
  );
}
