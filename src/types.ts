export type TabId = "overview" | "jobs" | "calendar" | "expenses" | "tax" | "builders";

export type JobType = "exterior" | "interior" | "workshop";

export type OnSiteStatus =
  | "Lead"
  | "Quoted"
  | "Booked"
  | "In Progress"
  | "Invoiced"
  | "Paid";

export type WorkshopStatus =
  | "Lead"
  | "Quoted"
  | "Collected"
  | "Prepping & Spraying"
  | "Ready for Delivery"
  | "Delivered & Invoiced"
  | "Paid";

export type JobStatus = OnSiteStatus | WorkshopStatus;

export interface Job {
  id: string;
  title: string;
  customer: string;
  location: string;
  jobType: JobType;
  status: JobStatus;
  /** Quote amount in NOK excluding MVA */
  quoteExMva: number;
  /** Whether 25% MVA applies to this job */
  hasMva: boolean;
  /** ISO YYYY-MM-DD start date */
  scheduledDate: string;
  /** Optional ISO YYYY-MM-DD end date */
  endDate?: string;
  notes?: string;
  createdAt: string;
}

export interface HourLog {
  id: string;
  jobId: string | null; // null = General workshop
  date: string; // ISO YYYY-MM-DD
  minutes: number;
  note?: string;
  createdAt: string;
}

export interface ActiveTimer {
  jobId: string | null;
  startedAt: number; // epoch ms
  note?: string;
}

export type ExpenseCategory =
  | "paint_materials"
  | "subcontractor"
  | "workshop"
  | "tools_equipment"
  | "workwear_gear"
  | "phone_software"
  | "van_fuel"
  | "ads"
  | "insurance_fees"
  | "other";

export type MvaRate = 25 | 15 | 12 | 0;

export interface Expense {
  id: string;
  name: string;
  vendor: string;
  /** Total amount in NOK including MVA */
  amountInclMva: number;
  mvaRate: MvaRate;
  date: string; // ISO YYYY-MM-DD
  category: ExpenseCategory;
  /** NS 4102 / Fiken Konto code (auto-mapped from category, editable per entry) */
  fikenKonto: string;
  jobId?: string | null;
  receiptPhotoId?: string | null;
  notes?: string;
  createdAt: string;
}

export interface AppSettings {
  incomeTaxRate: number; // default 30 (%)
  hourlyBenchmarkExMva: number; // default 600 (kr/h ex MVA)
  mvaRegistered: boolean; // default true (25%)
}

export interface AppData {
  version: 1;
  isSampleData: boolean;
  jobs: Job[];
  hourLogs: HourLog[];
  activeTimer: ActiveTimer | null;
  expenses: Expense[];
  settings: AppSettings;
}

export type OverviewPeriod = "month" | "year" | "all";
export type TaxPeriodMode = "month" | "bimonthly" | "year";
