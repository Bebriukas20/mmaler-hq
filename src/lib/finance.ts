import type { AppSettings, Expense, HourLog, Job, OverviewPeriod, TaxPeriodMode } from "../types";
import { splitExpenseMva } from "./fiken";
import { ENGLISH_MONTHS_SHORT, isDateInMonth, isDateInTerm, isDateInYear } from "./format";
import { getJobLoggedMinutes, isJobInvoicedOrPaid } from "./jobs";

export interface FinancialBreakdown {
  revenueExMva: number;
  revenueInclMva: number;
  outputMva: number;
  expensesExMva: number;
  expensesInclMva: number;
  inputMva: number;
  netMvaDue: number;
  taxableProfit: number;
  incomeTaxPot: number;
  spendableProfit: number;
}

/**
 * Compute M.Maler 2-pot tax & spendable profit breakdown.
 * - Output MVA: 25% on jobs with hasMva (for overview/tax, using invoiced/paid jobs when taxOnly=true,
 *   or active+booked+completed jobs in Overview when requested; we compute on invoiced/paid for Tax & MVA
 *   and on booked/in-progress/invoiced/paid for Overview so the ring reflects the month's real work).
 * - Net MVA Due = max(0, Output MVA - Input MVA) (also exposes signed netMvaSigned)
 * - Taxable Profit = max(0, Revenue ex MVA - Expenses ex MVA)
 * - Income Tax Pot = Taxable Profit * (incomeTaxRate / 100)
 * - Spendable Profit = max(0, Revenue incl MVA - Expenses incl MVA - Net MVA Due - Income Tax Pot)
 *   Note: mathematically Revenue incl MVA - Expenses incl MVA - (Output MVA - Input MVA) = Revenue ex MVA - Expenses ex MVA = Taxable Profit!
 *   So Spendable Profit = Taxable Profit - Income Tax Pot.
 */
export function computeFinancialBreakdown(
  jobs: Job[],
  expenses: Expense[],
  settings: AppSettings,
  opts?: { invoicedOnly?: boolean }
): FinancialBreakdown {
  const includedJobs = opts?.invoicedOnly
    ? jobs.filter((j) => isJobInvoicedOrPaid(j))
    : jobs.filter((j) => j.status !== "Lead" && j.status !== "Quoted");

  let revenueExMva = 0;
  let outputMva = 0;
  for (const job of includedJobs) {
    const ex = Math.max(0, job.quoteExMva || 0);
    const mva = settings.mvaRegistered && job.hasMva ? ex * 0.25 : 0;
    revenueExMva += ex;
    outputMva += mva;
  }
  const revenueInclMva = revenueExMva + outputMva;

  let expensesExMva = 0;
  let inputMva = 0;
  let expensesInclMva = 0;
  for (const exp of expenses) {
    const split = splitExpenseMva(exp.amountInclMva, exp.mvaRate);
    expensesExMva += split.exMva;
    inputMva += settings.mvaRegistered ? split.mva : 0;
    expensesInclMva += split.inclMva;
  }

  const netMvaDue = Math.max(0, outputMva - inputMva);
  const taxableProfit = Math.max(0, revenueExMva - expensesExMva);
  const taxRate = Math.min(60, Math.max(0, settings.incomeTaxRate)) / 100;
  const incomeTaxPot = taxableProfit * taxRate;
  const spendableProfit = Math.max(0, taxableProfit - incomeTaxPot);

  return {
    revenueExMva,
    revenueInclMva,
    outputMva,
    expensesExMva,
    expensesInclMva,
    inputMva,
    netMvaDue,
    taxableProfit,
    incomeTaxPot,
    spendableProfit,
  };
}

export function filterByOverviewPeriod<T extends { scheduledDate?: string; date?: string }>(
  items: T[],
  period: OverviewPeriod,
  year: number,
  month1Based: number
): T[] {
  if (period === "all") return items;
  return items.filter((item) => {
    const d = item.scheduledDate ?? item.date ?? "";
    if (period === "month") return isDateInMonth(d, year, month1Based);
    return isDateInYear(d, year);
  });
}

export function filterByTaxPeriod<T extends { scheduledDate?: string; date?: string }>(
  items: T[],
  mode: TaxPeriodMode,
  year: number,
  month1Based: number,
  term: 1 | 2 | 3 | 4 | 5 | 6
): T[] {
  return items.filter((item) => {
    const d = item.scheduledDate ?? item.date ?? "";
    if (mode === "month") return isDateInMonth(d, year, month1Based);
    if (mode === "bimonthly") return isDateInTerm(d, year, term);
    return isDateInYear(d, year);
  });
}

export interface CashflowPoint {
  key: string; // YYYY-MM
  label: string; // e.g. "Dec"
  revenue: number;
  expenses: number;
  spendable: number;
}

/** Build last N months cashflow series ending on (year, month1Based) */
export function buildCashflowSeries(
  jobs: Job[],
  expenses: Expense[],
  settings: AppSettings,
  endYear: number,
  endMonth1Based: number,
  count: number = 4
): CashflowPoint[] {
  const points: CashflowPoint[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const dt = new Date(endYear, endMonth1Based - 1 - i, 1);
    const y = dt.getFullYear();
    const m = dt.getMonth() + 1;
    const mJobs = jobs.filter((j) => isDateInMonth(j.scheduledDate, y, m));
    const mExps = expenses.filter((e) => isDateInMonth(e.date, y, m));
    const br = computeFinancialBreakdown(mJobs, mExps, settings, { invoicedOnly: false });
    points.push({
      key: `${y}-${String(m).padStart(2, "0")}`,
      label: ENGLISH_MONTHS_SHORT[m - 1],
      revenue: Math.round(br.revenueInclMva),
      expenses: Math.round(br.expensesInclMva),
      spendable: Math.round(br.spendableProfit),
    });
  }
  return points;
}

export interface EffectiveRateInfo {
  loggedMinutes: number;
  loggedHours: number;
  effectiveKrPerHour: number | null;
  benchmark: number;
  status: "none" | "above" | "on" | "below";
}

export function computeEffectiveHourlyRate(
  job: Job,
  hourLogs: HourLog[],
  benchmarkExMva: number
): EffectiveRateInfo {
  const loggedMinutes = getJobLoggedMinutes(job.id, hourLogs);
  const loggedHours = loggedMinutes / 60;
  if (loggedMinutes <= 0 || job.quoteExMva <= 0) {
    return { loggedMinutes, loggedHours, effectiveKrPerHour: null, benchmark: benchmarkExMva, status: "none" };
  }
  const effectiveKrPerHour = job.quoteExMva / loggedHours;
  const ratio = effectiveKrPerHour / benchmarkExMva;
  const status = ratio >= 1.05 ? "above" : ratio >= 0.92 ? "on" : "below";
  return {
    loggedMinutes,
    loggedHours,
    effectiveKrPerHour,
    benchmark: benchmarkExMva,
    status,
  };
}
