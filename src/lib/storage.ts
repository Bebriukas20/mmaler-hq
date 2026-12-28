import type { AppData, AppSettings, Expense, HourLog, Job } from "../types";
import { getDefaultFikenKonto } from "./fiken";
import { loadBuilders, sanitizeBuilders, type Builder } from "./builders";

export const STORAGE_KEY = "mmaler_hq_data_v1";
export const GEMINI_KEY_STORAGE = "mmaler_hq_gemini_key_v1";

export const DEFAULT_SETTINGS: AppSettings = {
  incomeTaxRate: 30,
  hourlyBenchmarkExMva: 600,
  mvaRegistered: true,
};

/**
 * Realistic, clearly labeled demo sample data (not real personal financial accounts).
 * Can be wiped in 1 tap from Settings -> Clear Sample Data.
 */
export function createSampleData(referenceDate: Date = new Date()): AppData {
  const y = referenceDate.getFullYear();
  const m = referenceDate.getMonth(); // 0-based

  const iso = (monthOffset: number, day: number) => {
    const dt = new Date(y, m + monthOffset, day);
    const yy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, "0");
    const dd = String(dt.getDate()).padStart(2, "0");
    return `${yy}-${mm}-${dd}`;
  };

  const nowIso = referenceDate.toISOString();

  const jobs: Job[] = [
    {
      id: "sample-job-1",
      title: "Sample · Exterior Facade Repaint",
      customer: "Fjord Cabin Owner",
      location: "Lærdal",
      jobType: "exterior",
      status: "In Progress",
      quoteExMva: 28500,
      hasMva: true,
      scheduledDate: iso(0, 14),
      endDate: iso(0, 18),
      notes: "2 coats Jotun Drygolin, scaffolding included.",
      createdAt: nowIso,
    },
    {
      id: "sample-job-2",
      title: "Sample · Kitchen Fronts Spray",
      customer: "Hafslo Home",
      location: "Workshop",
      jobType: "workshop",
      status: "Prepping & Spraying",
      quoteExMva: 16800,
      hasMva: true,
      scheduledDate: iso(0, 22),
      notes: "14 kitchen fronts + 4 drawer faces. Customer removed hardware.",
      createdAt: nowIso,
    },
    {
      id: "sample-job-3",
      title: "Sample · Living Room & Hallway",
      customer: "Sogndal Villa",
      location: "Sogndal",
      jobType: "interior",
      status: "Paid",
      quoteExMva: 19400,
      hasMva: true,
      scheduledDate: iso(0, 4),
      endDate: iso(0, 7),
      notes: "Matte white walls & trim.",
      createdAt: nowIso,
    },
    {
      id: "sample-job-4",
      title: "Sample · 6 Interior Panel Doors",
      customer: "Aurland Cabin",
      location: "Workshop",
      jobType: "workshop",
      status: "Collected",
      quoteExMva: 11200,
      hasMva: true,
      scheduledDate: iso(0, 27),
      notes: "Primer + 2 topcoats satin white in workshop.",
      createdAt: nowIso,
    },
    {
      id: "sample-job-5",
      title: "Sample · Garage & Trim Refresh",
      customer: "Kaupanger House",
      location: "Kaupanger",
      jobType: "exterior",
      status: "Paid",
      quoteExMva: 44000,
      hasMva: true,
      scheduledDate: iso(-1, 11),
      endDate: iso(-1, 16),
      createdAt: nowIso,
    },
    {
      id: "sample-job-6",
      title: "Sample · Staircase & Railings",
      customer: "Luster Residence",
      location: "Workshop",
      jobType: "workshop",
      status: "Paid",
      quoteExMva: 39500,
      hasMva: true,
      scheduledDate: iso(-2, 9),
      endDate: iso(-2, 13),
      createdAt: nowIso,
    },
    {
      id: "sample-job-7",
      title: "Sample · Cabin Interior Walls",
      customer: "Hafslo Lodge",
      location: "Hafslo",
      jobType: "interior",
      status: "Paid",
      quoteExMva: 34200,
      hasMva: true,
      scheduledDate: iso(-3, 15),
      endDate: iso(-3, 19),
      createdAt: nowIso,
    },
  ];

  const hourLogs: HourLog[] = [
    { id: "sample-hr-1", jobId: "sample-job-1", date: iso(0, 14), minutes: 420, note: "Wash & masking", createdAt: nowIso },
    { id: "sample-hr-2", jobId: "sample-job-1", date: iso(0, 15), minutes: 450, note: "First coat facade", createdAt: nowIso },
    { id: "sample-hr-3", jobId: "sample-job-2", date: iso(0, 22), minutes: 330, note: "Degrease, sand & prime", createdAt: nowIso },
    { id: "sample-hr-4", jobId: "sample-job-3", date: iso(0, 5), minutes: 1440, note: "Full interior finish", createdAt: nowIso },
  ];

  const expenses: Expense[] = [
    {
      id: "sample-exp-1",
      name: "Jotun Drygolin & Masking Tape",
      vendor: "Fargerike Sogndal",
      amountInclMva: 4250,
      mvaRate: 25,
      date: iso(0, 13),
      category: "paint_materials",
      fikenKonto: getDefaultFikenKonto("paint_materials"),
      jobId: "sample-job-1",
      createdAt: nowIso,
    },
    {
      id: "sample-exp-2",
      name: "Diesel Van Refill",
      vendor: "Circle K Sogndal",
      amountInclMva: 1490,
      mvaRate: 25,
      date: iso(0, 16),
      category: "van_fuel",
      fikenKonto: getDefaultFikenKonto("van_fuel"),
      createdAt: nowIso,
    },
    {
      id: "sample-exp-3",
      name: "Local Facebook Reach Campaign",
      vendor: "Meta Ads",
      amountInclMva: 1200,
      mvaRate: 0,
      date: iso(0, 18),
      category: "ads",
      fikenKonto: getDefaultFikenKonto("ads"),
      createdAt: nowIso,
    },
    {
      id: "sample-exp-4",
      name: "Workshop Rent & Heater Filters",
      vendor: "Sogn Næringsbygg",
      amountInclMva: 4800,
      mvaRate: 25,
      date: iso(-1, 2),
      category: "workshop",
      fikenKonto: getDefaultFikenKonto("workshop"),
      createdAt: nowIso,
    },
    {
      id: "sample-exp-5",
      name: "Graco Tip Guards & Sandpaper",
      vendor: "Mal Proff",
      amountInclMva: 3650,
      mvaRate: 25,
      date: iso(-2, 8),
      category: "tools_equipment",
      fikenKonto: getDefaultFikenKonto("tools_equipment"),
      createdAt: nowIso,
    },
    {
      id: "sample-exp-6",
      name: "Primer & Spray Putty",
      vendor: "Fargerike Sogndal",
      amountInclMva: 4100,
      mvaRate: 25,
      date: iso(-3, 12),
      category: "paint_materials",
      fikenKonto: getDefaultFikenKonto("paint_materials"),
      createdAt: nowIso,
    },
  ];

  return {
    version: 1,
    isSampleData: true,
    jobs,
    hourLogs,
    activeTimer: null,
    expenses,
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function createEmptyData(existingSettings?: AppSettings): AppData {
  return {
    version: 1,
    isSampleData: false,
    jobs: [],
    hourLogs: [],
    activeTimer: null,
    expenses: [],
    settings: existingSettings ? { ...existingSettings } : { ...DEFAULT_SETTINGS },
  };
}

export function validateAppData(raw: unknown): AppData | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.jobs) || !Array.isArray(obj.expenses)) return null;
  const hourLogs = Array.isArray(obj.hourLogs) ? (obj.hourLogs as HourLog[]) : [];
  const rawSettings = (obj.settings && typeof obj.settings === "object" ? obj.settings : {}) as Partial<AppSettings>;
  const settings: AppSettings = {
    incomeTaxRate:
      typeof rawSettings.incomeTaxRate === "number" && Number.isFinite(rawSettings.incomeTaxRate)
        ? Math.min(60, Math.max(0, rawSettings.incomeTaxRate))
        : DEFAULT_SETTINGS.incomeTaxRate,
    hourlyBenchmarkExMva:
      typeof rawSettings.hourlyBenchmarkExMva === "number" && rawSettings.hourlyBenchmarkExMva > 0
        ? rawSettings.hourlyBenchmarkExMva
        : DEFAULT_SETTINGS.hourlyBenchmarkExMva,
    mvaRegistered: typeof rawSettings.mvaRegistered === "boolean" ? rawSettings.mvaRegistered : true,
  };

  const activeTimer =
    obj.activeTimer &&
    typeof obj.activeTimer === "object" &&
    typeof (obj.activeTimer as { startedAt?: unknown }).startedAt === "number"
      ? (obj.activeTimer as AppData["activeTimer"])
      : null;

  return {
    version: 1,
    isSampleData: Boolean(obj.isSampleData),
    jobs: obj.jobs as Job[],
    hourLogs,
    activeTimer,
    expenses: obj.expenses as Expense[],
    settings,
  };
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createSampleData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = validateAppData(JSON.parse(raw));
    if (parsed) return parsed;
  } catch {
    // fallback to sample data on corrupt storage
  }
  return createSampleData();
}

export function saveAppData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function loadGeminiApiKey(): string {
  try {
    return localStorage.getItem(GEMINI_KEY_STORAGE) ?? "";
  } catch {
    return "";
  }
}

export function saveGeminiApiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (!trimmed) {
      localStorage.removeItem(GEMINI_KEY_STORAGE);
    } else {
      localStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
    }
  } catch {
    // ignore
  }
}

export function clearSampleData(current: AppData): AppData {
  return createEmptyData(current.settings);
}

export function serializeBackup(data: AppData, builders: Builder[] = loadBuilders()): string {
  return JSON.stringify(
    {
      app: "mmaler-hq",
      exportedAt: new Date().toISOString(),
      data,
      builders,
    },
    null,
    2
  );
}

export function parseBackupJson(jsonText: string): AppData | null {
  try {
    const parsed = JSON.parse(jsonText);
    if (parsed && typeof parsed === "object" && "data" in parsed) {
      return validateAppData((parsed as { data: unknown }).data);
    }
    return validateAppData(parsed);
  } catch {
    return null;
  }
}

/** Builders list from a backup file, or null when the backup has none (older backups). */
export function parseBackupBuilders(jsonText: string): Builder[] | null {
  try {
    const parsed = JSON.parse(jsonText);
    if (parsed && typeof parsed === "object" && Array.isArray((parsed as { builders?: unknown }).builders)) {
      return sanitizeBuilders((parsed as { builders: unknown }).builders);
    }
    return null;
  } catch {
    return null;
  }
}
