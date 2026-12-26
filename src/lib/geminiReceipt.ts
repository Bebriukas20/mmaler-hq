import type { ExpenseCategory, MvaRate } from "../types";
import { FIKEN_BY_CATEGORY, getDefaultFikenKonto } from "./fiken";
import { parseDecimal } from "./format";

export interface ScannedReceipt {
  name?: string;
  vendor?: string;
  totalNok?: number;
  date?: string;
  mvaRate?: MvaRate;
  category?: ExpenseCategory;
  fikenKonto?: string;
}

const VALID_CATEGORIES = new Set<string>(Object.keys(FIKEN_BY_CATEGORY));
const VALID_MVA_RATES = new Set<number>([25, 15, 12, 0]);

/**
 * Parse Gemini receipt JSON response safely (handles markdown code fences, partial fields, comma decimals).
 */
export function parseGeminiReceiptJson(rawText: string): ScannedReceipt | null {
  if (!rawText || typeof rawText !== "string") return null;
  let cleaned = rawText.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) return null;
  cleaned = cleaned.slice(firstBrace, lastBrace + 1);

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;

  const out: ScannedReceipt = {};

  if (typeof parsed.name === "string" && parsed.name.trim()) {
    out.name = parsed.name.trim().slice(0, 120);
  }
  if (typeof parsed.vendor === "string" && parsed.vendor.trim()) {
    out.vendor = parsed.vendor.trim().slice(0, 100);
  }

  const total = parseDecimal(parsed.totalNok as string | number | undefined);
  if (Number.isFinite(total) && total > 0) {
    out.totalNok = Math.round(total * 100) / 100;
  }

  if (typeof parsed.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date.trim())) {
    out.date = parsed.date.trim();
  }

  const mvaNum = Number(parsed.mvaRate);
  if (VALID_MVA_RATES.has(mvaNum)) {
    out.mvaRate = mvaNum as MvaRate;
  }

  if (typeof parsed.category === "string" && VALID_CATEGORIES.has(parsed.category.trim())) {
    out.category = parsed.category.trim() as ExpenseCategory;
  }

  if (typeof parsed.fikenKonto === "string" && /^\d{4}$/.test(parsed.fikenKonto.trim())) {
    out.fikenKonto = parsed.fikenKonto.trim();
  } else if (out.category) {
    out.fikenKonto = getDefaultFikenKonto(out.category);
  }

  return out;
}

const RECEIPT_PROMPT = `Extract receipt details for a Norwegian painting & workshop business (M.Maler).
Return ONLY strict JSON with these keys:
{
  "name": "Short English description of what was bought",
  "vendor": "Store or supplier name",
  "totalNok": 1234.50,
  "date": "YYYY-MM-DD",
  "mvaRate": 25,
  "category": "paint_materials | subcontractor | workshop | tools_equipment | workwear_gear | phone_software | van_fuel | ads | insurance_fees | other",
  "fikenKonto": "4000 | 4500 | 6300 | 6540 | 6553 | 6900 | 7000 | 7320 | 7500 | 7790"
}
Use Norwegian NS 4102 / Fiken Konto codes: 4000 Paint & Materials, 4500 Subcontractor, 6300 Workshop, 6540 Tools & Equipment, 6553 Workwear & Gear, 6900 Phone & Software, 7000 Van & Fuel, 7320 Ads, 7500 Insurance & Fees, 7790 Other.
mvaRate must be 25, 15, 12, or 0. Omit unknown fields rather than guessing wildly.`;

export async function scanReceiptWithGemini(base64Jpeg: string, apiKey: string): Promise<ScannedReceipt> {
  const endpoint =
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey.trim(),
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: RECEIPT_PROMPT },
            { inline_data: { mime_type: "image/jpeg", data: base64Jpeg } },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Gemini scan failed (${res.status})${errText ? ": " + errText.slice(0, 120) : ""}`);
  }

  const json = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  const parsed = parseGeminiReceiptJson(text);
  if (!parsed) {
    throw new Error("Could not read receipt fields from Gemini response.");
  }
  return parsed;
}
