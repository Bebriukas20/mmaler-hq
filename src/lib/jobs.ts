import type { ActiveTimer, HourLog, Job, JobStatus, JobType, OnSiteStatus, WorkshopStatus } from "../types";

export const ON_SITE_PIPELINE: OnSiteStatus[] = [
  "Lead",
  "Quoted",
  "Booked",
  "In Progress",
  "Invoiced",
  "Paid",
];

export const WORKSHOP_PIPELINE: WorkshopStatus[] = [
  "Lead",
  "Quoted",
  "Collected",
  "Prepping & Spraying",
  "Ready for Delivery",
  "Delivered & Invoiced",
  "Paid",
];

export function getPipelineForJobType(jobType: JobType): JobStatus[] {
  return jobType === "workshop" ? WORKSHOP_PIPELINE : ON_SITE_PIPELINE;
}

export function getNextStatus(job: Pick<Job, "jobType" | "status">): JobStatus | null {
  const pipe = getPipelineForJobType(job.jobType);
  const idx = pipe.indexOf(job.status);
  if (idx === -1 || idx >= pipe.length - 1) return null;
  return pipe[idx + 1];
}

export function isJobCompleted(job: Pick<Job, "status">): boolean {
  return job.status === "Paid";
}

export function isJobActive(job: Pick<Job, "status">): boolean {
  return job.status !== "Paid";
}

export function isJobInvoicedOrPaid(job: Pick<Job, "status">): boolean {
  return job.status === "Invoiced" || job.status === "Delivered & Invoiced" || job.status === "Paid";
}

export interface StatusStyle {
  bg: string;
  text: string;
  shortLabel: string;
  iconKey: "lead" | "quoted" | "booked" | "progress" | "invoiced" | "paid";
}

export function getStatusStyle(status: JobStatus): StatusStyle {
  switch (status) {
    case "Lead":
      return { bg: "#EEF1F5", text: "#3D4752", shortLabel: "Lead", iconKey: "lead" };
    case "Quoted":
      return { bg: "#FEF7E0", text: "#8A6200", shortLabel: "Quoted", iconKey: "quoted" };
    case "Booked":
    case "Collected":
      return { bg: "#EBF2FF", text: "#1554D6", shortLabel: status, iconKey: "booked" };
    case "In Progress":
    case "Prepping & Spraying":
      return {
        bg: "#FFF0E9",
        text: "#C2410C",
        shortLabel: status === "Prepping & Spraying" ? "Spraying" : "In progress",
        iconKey: "progress",
      };
    case "Ready for Delivery":
      return { bg: "#FEF7E0", text: "#8A6200", shortLabel: "Ready", iconKey: "invoiced" };
    case "Invoiced":
    case "Delivered & Invoiced":
      return {
        bg: "#FEF7E0",
        text: "#8A6200",
        shortLabel: "Invoiced",
        iconKey: "invoiced",
      };
    case "Paid":
      return { bg: "#E6F7F1", text: "#087A54", shortLabel: "Paid", iconKey: "paid" };
  }
}

/** Exact-minute elapsed calculation for a persisted shift timer */
export function computeElapsedMinutes(timer: ActiveTimer, nowMs: number = Date.now()): number {
  const diffMs = Math.max(0, nowMs - timer.startedAt);
  return Math.max(1, Math.round(diffMs / 60000));
}

export function computeElapsedSeconds(timer: ActiveTimer, nowMs: number = Date.now()): number {
  return Math.max(0, Math.floor((nowMs - timer.startedAt) / 1000));
}

export function formatMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function getJobLoggedMinutes(jobId: string, hourLogs: HourLog[]): number {
  return hourLogs.filter((l) => l.jobId === jobId).reduce((sum, l) => sum + l.minutes, 0);
}
