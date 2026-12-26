export const ENGLISH_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const ENGLISH_MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const ENGLISH_WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export interface BiMonthlyTerm {
  term: 1 | 2 | 3 | 4 | 5 | 6;
  label: string;
  shortLabel: string;
  months: [number, number]; // 1-based month numbers
}

export const BIMONTHLY_TERMS: BiMonthlyTerm[] = [
  { term: 1, label: "Term 1: Jan–Feb", shortLabel: "Jan–Feb", months: [1, 2] },
  { term: 2, label: "Term 2: Mar–Apr", shortLabel: "Mar–Apr", months: [3, 4] },
  { term: 3, label: "Term 3: May–Jun", shortLabel: "May–Jun", months: [5, 6] },
  { term: 4, label: "Term 4: Jul–Aug", shortLabel: "Jul–Aug", months: [7, 8] },
  { term: 5, label: "Term 5: Sep–Oct", shortLabel: "Sep–Oct", months: [9, 10] },
  { term: 6, label: "Term 6: Nov–Dec", shortLabel: "Nov–Dec", months: [11, 12] },
];

/**
 * Parse numbers supporting Norwegian comma decimals ("1250,50" -> 1250.5)
 * and space thousands separators ("14 200,50" -> 14200.5).
 */
export function parseDecimal(raw: string | number | null | undefined): number {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : NaN;
  if (raw == null) return NaN;
  const cleaned = String(raw)
    .trim()
    .replace(/\u00a0/g, "")
    .replace(/\s+/g, "")
    .replace(/kr$/i, "")
    .replace(/nok$/i, "");
  if (!cleaned) return NaN;

  // If both dot and comma exist, decide which is decimal separator by last occurrence
  if (cleaned.includes(",") && cleaned.includes(".")) {
    const lastComma = cleaned.lastIndexOf(",");
    const lastDot = cleaned.lastIndexOf(".");
    if (lastComma > lastDot) {
      return Number(cleaned.replace(/\./g, "").replace(",", "."));
    }
    return Number(cleaned.replace(/,/g, ""));
  }
  return Number(cleaned.replace(",", "."));
}

/** Norwegian space-grouped NOK formatting: "48 200 kr" */
export function formatNok(value: number, opts?: { decimals?: number; suffix?: boolean }): string {
  const decimals = opts?.decimals ?? 0;
  const suffix = opts?.suffix ?? true;
  const safe = Number.isFinite(value) ? value : 0;
  const rounded = decimals === 0 ? Math.round(safe) : Number(safe.toFixed(decimals));
  const sign = rounded < 0 ? "-" : "";
  const abs = Math.abs(rounded);
  const [intPart, decPart] = abs.toFixed(decimals).split(".");
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const numStr = decPart ? `${sign}${grouped}.${decPart}` : `${sign}${grouped}`;
  return suffix ? `${numStr} kr` : numStr;
}

export function formatNokCompact(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  if (Math.abs(safe) >= 1000) {
    const k = safe / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return String(Math.round(safe));
}

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function todayIso(): string {
  return toIsoDate(new Date());
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

export function formatMonthYear(year: number, monthIndex0: number): string {
  return `${ENGLISH_MONTHS[monthIndex0]} ${year}`;
}

export function formatShortDate(iso: string): string {
  if (!iso) return "";
  const [, m, d] = iso.split("-").map(Number);
  if (!m || !d) return iso;
  return `${d} ${ENGLISH_MONTHS_SHORT[m - 1]}`;
}

export function formatDateRange(startIso: string, endIso?: string): string {
  if (!startIso) return "";
  if (!endIso || endIso === startIso) return formatShortDate(startIso);
  const [sy, sm, sd] = startIso.split("-").map(Number);
  const [ey, em, ed] = endIso.split("-").map(Number);
  if (sy === ey && sm === em) {
    return `${sd}–${ed} ${ENGLISH_MONTHS_SHORT[sm - 1]}`;
  }
  return `${formatShortDate(startIso)}–${formatShortDate(endIso)}`;
}

export function getMonthKey(iso: string): string {
  return iso.slice(0, 7); // YYYY-MM
}

export function getTermForMonth(month1Based: number): BiMonthlyTerm {
  const idx = Math.min(5, Math.max(0, Math.floor((month1Based - 1) / 2)));
  return BIMONTHLY_TERMS[idx];
}

export function isDateInMonth(iso: string, year: number, month1Based: number): boolean {
  const prefix = `${year}-${String(month1Based).padStart(2, "0")}`;
  return iso.startsWith(prefix);
}

export function isDateInTerm(iso: string, year: number, term: 1 | 2 | 3 | 4 | 5 | 6): boolean {
  const def = BIMONTHLY_TERMS[term - 1];
  return def.months.some((m) => isDateInMonth(iso, year, m));
}

export function isDateInYear(iso: string, year: number): boolean {
  return iso.startsWith(`${year}-`);
}
