import type { Expense, ExpenseCategory, Job, MvaRate } from "../types";

export interface FikenCategoryMeta {
  id: ExpenseCategory;
  label: string;
  shortLabel: string;
  defaultKonto: string;
  swatch: string;
  tintBg: string;
  tintText: string;
}

/**
 * Norwegian NS 4102 / Fiken Konto mapping per expense category.
 */
export const FIKEN_CATEGORIES: FikenCategoryMeta[] = [
  {
    id: "paint_materials",
    label: "Paint & Materials",
    shortLabel: "Paint",
    defaultKonto: "4000",
    swatch: "#F06429",
    tintBg: "#FFF0E9",
    tintText: "#C2410C",
  },
  {
    id: "subcontractor",
    label: "Subcontractor",
    shortLabel: "Subcontract",
    defaultKonto: "4500",
    swatch: "#1E6BFF",
    tintBg: "#EBF2FF",
    tintText: "#1554D6",
  },
  {
    id: "workshop",
    label: "Workshop",
    shortLabel: "Workshop",
    defaultKonto: "6300",
    swatch: "#0D9F6E",
    tintBg: "#E6F7F1",
    tintText: "#087A54",
  },
  {
    id: "tools_equipment",
    label: "Tools & Equipment",
    shortLabel: "Tools",
    defaultKonto: "6540",
    swatch: "#1E6BFF",
    tintBg: "#EBF2FF",
    tintText: "#1554D6",
  },
  {
    id: "workwear_gear",
    label: "Workwear & Gear",
    shortLabel: "Workwear",
    defaultKonto: "6553",
    swatch: "#E6A100",
    tintBg: "#FEF7E0",
    tintText: "#8A6200",
  },
  {
    id: "phone_software",
    label: "Phone & Software",
    shortLabel: "Phone/App",
    defaultKonto: "6900",
    swatch: "#5A6572",
    tintBg: "#EEF1F5",
    tintText: "#3D4752",
  },
  {
    id: "van_fuel",
    label: "Van & Fuel",
    shortLabel: "Van & Fuel",
    defaultKonto: "7000",
    swatch: "#E6A100",
    tintBg: "#FEF7E0",
    tintText: "#8A6200",
  },
  {
    id: "ads",
    label: "Ads",
    shortLabel: "Ads",
    defaultKonto: "7320",
    swatch: "#F06429",
    tintBg: "#FFF0E9",
    tintText: "#C2410C",
  },
  {
    id: "insurance_fees",
    label: "Insurance & Fees",
    shortLabel: "Insurance",
    defaultKonto: "7500",
    swatch: "#5A6572",
    tintBg: "#EEF1F5",
    tintText: "#3D4752",
  },
  {
    id: "other",
    label: "Other",
    shortLabel: "Other",
    defaultKonto: "7790",
    swatch: "#5A6572",
    tintBg: "#EEF1F5",
    tintText: "#3D4752",
  },
];

export const FIKEN_BY_CATEGORY: Record<ExpenseCategory, FikenCategoryMeta> = Object.fromEntries(
  FIKEN_CATEGORIES.map((c) => [c.id, c])
) as Record<ExpenseCategory, FikenCategoryMeta>;

export function getDefaultFikenKonto(category: ExpenseCategory): string {
  return FIKEN_BY_CATEGORY[category]?.defaultKonto ?? "7790";
}

export function getCategoryMeta(category: ExpenseCategory): FikenCategoryMeta {
  return FIKEN_BY_CATEGORY[category] ?? FIKEN_BY_CATEGORY.other;
}

/**
 * Compute ex-MVA and MVA components from a total NOK amount including MVA.
 */
export function splitExpenseMva(amountInclMva: number, mvaRate: MvaRate): { exMva: number; mva: number; inclMva: number } {
  const safe = Number.isFinite(amountInclMva) && amountInclMva > 0 ? amountInclMva : 0;
  if (mvaRate === 0) {
    return { exMva: safe, mva: 0, inclMva: safe };
  }
  const exMva = safe / (1 + mvaRate / 100);
  const mva = safe - exMva;
  return { exMva, mva, inclMva: safe };
}

function csvCell(val: string | number): string {
  const s = String(val ?? "");
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Export expenses as Fiken-ready CSV with NS 4102 Konto codes.
 */
export function buildExpensesCsv(expenses: Expense[], jobs: Job[]): string {
  const jobMap = new Map(jobs.map((j) => [j.id, j.title]));
  const headers = [
    "Date",
    "Name",
    "Vendor",
    "Category",
    "Fiken Konto",
    "Ex MVA (NOK)",
    "MVA Rate",
    "MVA (NOK)",
    "Total Incl MVA (NOK)",
    "Linked Job",
  ];
  const sorted = [...expenses].sort((a, b) => a.date.localeCompare(b.date));
  const rows = sorted.map((e) => {
    const split = splitExpenseMva(e.amountInclMva, e.mvaRate);
    const cat = getCategoryMeta(e.category);
    const linked = e.jobId ? jobMap.get(e.jobId) ?? "" : "";
    return [
      e.date,
      e.name,
      e.vendor,
      cat.label,
      e.fikenKonto || cat.defaultKonto,
      split.exMva.toFixed(2),
      `${e.mvaRate}%`,
      split.mva.toFixed(2),
      split.inclMva.toFixed(2),
      linked,
    ]
      .map(csvCell)
      .join(",");
  });
  return [headers.map(csvCell).join(","), ...rows].join("\n") + "\n";
}
