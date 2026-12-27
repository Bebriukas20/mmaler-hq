// Helpers for the desktop-only Live mmaler.no monitor (v1.2.0).

export const PULSE_URL = "https://mmaler.no/api/live-pulse";

export type PulseEvent = "pageview" | "ping" | "quote_open" | "quote_focus";

export interface PulseHit {
  ts: number;
  path: string;
  event: string;
}

export interface PulseData {
  activeNow: number;
  activePages: { path: string; count: number }[];
  todayVisits: number;
  recentHits: PulseHit[];
  serverTs: number;
}

const LABELS: [RegExp, string][] = [
  [/^\/(en\/?)?$/, "Home"],
  [/^\/(en\/)?(fornying|refinishing|verksted|workshop)/, "Workshop"],
  [/^\/(pristilbud|en\/quote)/, "Quote form"],
  [/^\/(prisestimat|en\/estimate)/, "Price estimate"],
  [/^\/(kontakt|en\/contact)/, "Contact"],
  [/^\/(utvendig-maling|en\/exterior-painting)/, "Exterior painting"],
  [/^\/(takmaling|en\/roof-painting)/, "Roof painting"],
  [/^\/(epoksygulv|en\/epoxy-floors)/, "Epoxy floors"],
  [/^\/(industrimaling|en\/industrial-painting)/, "Industrial painting"],
  [/^\/(innvendig|en\/interior)/, "Interior painting"],
  [/^\/(prosjekter|en\/projects)/, "Projects"],
  [/^\/(om-oss|en\/about)/, "About"],
  [/^\/(personvern|en\/privacy)/, "Privacy"],
  [/^\/maler-([a-z]+)/, ""],
  [/^\/en\/painter-([a-z]+)/, ""],
];

const TOWNS: Record<string, string> = {
  ardal: "Årdal",
  aurland: "Aurland",
  borgund: "Borgund",
  laerdal: "Lærdal",
  luster: "Luster",
  sogndal: "Sogndal",
};

/** Human-friendly page name for an mmaler.no path. */
export function pageLabel(path: string): string {
  const p = (path || "/").split(/[?#]/)[0].toLowerCase();
  for (const [re, label] of LABELS) {
    const m = re.exec(p);
    if (!m) continue;
    if (label) return label;
    const town = m[1];
    return TOWNS[town] ?? town.charAt(0).toUpperCase() + town.slice(1);
  }
  if (/404/.test(p)) return "Not found";
  const seg = p.split("/").filter(Boolean).pop() ?? "";
  if (!seg) return "Home";
  const words = seg.replace(/[-_]+/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function isQuoteEvent(event: string): boolean {
  return event === "quote_open" || event === "quote_focus";
}

export function eventLabel(event: string): string {
  if (event === "quote_focus") return "Quote form";
  if (event === "quote_open") return "Quote link";
  return "";
}

/** Parse and sanity-check the endpoint payload. Returns null if unusable. */
export function parsePulse(raw: unknown): PulseData | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.activeNow !== "number") return null;
  const pages = Array.isArray(r.activePages)
    ? (r.activePages as unknown[])
        .filter((x): x is { path: string; count: number } =>
          !!x && typeof x === "object" && typeof (x as { path?: unknown }).path === "string" && typeof (x as { count?: unknown }).count === "number")
        .map((x) => ({ path: x.path, count: x.count }))
    : [];
  const hits = Array.isArray(r.recentHits)
    ? (r.recentHits as unknown[])
        .filter((x): x is PulseHit => !!x && typeof x === "object" && typeof (x as { ts?: unknown }).ts === "number")
        .map((x) => ({
          ts: x.ts,
          path: typeof x.path === "string" ? x.path : "/",
          event: typeof x.event === "string" ? x.event : "pageview",
        }))
    : [];
  return {
    activeNow: Math.max(0, Math.round(r.activeNow)),
    activePages: pages,
    todayVisits: typeof r.todayVisits === "number" ? Math.max(0, Math.round(r.todayVisits)) : 0,
    recentHits: hits,
    serverTs: typeof r.serverTs === "number" ? r.serverTs : Date.now(),
  };
}

/** Hits newer than the last seen timestamp, oldest first. */
export function newHits(hits: PulseHit[], lastSeenTs: number): PulseHit[] {
  return hits.filter((h) => h.ts > lastSeenTs).sort((a, b) => a.ts - b.ts);
}

/** "Just now · Home", "4 min ago · Quote form", "14:58 · Home". Uses the server clock to avoid device clock skew. */
export function describeLastActivity(hit: PulseHit | undefined, serverTs: number): string {
  if (!hit) return "No hits yet today";
  const age = Math.max(0, serverTs - hit.ts);
  let when: string;
  if (age < 60_000) when = "Just now";
  else if (age < 60 * 60_000) when = `${Math.floor(age / 60_000)} min ago`;
  else {
    when = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Oslo",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(hit.ts));
    if (age >= 24 * 60 * 60_000) {
      const day = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Oslo", day: "numeric", month: "short" }).format(new Date(hit.ts));
      when = `${day} ${when}`;
    }
  }
  const what = eventLabel(hit.event) || pageLabel(hit.path);
  return `${when} · ${what}`;
}

/** Merge active pages that share a label, e.g. / and /en/ both become Home. */
export function groupActivePages(pages: { path: string; count: number }[]): { label: string; count: number }[] {
  const map = new Map<string, number>();
  for (const p of pages) {
    const label = pageLabel(p.path);
    map.set(label, (map.get(label) ?? 0) + p.count);
  }
  return [...map.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
}
