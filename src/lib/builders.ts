export type BuilderStatus = "Sent" | "Replied" | "Quoted" | "Won" | "Pass";

export interface Builder {
  id: string;
  company: string;
  town: string;
  email: string;
  /** ISO YYYY-MM-DD */
  sentDate: string;
  status: BuilderStatus;
  note: string;
  /** true for the 16 pre-seeded Sogn builders */
  seeded?: boolean;
  createdAt: string;
}

export const BUILDERS_STORAGE_KEY = "mmaler_hq_builders_v1";

export const BUILDER_STATUSES: BuilderStatus[] = ["Sent", "Replied", "Quoted", "Won", "Pass"];

export const SEED_SENT_DATE = "2026-12-28";

const SEED_CREATED_AT = "2026-12-28T00:00:00.000Z";

/** 16 Sogn builders & property companies emailed on 28 Dec 2026. */
export const SEED_BUILDERS: Builder[] = [
  ["fretland-bygg", "Fretland Bygg AS", "Lærdal", "post@fretland-bygg.no"],
  ["ah-bygg", "AH Bygg", "Sogndal", "post@ahbygg.net"],
  ["tharaso", "Tharaso AS", "Sogndal", "firmapost@tharaso.no"],
  ["einarsen-eigedom", "Einarsen Eigedom", "Sogndal", "post@einarseneigedom.no"],
  ["ardal-boligbyggelag", "Årdal Boligbyggelag", "Årdal", "firmapost@aabbl.no"],
  ["tore-hovland", "Byggmeister Tore Hovland AS", "Kaupanger", "post@torehovland.no"],
  ["sbm", "SBM AS", "Vik", "post@sognbygg.no"],
  ["sogn-snikkarlag", "Sogn Snikkarlag AS", "Sogndal", "post@sognsnikkarlag.no"],
  ["sognehus", "Sognehus AS", "Kaupanger", "post@sognehus.no"],
  ["ardal-byggservice", "Årdal Byggservice AS", "Årdalstangen", "avalsvik@ardalbygg.no"],
  ["kl-byggteam", "Kollsete og Liheim Byggteam AS", "Sogndal", "post@klbyggteam.no"],
  ["skjeldestad-bygg", "Skjeldestad Bygg AS", "Sogndal", "post@skjeldestadbygg.no"],
  ["veidekke-sogndal", "Veidekke Entreprenør AS, Avd. Sogndal", "Sogndal", "sogndal@veidekke.no"],
  ["kleiven-sogn", "Kleiven Sogn AS", "Årdalstangen", "rok@kleivensogn.no"],
  ["nordbohus-sogn", "Nordbohus Sogn AS", "Kaupanger", "post@nordbohus-sogn.no"],
  ["hjelmeland-bygg", "Hjelmeland Byggforretning AS", "Kaupanger", "post@hjelmelandbygg.no"],
].map(([slug, company, town, email]) => ({
  id: `seed-${slug}`,
  company,
  town,
  email,
  sentDate: SEED_SENT_DATE,
  status: "Sent" as BuilderStatus,
  note: "",
  seeded: true,
  createdAt: SEED_CREATED_AT,
}));

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isBuilderStatus(v: unknown): v is BuilderStatus {
  return typeof v === "string" && (BUILDER_STATUSES as string[]).includes(v);
}

/** Sent → Replied → Quoted → Won → Pass → Sent */
export function nextBuilderStatus(status: BuilderStatus): BuilderStatus {
  const i = BUILDER_STATUSES.indexOf(status);
  return BUILDER_STATUSES[(i + 1) % BUILDER_STATUSES.length];
}

function sanitizeBuilder(raw: unknown): Builder | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id) return null;
  if (typeof o.company !== "string" || !o.company.trim()) return null;
  return {
    id: o.id,
    company: o.company,
    town: typeof o.town === "string" ? o.town : "",
    email: typeof o.email === "string" ? o.email : "",
    sentDate: typeof o.sentDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.sentDate) ? o.sentDate : "",
    status: isBuilderStatus(o.status) ? o.status : "Sent",
    note: typeof o.note === "string" ? o.note : "",
    seeded: o.seeded === true,
    createdAt: typeof o.createdAt === "string" ? o.createdAt : SEED_CREATED_AT,
  };
}

export function sanitizeBuilders(raw: unknown): Builder[] {
  if (!Array.isArray(raw)) return [];
  const out: Builder[] = [];
  const ids = new Set<string>();
  for (const item of raw) {
    const b = sanitizeBuilder(item);
    if (b && !ids.has(b.id)) {
      ids.add(b.id);
      out.push(b);
    }
  }
  return out;
}

/**
 * Adds any seed builder missing from the stored list (matched by stable id or
 * normalized email). Existing entries are kept exactly as stored, so user
 * status changes, notes, edited details and custom companies are never overwritten.
 */
export function mergeSeedBuilders(stored: Builder[] | null | undefined): Builder[] {
  const list = stored ? [...stored] : [];
  const ids = new Set(list.map((b) => b.id));
  const emails = new Set(list.map((b) => normalizeEmail(b.email)).filter(Boolean));
  for (const seed of SEED_BUILDERS) {
    if (ids.has(seed.id) || emails.has(normalizeEmail(seed.email))) continue;
    list.push({ ...seed });
    ids.add(seed.id);
    emails.add(normalizeEmail(seed.email));
  }
  return list;
}

export function loadBuilders(): Builder[] {
  let stored: Builder[] | null = null;
  try {
    const raw = localStorage.getItem(BUILDERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      stored = Array.isArray(parsed) ? sanitizeBuilders(parsed) : null;
    }
  } catch {
    stored = null;
  }
  const merged = mergeSeedBuilders(stored);
  saveBuilders(merged);
  return merged;
}

export function saveBuilders(builders: Builder[]): void {
  try {
    localStorage.setItem(BUILDERS_STORAGE_KEY, JSON.stringify(builders));
  } catch {
    // ignore quota errors
  }
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-28" → "28 Dec 2026" */
export function formatBuilderDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return "—";
  const month = MONTHS[Number(m[2]) - 1];
  if (!month) return "—";
  return `${Number(m[3])} ${month} ${m[1]}`;
}

export function newBuilderId(): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  return `custom-${rand}`;
}
