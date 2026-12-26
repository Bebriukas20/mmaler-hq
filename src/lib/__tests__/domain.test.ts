import { describe, expect, it } from "vitest";
import { buildExpensesCsv, getDefaultFikenKonto, splitExpenseMva } from "../fiken";
import {
  buildCashflowSeries,
  computeEffectiveHourlyRate,
  computeFinancialBreakdown,
  filterByTaxPeriod,
} from "../finance";
import { formatNok, getTermForMonth, isDateInTerm, parseDecimal } from "../format";
import { parseGeminiReceiptJson } from "../geminiReceipt";
import {
  computeElapsedMinutes,
  formatMinutes,
  getNextStatus,
  ON_SITE_PIPELINE,
  WORKSHOP_PIPELINE,
} from "../jobs";
import {
  clearSampleData,
  createSampleData,
  DEFAULT_SETTINGS,
  parseBackupJson,
  serializeBackup,
} from "../storage";
import type { Expense, HourLog, Job } from "../../types";

describe("Norwegian decimal parsing & NOK formatting", () => {
  it("parses Norwegian comma decimals and space grouping", () => {
    expect(parseDecimal("1250,50")).toBe(1250.5);
    expect(parseDecimal("14 200,75")).toBe(14200.75);
    expect(parseDecimal("48 200 kr")).toBe(48200);
    expect(parseDecimal("1.250,50")).toBe(1250.5);
    expect(parseDecimal("1,250.50")).toBe(1250.5);
    expect(Number.isNaN(parseDecimal(""))).toBe(true);
  });

  it("formats NOK with space grouping", () => {
    expect(formatNok(48200)).toBe("48 200 kr");
    expect(formatNok(6800, { suffix: false })).toBe("6 800");
    expect(formatNok(-1500)).toBe("-1 500 kr");
  });
});

describe("NS 4102 / Fiken Konto auto-mapping & CSV export", () => {
  it("maps all 10 categories to the exact Fiken Konto codes", () => {
    expect(getDefaultFikenKonto("paint_materials")).toBe("4000");
    expect(getDefaultFikenKonto("subcontractor")).toBe("4500");
    expect(getDefaultFikenKonto("workshop")).toBe("6300");
    expect(getDefaultFikenKonto("tools_equipment")).toBe("6540");
    expect(getDefaultFikenKonto("workwear_gear")).toBe("6553");
    expect(getDefaultFikenKonto("phone_software")).toBe("6900");
    expect(getDefaultFikenKonto("van_fuel")).toBe("7000");
    expect(getDefaultFikenKonto("ads")).toBe("7320");
    expect(getDefaultFikenKonto("insurance_fees")).toBe("7500");
    expect(getDefaultFikenKonto("other")).toBe("7790");
  });

  it("splits MVA from incl. MVA amount accurately", () => {
    const s25 = splitExpenseMva(1250, 25);
    expect(s25.exMva).toBeCloseTo(1000, 2);
    expect(s25.mva).toBeCloseTo(250, 2);
    const s0 = splitExpenseMva(1200, 0);
    expect(s0.exMva).toBe(1200);
    expect(s0.mva).toBe(0);
  });

  it("exports Fiken-ready CSV with manual Konto override preserved", () => {
    const jobs: Job[] = [{
      id: "j1", title: "Kitchen Fronts", customer: "Test", location: "Workshop",
      jobType: "workshop", status: "Paid", quoteExMva: 15000, hasMva: true,
      scheduledDate: "2026-12-10", createdAt: "2026-12-01T00:00:00Z",
    }];
    const expenses: Expense[] = [{
      id: "e1", name: "Jotun Primer", vendor: "Fargerike", amountInclMva: 1250,
      mvaRate: 25, date: "2026-12-09", category: "paint_materials",
      fikenKonto: "4005", jobId: "j1", createdAt: "2026-12-09T00:00:00Z",
    }];
    const csv = buildExpensesCsv(expenses, jobs);
    const lines = csv.trim().split("\n");
    expect(lines[0]).toBe("Date,Name,Vendor,Category,Fiken Konto,Ex MVA (NOK),MVA Rate,MVA (NOK),Total Incl MVA (NOK),Linked Job");
    expect(lines[1]).toBe("2026-12-09,Jotun Primer,Fargerike,Paint & Materials,4005,1000.00,25%,250.00,1250.00,Kitchen Fronts");
  });
});

describe("2-pot MVA 25% + configurable 30% Income Tax + Bi-Monthly MVA Terms", () => {
  it("computes Net MVA due and 30% Income Tax set-aside", () => {
    const jobs: Job[] = [
      {
        id: "j1", title: "Facade", customer: "A", location: "Lærdal",
        jobType: "exterior", status: "Paid", quoteExMva: 40000, hasMva: true,
        scheduledDate: "2026-11-12", createdAt: "2026-11-01T00:00:00Z",
      },
      {
        id: "j2", title: "Uninvoiced Lead", customer: "B", location: "Sogndal",
        jobType: "interior", status: "Lead", quoteExMva: 20000, hasMva: true,
        scheduledDate: "2026-11-15", createdAt: "2026-11-01T00:00:00Z",
      },
    ];
    const expenses: Expense[] = [{
      id: "e1", name: "Paint", vendor: "Fargerike", amountInclMva: 12500,
      mvaRate: 25, date: "2026-11-10", category: "paint_materials",
      fikenKonto: "4000", createdAt: "2026-11-10T00:00:00Z",
    }];
    const br = computeFinancialBreakdown(jobs, expenses, DEFAULT_SETTINGS, { invoicedOnly: true });
    expect(br.revenueExMva).toBe(40000);
    expect(br.outputMva).toBe(10000);
    expect(br.inputMva).toBeCloseTo(2500, 2);
    expect(br.netMvaDue).toBeCloseTo(7500, 2);
    expect(br.taxableProfit).toBeCloseTo(30000, 2);
    expect(br.incomeTaxPot).toBeCloseTo(9000, 2);
    expect(br.spendableProfit).toBeCloseTo(21000, 2);
  });

  it("filters Norwegian bi-monthly MVA terms correctly", () => {
    expect(getTermForMonth(1).term).toBe(1);
    expect(getTermForMonth(11).term).toBe(6);
    expect(getTermForMonth(12).term).toBe(6);
    expect(isDateInTerm("2026-11-05", 2026, 6)).toBe(true);
    expect(isDateInTerm("2026-12-26", 2026, 6)).toBe(true);
    expect(isDateInTerm("2026-10-31", 2026, 6)).toBe(false);
    const items = [{ date: "2026-10-20" }, { date: "2026-11-04" }, { date: "2026-12-19" }];
    expect(filterByTaxPeriod(items, "bimonthly", 2026, 12, 6)).toHaveLength(2);
  });
});

describe("Status progression, Shift Timer & Effective kr/h benchmark", () => {
  it("advances On-Site and Workshop Refinishing pipelines step-by-step", () => {
    let onSite = ON_SITE_PIPELINE[0];
    const visitedOnSite = [onSite];
    while (true) {
      const next = getNextStatus({ jobType: "exterior", status: onSite });
      if (!next) break;
      visitedOnSite.push(next as (typeof ON_SITE_PIPELINE)[number]);
      onSite = next as (typeof ON_SITE_PIPELINE)[number];
    }
    expect(visitedOnSite).toEqual(ON_SITE_PIPELINE);

    let ws = WORKSHOP_PIPELINE[0];
    const visitedWs = [ws];
    while (true) {
      const next = getNextStatus({ jobType: "workshop", status: ws });
      if (!next) break;
      visitedWs.push(next as (typeof WORKSHOP_PIPELINE)[number]);
      ws = next as (typeof WORKSHOP_PIPELINE)[number];
    }
    expect(visitedWs).toEqual(WORKSHOP_PIPELINE);
  });

  it("computes exact-minute timer elapsed time and effective kr/h vs 600 kr/h benchmark", () => {
    const start = 1_700_000_000_000;
    const mins = computeElapsedMinutes({ jobId: "j1", startedAt: start }, start + 95 * 60_000);
    expect(mins).toBe(95);
    expect(formatMinutes(95)).toBe("1h 35m");

    const job: Job = {
      id: "j1", title: "Doors", customer: "C", location: "Workshop",
      jobType: "workshop", status: "Paid", quoteExMva: 7200, hasMva: true,
      scheduledDate: "2026-12-20", createdAt: "2026-12-01T00:00:00Z",
    };
    const logs: HourLog[] = [{ id: "h1", jobId: "j1", date: "2026-12-20", minutes: 600, createdAt: "2026-12-20T00:00:00Z" }];
    const rate = computeEffectiveHourlyRate(job, logs, 600);
    expect(rate.effectiveKrPerHour).toBeCloseTo(720, 2);
    expect(rate.status).toBe("above");
  });
});

describe("Backup/Restore, Clear Sample Data & Cashflow series", () => {
  it("round-trips JSON backup and clears sample data cleanly", () => {
    const sample = createSampleData(new Date(2026, 11, 26));
    expect(sample.isSampleData).toBe(true);
    expect(sample.jobs.length).toBeGreaterThan(0);

    const series = buildCashflowSeries(sample.jobs, sample.expenses, sample.settings, 2026, 12, 4);
    expect(series).toHaveLength(4);
    expect(series[3].label).toBe("Dec");

    const json = serializeBackup(sample);
    const restored = parseBackupJson(json);
    expect(restored).not.toBeNull();
    expect(restored?.jobs.length).toBe(sample.jobs.length);
    expect(parseBackupJson("not-json")).toBeNull();

    const cleared = clearSampleData(sample);
    expect(cleared.isSampleData).toBe(false);
    expect(cleared.jobs).toHaveLength(0);
    expect(cleared.expenses).toHaveLength(0);
  });
});

describe("Gemini 3.5 Flash Lite receipt JSON parser", () => {
  it("parses strict JSON and markdown-fenced JSON with comma decimals", () => {
    const raw = [
      "```json",
      "{",
      "  \"name\": \"Jotun Drygolin 10L\",",
      "  \"vendor\": \"Fargerike Sogndal\",",
      "  \"totalNok\": \"1 490,50\",",
      "  \"date\": \"2026-12-26\",",
      "  \"mvaRate\": 25,",
      "  \"category\": \"paint_materials\"",
      "}",
      "```",
    ].join("\n");
    const parsed = parseGeminiReceiptJson(raw);
    expect(parsed).toEqual({
      name: "Jotun Drygolin 10L",
      vendor: "Fargerike Sogndal",
      totalNok: 1490.5,
      date: "2026-12-26",
      mvaRate: 25,
      category: "paint_materials",
      fikenKonto: "4000",
    });
  });

  it("handles partial fields and rejects garbage gracefully", () => {
    const partial = parseGeminiReceiptJson('{"vendor":"Circle K","totalNok":899}');
    expect(partial).toEqual({ vendor: "Circle K", totalNok: 899 });
    expect(parseGeminiReceiptJson("no json here")).toBeNull();
  });
});
