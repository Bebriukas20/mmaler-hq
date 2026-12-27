import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Clock, Pencil, Play, Square, Trash2, X } from "lucide-react";
import type { ActiveTimer, AppData, HourLog, Job, JobStatus, JobType } from "../types";
import { computeEffectiveHourlyRate } from "../lib/finance";
import { formatDateRange, formatNok, formatShortDate, parseDecimal, todayIso } from "../lib/format";
import {
  computeElapsedSeconds,
  formatMinutes,
  formatTimerClock,
  getNextStatus,
  getPipelineForJobType,
  isJobActive,
  isJobCompleted,
} from "../lib/jobs";
import { JobTypeBadge, StatusPill } from "./Icons";

type JobFilter = "active" | "workshop" | "all" | "completed";

interface JobsTabProps {
  data: AppData;
  selectedJobId: string | null;
  onSelectJobId: (id: string | null) => void;
  onAdvanceStatus: (jobId: string) => void;
  onSaveJob: (job: Job) => void;
  onDeleteJob: (jobId: string) => void;
  onStartTimer: (jobId: string | null) => void;
  onStopTimer: () => void;
  onAddHourLog: (log: HourLog) => void;
  onDeleteHourLog: (logId: string) => void;
  openAddJobSignal: number;
  openLogHoursSignal: number;
  addJobDefaultDate?: string | null;
}

export function JobsTab({
  data,
  selectedJobId,
  onSelectJobId,
  onAdvanceStatus,
  onSaveJob,
  onDeleteJob,
  onStartTimer,
  onStopTimer,
  onAddHourLog,
  onDeleteHourLog,
  openAddJobSignal,
  openLogHoursSignal,
  addJobDefaultDate,
}: JobsTabProps) {
  const [filter, setFilter] = useState<JobFilter>("active");
  const [editingJob, setEditingJob] = useState<Job | "new" | null>(null);
  const [logHoursOpen, setLogHoursOpen] = useState(false);
  const [timerJobChoice, setTimerJobChoice] = useState<string>("");
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (openAddJobSignal > 0) setEditingJob("new");
  }, [openAddJobSignal]);

  useEffect(() => {
    if (openLogHoursSignal > 0) setLogHoursOpen(true);
  }, [openLogHoursSignal]);

  useEffect(() => {
    if (!data.activeTimer) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [data.activeTimer]);

  const filteredJobs = useMemo(() => {
    return data.jobs
      .filter((j) => {
        if (filter === "active") return isJobActive(j);
        if (filter === "workshop") return j.jobType === "workshop";
        if (filter === "completed") return isJobCompleted(j);
        return true;
      })
      .sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate));
  }, [data.jobs, filter]);

  const selectedJob = useMemo(
    () => (selectedJobId ? data.jobs.find((j) => j.id === selectedJobId) ?? null : null),
    [data.jobs, selectedJobId]
  );

  const activeJobsForTimer = useMemo(
    () => data.jobs.filter((j) => isJobActive(j)),
    [data.jobs]
  );

  const activeTimer: ActiveTimer | null = data.activeTimer;
  const elapsedSec = activeTimer ? computeElapsedSeconds(activeTimer, nowMs) : 0;
  const timerJobName = activeTimer?.jobId
    ? data.jobs.find((j) => j.id === activeTimer.jobId)?.title ?? "Workshop shift"
    : "General Workshop";

  return (
    <div className="desk-page w-full max-w-[480px] mx-auto px-4 pb-28 flex flex-col gap-3">
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-12 lg:gap-4 lg:items-stretch">
      {/* Persisted Shift Timer Card */}
      <section
        className="card-studio p-3.5 lg:col-span-7 lg:flex lg:flex-col lg:justify-center"
        style={{
          borderColor: activeTimer ? "#0D9F6E" : "rgba(15,23,32,0.08)",
          background: activeTimer ? "#F3FCF8" : "#FFFFFF",
        }}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-7 h-7 rounded-[9px] flex items-center justify-center shrink-0"
              style={{
                background: activeTimer ? "#0D9F6E" : "#E6F7F1",
                color: activeTimer ? "#FFFFFF" : "#087A54",
              }}
            >
              <Clock size={15} strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <div className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#5A6572]">
                {activeTimer ? "Shift Timer Running" : "Shift Timer"}
              </div>
              {activeTimer && (
                <div className="text-[12.5px] font-semibold text-[#11161C] truncate">
                  {timerJobName}
                </div>
              )}
            </div>
          </div>

          {activeTimer ? (
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono-num text-[17px] font-semibold text-[#087A54]">
                {formatTimerClock(elapsedSec)}
              </span>
              <button
                type="button"
                onClick={onStopTimer}
                className="h-9 px-3 rounded-[10px] bg-[#11161C] text-white text-[12.5px] font-bold inline-flex items-center gap-1.5"
              >
                <Square size={12} fill="#FFFFFF" />
                Stop
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setLogHoursOpen(true)}
              className="text-[12.5px] font-semibold text-[#1554D6]"
            >
              + Manual hours
            </button>
          )}
        </div>

        {!activeTimer && (
          <div className="flex items-center gap-2">
            <select
              aria-label="Select job for shift timer"
              value={timerJobChoice}
              onChange={(e) => setTimerJobChoice(e.target.value)}
              className="flex-1 min-w-0 h-11 px-3 rounded-[11px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.08)] text-[#11161C] font-medium"
            >
              <option value="">General Workshop</option>
              {activeJobsForTimer.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onStartTimer(timerJobChoice || null)}
              className="shrink-0 h-11 px-4 rounded-[11px] bg-[#11161C] text-white text-[13.5px] font-bold inline-flex items-center gap-1.5"
            >
              <Play size={14} fill="#FFFFFF" />
              Start
            </button>
          </div>
        )}
      </section>

      {/* Filter Grid (no horizontal scroll) */}
      <div className="lg:col-span-5 lg:self-center grid grid-cols-4 gap-1.5 bg-white p-1 rounded-[14px] border border-[rgba(15,23,32,0.08)]">
        {(
          [
            { id: "active", label: "Active" },
            { id: "workshop", label: "Workshop" },
            { id: "all", label: "All" },
            { id: "completed", label: "Done" },
          ] as { id: JobFilter; label: string }[]
        ).map((f) => {
          const on = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className="h-9 rounded-[10px] text-[12.5px] font-semibold transition-colors"
              style={{
                background: on ? "#11161C" : "transparent",
                color: on ? "#FFFFFF" : "#5A6572",
              }}
            >
              {f.label}
            </button>
          );
        })}
      </div>
      </div>

      {/* Jobs List */}
      {filteredJobs.length === 0 ? (
        <div className="card-studio p-6 text-center">
          <p className="text-[14px] font-semibold text-[#11161C]">No jobs in this view</p>
          <button
            type="button"
            onClick={() => setEditingJob("new")}
            className="mt-3 h-10 px-4 rounded-[11px] bg-[#11161C] text-white text-[13px] font-bold"
          >
            Add Job
          </button>
        </div>
      ) : (
        <div className="jobs-grid flex flex-col gap-2 lg:grid lg:grid-cols-2 lg:gap-4">
          {filteredJobs.map((job) => {
            const next = getNextStatus(job);
            const rate = computeEffectiveHourlyRate(job, data.hourLogs, data.settings.hourlyBenchmarkExMva);
            return (
              <div key={job.id} className="card-studio p-3 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => onSelectJobId(job.id)}
                  className="w-full flex items-center gap-3 text-left"
                >
                  <JobTypeBadge jobType={job.jobType} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-semibold text-[#11161C] truncate">
                      {job.title}
                    </div>
                    <div className="text-[12.5px] font-medium text-[#5A6572] truncate">
                      {job.location || job.customer} · {formatDateRange(job.scheduledDate, job.endDate)}
                    </div>
                  </div>
                  <div className="shrink-0 flex flex-col items-end gap-1">
                    <span className="font-mono-num text-[13.5px] font-semibold text-[#11161C]">
                      {formatNok(job.quoteExMva)}
                    </span>
                    <StatusPill status={job.status} />
                  </div>
                </button>

                <div className="hidden lg:flex items-center gap-1" aria-hidden="true">
                  {getPipelineForJobType(job.jobType).map((step, i) => {
                    const idx = getPipelineForJobType(job.jobType).indexOf(job.status);
                    const done = i <= idx;
                    return (
                      <span
                        key={step}
                        title={step}
                        className="h-1.5 flex-1 rounded-full"
                        style={{ background: i === idx ? "#0D9F6E" : done ? "#9BD9C2" : "#EEF1F5" }}
                      />
                    );
                  })}
                </div>
                <div className="hidden lg:flex items-center justify-between text-[11.5px] font-semibold text-[#5A6572] -mt-1">
                  <span>{job.jobType === "workshop" ? "Workshop" : "On-site"} pipeline</span>
                  <span className="text-[#11161C]">{job.status}</span>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[rgba(15,23,32,0.06)]">
                  <div className="text-[12px] font-medium text-[#5A6572] truncate">
                    {rate.effectiveKrPerHour !== null ? (
                      <span
                        className="font-mono-num font-semibold"
                        style={{
                          color:
                            rate.status === "below"
                              ? "#C2410C"
                              : rate.status === "above"
                                ? "#087A54"
                                : "#11161C",
                        }}
                      >
                        {Math.round(rate.effectiveKrPerHour)} kr/h
                      </span>
                    ) : (
                      <span>{formatMinutes(rate.loggedMinutes)} logged</span>
                    )}
                    {rate.effectiveKrPerHour !== null && (
                      <span className="text-[#7B8794]">
                        {" "}
                        · {formatMinutes(rate.loggedMinutes)} (goal {data.settings.hourlyBenchmarkExMva})
                      </span>
                    )}
                  </div>

                  {next && (
                    <button
                      type="button"
                      onClick={() => onAdvanceStatus(job.id)}
                      className="shrink-0 h-8 px-2.5 rounded-[9px] bg-[#E6F7F1] text-[#087A54] text-[11.5px] font-bold inline-flex items-center gap-1 active:opacity-80"
                    >
                      <span>{next}</span>
                      <ArrowRight size={12} strokeWidth={2.3} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Job Detail Sheet */}
      {selectedJob && (
        <JobDetailSheet
          job={selectedJob}
          hourLogs={data.hourLogs.filter((h) => h.jobId === selectedJob.id)}
          benchmark={data.settings.hourlyBenchmarkExMva}
          activeTimer={data.activeTimer}
          onClose={() => onSelectJobId(null)}
          onAdvance={() => onAdvanceStatus(selectedJob.id)}
          onEdit={() => {
            setEditingJob(selectedJob);
            onSelectJobId(null);
          }}
          onDelete={() => {
            onDeleteJob(selectedJob.id);
            onSelectJobId(null);
          }}
          onStartTimer={() => onStartTimer(selectedJob.id)}
          onStopTimer={onStopTimer}
          onDeleteHourLog={onDeleteHourLog}
        />
      )}

      {/* Add / Edit Job Sheet */}
      {editingJob && (
        <JobFormSheet
          initial={editingJob === "new" ? null : editingJob}
          defaultDate={editingJob === "new" ? addJobDefaultDate ?? undefined : undefined}
          onClose={() => setEditingJob(null)}
          onSave={(job) => {
            onSaveJob(job);
            setEditingJob(null);
          }}
        />
      )}

      {/* Manual Log Hours Sheet */}
      {logHoursOpen && (
        <LogHoursSheet
          jobs={data.jobs}
          defaultJobId={selectedJobId}
          onClose={() => setLogHoursOpen(false)}
          onSave={(log) => {
            onAddHourLog(log);
            setLogHoursOpen(false);
          }}
        />
      )}
    </div>
  );
}

function JobDetailSheet({
  job,
  hourLogs,
  benchmark,
  activeTimer,
  onClose,
  onAdvance,
  onEdit,
  onDelete,
  onStartTimer,
  onStopTimer,
  onDeleteHourLog,
}: {
  job: Job;
  hourLogs: HourLog[];
  benchmark: number;
  activeTimer: ActiveTimer | null;
  onClose: () => void;
  onAdvance: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onStartTimer: () => void;
  onStopTimer: () => void;
  onDeleteHourLog: (id: string) => void;
}) {
  const pipeline = getPipelineForJobType(job.jobType);
  const currentIdx = pipeline.indexOf(job.status);
  const next = getNextStatus(job);
  const rate = computeEffectiveHourlyRate(job, hourLogs, benchmark);
  const mvaAmount = job.hasMva ? job.quoteExMva * 0.25 : 0;
  const isTimerOnThis = activeTimer?.jobId === job.id;

  return (
    <div className="sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Job details">
      <div className="sheet-panel safe-bottom" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 h-14 border-b border-[rgba(15,23,32,0.07)] shrink-0">
          <span className="text-[16px] font-bold text-[#11161C] truncate pr-2">{job.title}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onEdit}
              aria-label="Edit job"
              className="w-9 h-9 rounded-full bg-[#F7F8FA] flex items-center justify-center text-[#11161C]"
            >
              <Pencil size={16} strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close job details"
              className="w-9 h-9 rounded-full bg-[#F7F8FA] flex items-center justify-center text-[#5A6572]"
            >
              <X size={18} strokeWidth={2} />
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto overflow-x-hidden flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <JobTypeBadge jobType={job.jobType} size={40} />
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[#11161C] truncate">{job.customer}</div>
                <div className="text-[12.5px] text-[#5A6572] truncate">
                  {job.location} · {formatDateRange(job.scheduledDate, job.endDate)}
                </div>
              </div>
            </div>
            <StatusPill status={job.status} />
          </div>

          {/* Quote & Effective Rate */}
          <div className="grid grid-cols-2 gap-2">
            <div className="p-3 rounded-[14px] bg-[#F7F8FA]">
              <div className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#5A6572]">
                Quote ex MVA
              </div>
              <div className="font-mono-num text-[17px] font-semibold text-[#11161C] mt-0.5">
                {formatNok(job.quoteExMva)}
              </div>
              <div className="text-[11.5px] text-[#5A6572] mt-0.5">
                {job.hasMva ? `+ ${formatNok(mvaAmount)} MVA (25%)` : "MVA exempt (0%)"}
              </div>
            </div>

            <div className="p-3 rounded-[14px] bg-[#F7F8FA]">
              <div className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#5A6572]">
                Effective Rate
              </div>
              <div
                className="font-mono-num text-[17px] font-semibold mt-0.5"
                style={{
                  color:
                    rate.status === "below"
                      ? "#C2410C"
                      : rate.status === "above"
                        ? "#087A54"
                        : "#11161C",
                }}
              >
                {rate.effectiveKrPerHour !== null ? `${Math.round(rate.effectiveKrPerHour)} kr/h` : "—"}
              </div>
              <div className="text-[11.5px] text-[#5A6572] mt-0.5">
                Benchmark: {benchmark} kr/h ex MVA
              </div>
            </div>
          </div>

          {/* Pipeline Progress */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#5A6572] mb-2">
              {job.jobType === "workshop" ? "Workshop Refinishing Pipeline" : "On-Site Pipeline"}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {pipeline.map((step, i) => {
                const done = i <= currentIdx;
                const current = i === currentIdx;
                return (
                  <div
                    key={step}
                    className="px-2.5 py-2 rounded-[10px] text-[12px] font-semibold truncate"
                    style={{
                      background: current ? "#E6F7F1" : done ? "#F7F8FA" : "#FFFFFF",
                      color: current ? "#087A54" : done ? "#11161C" : "#7B8794",
                      border: current ? "1.5px solid #0D9F6E" : "1px solid rgba(15,23,32,0.07)",
                    }}
                  >
                    {i + 1}. {step}
                  </div>
                );
              })}
            </div>
          </div>

          {job.notes && (
            <div className="p-3 rounded-[12px] bg-[#F7F8FA] text-[13px] text-[#11161C]">
              <div className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#5A6572] mb-1">
                Notes
              </div>
              {job.notes}
            </div>
          )}

          {/* Logged Hours */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#5A6572]">
                Logged Hours ({formatMinutes(rate.loggedMinutes)})
              </span>
              {isTimerOnThis ? (
                <button
                  type="button"
                  onClick={onStopTimer}
                  className="text-[12px] font-bold text-[#C2410C]"
                >
                  Stop timer
                </button>
              ) : (
                !activeTimer && (
                  <button
                    type="button"
                    onClick={onStartTimer}
                    className="text-[12px] font-bold text-[#087A54]"
                  >
                    Start timer
                  </button>
                )
              )}
            </div>
            {hourLogs.length === 0 ? (
              <p className="text-[12.5px] text-[#7B8794]">No hours logged on this job yet.</p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {hourLogs.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between px-3 py-2 rounded-[10px] bg-[#F7F8FA] text-[12.5px]"
                  >
                    <div className="min-w-0">
                      <span className="font-mono-num font-semibold text-[#11161C]">
                        {formatMinutes(h.minutes)}
                      </span>
                      <span className="text-[#5A6572]"> · {formatShortDate(h.date)}</span>
                      {h.note && <span className="text-[#7B8794]"> · {h.note}</span>}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteHourLog(h.id)}
                      aria-label="Delete hour log"
                      className="text-[#7B8794] p-1"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Primary Actions */}
          <div className="flex flex-col gap-2 pt-1">
            {next && (
              <button
                type="button"
                onClick={onAdvance}
                className="w-full h-12 rounded-[14px] bg-[#0D9F6E] text-white text-[15px] font-bold inline-flex items-center justify-center gap-2"
              >
                <span>Move to {next}</span>
                <ArrowRight size={16} strokeWidth={2.3} />
              </button>
            )}
            <button
              type="button"
              onClick={onDelete}
              className="w-full h-11 rounded-[12px] bg-[#FFF0E9] text-[#C2410C] text-[13.5px] font-bold"
            >
              Delete Job
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function JobFormSheet({
  initial,
  defaultDate,
  onClose,
  onSave,
}: {
  initial: Job | null;
  defaultDate?: string;
  onClose: () => void;
  onSave: (job: Job) => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [customer, setCustomer] = useState(initial?.customer ?? "");
  const [location, setLocation] = useState(initial?.location ?? "");
  const [jobType, setJobType] = useState<JobType>(initial?.jobType ?? "exterior");
  const [status, setStatus] = useState<JobStatus>(initial?.status ?? "Booked");
  const [quoteText, setQuoteText] = useState(initial ? String(initial.quoteExMva) : "");
  const [hasMva, setHasMva] = useState(initial ? initial.hasMva : true);
  const [scheduledDate, setScheduledDate] = useState(initial?.scheduledDate ?? defaultDate ?? todayIso());
  const [endDate, setEndDate] = useState(initial?.endDate ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState("");

  const pipeline = getPipelineForJobType(jobType);

  const handleTypeChange = (nextType: JobType) => {
    setJobType(nextType);
    const nextPipe = getPipelineForJobType(nextType);
    if (!nextPipe.includes(status)) {
      setStatus(nextType === "workshop" ? "Collected" : "Booked");
    }
    if (nextType === "workshop" && !location) {
      setLocation("Workshop");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Enter a job title.");
      return;
    }
    const parsedQuote = parseDecimal(quoteText);
    if (!Number.isFinite(parsedQuote) || parsedQuote < 0) {
      setError("Enter a valid NOK quote (commas like 12500,50 work).");
      return;
    }
    onSave({
      id: initial?.id ?? `job-${crypto.randomUUID()}`,
      title: trimmedTitle,
      customer: customer.trim() || trimmedTitle,
      location: location.trim() || (jobType === "workshop" ? "Workshop" : "Sogn"),
      jobType,
      status,
      quoteExMva: Math.round(parsedQuote * 100) / 100,
      hasMva,
      scheduledDate: scheduledDate || todayIso(),
      endDate: endDate || undefined,
      notes: notes.trim() || undefined,
      createdAt: initial?.createdAt ?? new Date().toISOString(),
    });
  };

  return (
    <div className="sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={initial ? "Edit job" : "New job"}>
      <form className="sheet-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <div className="flex items-center justify-between px-4 h-14 border-b border-[rgba(15,23,32,0.07)] shrink-0">
          <button type="button" onClick={onClose} className="text-[14px] font-semibold text-[#5A6572]">
            Cancel
          </button>
          <span className="text-[17px] font-bold text-[#11161C]">{initial ? "Edit Job" : "New Job"}</span>
          <span className="w-12" />
        </div>

        <div className="p-4 overflow-y-auto overflow-x-hidden flex flex-col gap-3">
          {error && (
            <div className="px-3 py-2 rounded-[10px] bg-[#FFF0E9] text-[#C2410C] text-[13px] font-semibold">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[13px] font-semibold text-[#11161C] mb-1">
              Job title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Kitchen Fronts Spray"
              className="w-full h-12 px-3 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.1)] text-[#11161C]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[13px] font-semibold text-[#11161C] mb-1">
                Customer
              </label>
              <input
                type="text"
                value={customer}
                onChange={(e) => setCustomer(e.target.value)}
                placeholder="Client name"
                className="w-full h-12 px-3 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.1)] text-[#11161C]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#11161C] mb-1">
                Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Lærdal / Workshop"
                className="w-full h-12 px-3 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.1)] text-[#11161C]"
              />
            </div>
          </div>

          {/* 3-column Job Type Grid (never side-scrolls) */}
          <div>
            <label className="block text-[13px] font-semibold text-[#11161C] mb-1.5">
              Job type
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "exterior", label: "Exterior", tint: "#FFF0E9", border: "#F06429", text: "#C2410C" },
                  { id: "interior", label: "Interior", tint: "#FEF7E0", border: "#E6A100", text: "#8A6200" },
                  { id: "workshop", label: "Workshop", tint: "#EBF2FF", border: "#1E6BFF", text: "#1554D6" },
                ] as const
              ).map((opt) => {
                const on = jobType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleTypeChange(opt.id)}
                    className="h-11 rounded-[12px] text-[13px] font-bold transition-colors"
                    style={{
                      background: on ? opt.tint : "#F7F8FA",
                      color: on ? opt.text : "#5A6572",
                      border: on ? `1.5px solid ${opt.border}` : "1.5px solid transparent",
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[#11161C] mb-1">
              Quote ex MVA (NOK)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={quoteText}
              onChange={(e) => setQuoteText(e.target.value)}
              placeholder="e.g. 24500 or 24500,50"
              className="w-full h-12 px-3 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.1)] font-mono-num text-[#11161C]"
            />
            <label className="mt-2 inline-flex items-center gap-2 text-[13px] font-medium text-[#5A6572]">
              <input
                type="checkbox"
                checked={hasMva}
                onChange={(e) => setHasMva(e.target.checked)}
                className="w-4 h-4 accent-[#1E6BFF]"
              />
              Add 25% MVA on invoice
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[13px] font-semibold text-[#11161C] mb-1">
                Start date
              </label>
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full h-12 px-2.5 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.1)] text-[#11161C]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#11161C] mb-1">
                End date (optional)
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full h-12 px-2.5 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.1)] text-[#11161C]"
              />
            </div>
          </div>

          {/* 2-column Status Grid */}
          <div>
            <label className="block text-[13px] font-semibold text-[#11161C] mb-1.5">
              Status
            </label>
            <div className="grid grid-cols-2 gap-2">
              {pipeline.map((st) => {
                const on = status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatus(st)}
                    className="min-h-[44px] px-2.5 rounded-[12px] text-[12.5px] font-bold text-left truncate"
                    style={{
                      background: on ? "#E6F7F1" : "#F7F8FA",
                      color: on ? "#087A54" : "#5A6572",
                      border: on ? "1.5px solid #0D9F6E" : "1.5px solid transparent",
                    }}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[#11161C] mb-1">
              Notes (optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Paint code, coats, hardware..."
              className="w-full p-3 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.1)] text-[#11161C]"
            />
          </div>
        </div>

        <div className="p-4 border-t border-[rgba(15,23,32,0.07)] safe-bottom shrink-0">
          <button
            type="submit"
            className="w-full h-[52px] rounded-[14px] bg-[#11161C] text-white text-[16px] font-bold"
          >
            {initial ? "Save Changes" : "Save Job"}
          </button>
        </div>
      </form>
    </div>
  );
}

function LogHoursSheet({
  jobs,
  defaultJobId,
  onClose,
  onSave,
}: {
  jobs: Job[];
  defaultJobId: string | null;
  onClose: () => void;
  onSave: (log: HourLog) => void;
}) {
  const [jobId, setJobId] = useState<string>(defaultJobId ?? "");
  const [hoursText, setHoursText] = useState("2,5");
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const h = parseDecimal(hoursText);
    if (!Number.isFinite(h) || h <= 0) {
      setError("Enter hours worked (e.g. 2,5 or 4).");
      return;
    }
    onSave({
      id: `hr-${crypto.randomUUID()}`,
      jobId: jobId || null,
      date: date || todayIso(),
      minutes: Math.max(1, Math.round(h * 60)),
      note: note.trim() || undefined,
      createdAt: new Date().toISOString(),
    });
  };

  return (
    <div className="sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Log hours">
      <form className="sheet-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <div className="flex items-center justify-between px-4 h-14 border-b border-[rgba(15,23,32,0.07)] shrink-0">
          <button type="button" onClick={onClose} className="text-[14px] font-semibold text-[#5A6572]">
            Cancel
          </button>
          <span className="text-[17px] font-bold text-[#11161C]">Log Hours</span>
          <span className="w-12" />
        </div>

        <div className="p-4 flex flex-col gap-3 overflow-y-auto overflow-x-hidden">
          {error && (
            <div className="px-3 py-2 rounded-[10px] bg-[#FFF0E9] text-[#C2410C] text-[13px] font-semibold">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[13px] font-semibold text-[#11161C] mb-1">Job</label>
            <select
              value={jobId}
              onChange={(e) => setJobId(e.target.value)}
              className="w-full h-12 px-3 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.1)] text-[#11161C]"
            >
              <option value="">General Workshop</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[13px] font-semibold text-[#11161C] mb-1">Hours</label>
              <input
                type="text"
                inputMode="decimal"
                value={hoursText}
                onChange={(e) => setHoursText(e.target.value)}
                placeholder="e.g. 3,5"
                className="w-full h-12 px-3 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.1)] font-mono-num text-[#11161C]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#11161C] mb-1">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-12 px-2.5 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.1)] text-[#11161C]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[#11161C] mb-1">
              Note (optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Sanding, priming, spray coat..."
              className="w-full h-12 px-3 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.1)] text-[#11161C]"
            />
          </div>
        </div>

        <div className="p-4 border-t border-[rgba(15,23,32,0.07)] safe-bottom shrink-0">
          <button
            type="submit"
            className="w-full h-[52px] rounded-[14px] bg-[#11161C] text-white text-[16px] font-bold"
          >
            Save Hours
          </button>
        </div>
      </form>
    </div>
  );
}
