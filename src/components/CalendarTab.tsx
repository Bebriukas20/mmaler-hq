import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { Job } from "../types";
import {
  ENGLISH_WEEKDAYS_SHORT,
  formatDateRange,
  formatMonthYear,
  formatNok,
  formatShortDate,
  parseIsoDate,
  todayIso,
  toIsoDate,
} from "../lib/format";
import { JobTypeBadge, StatusPill } from "./Icons";

interface CalendarTabProps {
  jobs: Job[];
  onOpenJob: (job: Job) => void;
  onAddJob: () => void;
}

function jobCoversDate(job: Job, iso: string): boolean {
  if (!job.scheduledDate) return false;
  if (!job.endDate || job.endDate < job.scheduledDate) {
    return job.scheduledDate === iso;
  }
  return iso >= job.scheduledDate && iso <= job.endDate;
}

export function CalendarTab({ jobs, onOpenJob, onAddJob }: CalendarTabProps) {
  const today = todayIso();
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const selObj = parseIsoDate(selectedDate);
  const [viewYear, setViewYear] = useState<number>(selObj.getFullYear());
  const [viewMonth0, setViewMonth0] = useState<number>(selObj.getMonth()); // 0-based

  // 7-day strip (Mon..Sun containing selectedDate)
  const weekDays = useMemo(() => {
    const d = parseIsoDate(selectedDate);
    const dayOfWeek = (d.getDay() + 6) % 7; // Mon=0 .. Sun=6
    const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - dayOfWeek);
    return Array.from({ length: 7 }, (_, i) => {
      const cur = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      return {
        iso: toIsoDate(cur),
        weekday: ENGLISH_WEEKDAYS_SHORT[i],
        dayNum: cur.getDate(),
      };
    });
  }, [selectedDate]);

  // Month grid cells
  const monthCells = useMemo(() => {
    const first = new Date(viewYear, viewMonth0, 1);
    const leadingBlanks = (first.getDay() + 6) % 7; // Mon=0
    const daysInMonth = new Date(viewYear, viewMonth0 + 1, 0).getDate();
    const cells: ({ iso: string; dayNum: number } | null)[] = [];
    for (let i = 0; i < leadingBlanks; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ iso: toIsoDate(new Date(viewYear, viewMonth0, d)), dayNum: d });
    }
    return cells;
  }, [viewYear, viewMonth0]);

  const jobsOnSelectedDay = useMemo(
    () => jobs.filter((j) => jobCoversDate(j, selectedDate)),
    [jobs, selectedDate]
  );

  const monthJobs = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth0 + 1).padStart(2, "0")}`;
    return jobs
      .filter((j) => j.scheduledDate.startsWith(prefix) || (j.endDate && j.endDate.startsWith(prefix)))
      .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
  }, [jobs, viewYear, viewMonth0]);

  const stepMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth0 + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth0(dt.getMonth());
  };

  return (
    <div className="w-full max-w-[480px] mx-auto px-4 pb-28 flex flex-col gap-3">
      {/* 7-day strip */}
      <section className="card-studio p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#5A6572]">
            This Week
          </span>
          <button
            type="button"
            onClick={() => {
              setSelectedDate(today);
              const t = parseIsoDate(today);
              setViewYear(t.getFullYear());
              setViewMonth0(t.getMonth());
            }}
            className="text-[12px] font-semibold text-[#1554D6]"
          >
            Today
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {weekDays.map((w) => {
            const isSel = w.iso === selectedDate;
            const isToday = w.iso === today;
            const hasJob = jobs.some((j) => jobCoversDate(j, w.iso));
            return (
              <button
                key={w.iso}
                type="button"
                onClick={() => setSelectedDate(w.iso)}
                className="flex flex-col items-center justify-center py-2 rounded-[12px] min-h-[58px] transition-colors"
                style={{
                  background: isSel ? "#11161C" : isToday ? "#E6F7F1" : "#F7F8FA",
                  color: isSel ? "#FFFFFF" : "#11161C",
                }}
              >
                <span
                  className="text-[10.5px] font-semibold"
                  style={{ color: isSel ? "rgba(255,255,255,0.75)" : "#5A6572" }}
                >
                  {w.weekday}
                </span>
                <span className="font-mono-num text-[14px] font-semibold mt-0.5">{w.dayNum}</span>
                <span
                  className="mt-1 h-[3px] w-4 rounded-full"
                  style={{
                    background: hasJob ? (isSel ? "#F06429" : "#1E6BFF") : "transparent",
                  }}
                />
              </button>
            );
          })}
        </div>
      </section>

      {/* Monthly Schedule Grid */}
      <section className="card-studio p-3.5">
        <div className="flex items-center justify-between mb-3">
          <button
            type="button"
            onClick={() => stepMonth(-1)}
            aria-label="Previous calendar month"
            className="w-9 h-9 rounded-full bg-[#F7F8FA] flex items-center justify-center text-[#11161C]"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="text-[15px] font-bold text-[#11161C]">
            {formatMonthYear(viewYear, viewMonth0)}
          </span>
          <button
            type="button"
            onClick={() => stepMonth(1)}
            aria-label="Next calendar month"
            className="w-9 h-9 rounded-full bg-[#F7F8FA] flex items-center justify-center text-[#11161C]"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 mb-1">
          {ENGLISH_WEEKDAYS_SHORT.map((d) => (
            <div key={d} className="text-center text-[10.5px] font-bold text-[#7B8794] py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {monthCells.map((cell, idx) => {
            if (!cell) return <div key={`blank-${idx}`} className="h-10" />;
            const isSel = cell.iso === selectedDate;
            const isToday = cell.iso === today;
            const dayJobCount = jobs.filter((j) => jobCoversDate(j, cell.iso)).length;
            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => setSelectedDate(cell.iso)}
                className="h-10 rounded-[10px] flex flex-col items-center justify-center transition-colors"
                style={{
                  background: isSel ? "#11161C" : isToday ? "#E6F7F1" : "transparent",
                  color: isSel ? "#FFFFFF" : "#11161C",
                }}
              >
                <span className="font-mono-num text-[13px] font-semibold leading-none">
                  {cell.dayNum}
                </span>
                <span
                  className="mt-1 h-[3px] w-3.5 rounded-full"
                  style={{
                    background:
                      dayJobCount > 0 ? (isSel ? "#F06429" : "#0D9F6E") : "transparent",
                  }}
                />
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Day Schedule */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[15px] font-bold text-[#11161C]">
            Schedule · {formatShortDate(selectedDate)}
          </h2>
          <button
            type="button"
            onClick={onAddJob}
            className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#1554D6]"
          >
            <Plus size={14} strokeWidth={2.3} />
            Add job
          </button>
        </div>

        {jobsOnSelectedDay.length === 0 ? (
          <div className="card-studio p-4 text-center text-[13px] text-[#5A6572]">
            No jobs scheduled on {formatShortDate(selectedDate)}.
          </div>
        ) : (
          jobsOnSelectedDay.map((job) => (
            <button
              key={job.id}
              type="button"
              onClick={() => onOpenJob(job)}
              className="card-studio w-full px-3 py-2.5 flex items-center gap-3 text-left"
            >
              <JobTypeBadge jobType={job.jobType} size={36} />
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-semibold text-[#11161C] truncate">{job.title}</div>
                <div className="text-[12.5px] font-medium text-[#5A6572] truncate">
                  {job.location} · {formatDateRange(job.scheduledDate, job.endDate)}
                </div>
              </div>
              <div className="shrink-0 flex flex-col items-end gap-1">
                <span className="font-mono-num text-[13.5px] font-semibold text-[#11161C]">
                  {formatNok(job.quoteExMva)}
                </span>
                <StatusPill status={job.status} />
              </div>
            </button>
          ))
        )}
      </section>

      {/* Month Jobs Overview */}
      {monthJobs.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-[13px] font-bold uppercase tracking-[0.06em] text-[#5A6572] px-0.5">
            All in {formatMonthYear(viewYear, viewMonth0)} ({monthJobs.length})
          </h3>
          {monthJobs.map((job) => (
            <button
              key={job.id}
              type="button"
              onClick={() => onOpenJob(job)}
              className="card-studio w-full px-3 py-2 flex items-center justify-between gap-2 text-left"
            >
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[#11161C] truncate">{job.title}</div>
                <div className="text-[12px] text-[#5A6572]">
                  {formatDateRange(job.scheduledDate, job.endDate)} · {job.location}
                </div>
              </div>
              <StatusPill status={job.status} />
            </button>
          ))}
        </section>
      )}
    </div>
  );
}
