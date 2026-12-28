import { beforeEach, describe, expect, it } from "vitest";
import {
  BUILDERS_STORAGE_KEY,
  SEED_BUILDERS,
  formatBuilderDate,
  loadBuilders,
  mergeSeedBuilders,
  nextBuilderStatus,
  type Builder,
  type BuilderStatus,
} from "../builders";
import { parseBackupBuilders, serializeBackup } from "../storage";
import { createEmptyData } from "../storage";

function memoryStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  };
}

beforeEach(() => {
  (globalThis as unknown as { localStorage: Storage }).localStorage = memoryStorage() as unknown as Storage;
});

describe("B2B builders tracker", () => {
  it("seeds all 16 Sogn builders emailed on 28 Dec 2026", () => {
    const list = loadBuilders();
    expect(list).toHaveLength(16);
    expect(SEED_BUILDERS).toHaveLength(16);
    expect(list.map((b) => b.company)).toEqual([
      "Fretland Bygg AS",
      "AH Bygg",
      "Tharaso AS",
      "Einarsen Eigedom",
      "Årdal Boligbyggelag",
      "Byggmeister Tore Hovland AS",
      "SBM AS",
      "Sogn Snikkarlag AS",
      "Sognehus AS",
      "Årdal Byggservice AS",
      "Kollsete og Liheim Byggteam AS",
      "Skjeldestad Bygg AS",
      "Veidekke Entreprenør AS, Avd. Sogndal",
      "Kleiven Sogn AS",
      "Nordbohus Sogn AS",
      "Hjelmeland Byggforretning AS",
    ]);
    expect(list.every((b) => b.status === "Sent" && b.sentDate === "2026-12-28")).toBe(true);
    expect(list.find((b) => b.company === "Veidekke Entreprenør AS, Avd. Sogndal")?.email).toBe("sogndal@veidekke.no");
    expect(formatBuilderDate("2026-12-28")).toBe("28 Dec 2026");
  });

  it("merges safely on reload: keeps user status, notes, edits and custom companies", () => {
    const first = loadBuilders();
    const edited: Builder[] = first
      .filter((b) => b.id !== "seed-sbm")
      .map((b) => (b.id === "seed-ah-bygg" ? { ...b, status: "Quoted" as BuilderStatus, note: "Call Monday" } : b));
    // user re-added SBM manually under a custom id with the same email (different case)
    edited.push({
      id: "custom-sbm",
      company: "SBM AS",
      town: "Vik",
      email: "POST@sognbygg.no",
      sentDate: "2026-12-28",
      status: "Replied",
      note: "Interested",
      createdAt: "2026-12-28T10:00:00.000Z",
    });
    edited.unshift({
      id: "custom-1",
      company: "Fjord Bygg AS",
      town: "Luster",
      email: "post@fjordbygg.example",
      sentDate: "2026-12-29",
      status: "Sent",
      note: "",
      createdAt: "2026-12-29T10:00:00.000Z",
    });
    localStorage.setItem(BUILDERS_STORAGE_KEY, JSON.stringify(edited));

    const reloaded = loadBuilders();
    expect(reloaded).toHaveLength(17);
    expect(reloaded.find((b) => b.id === "seed-ah-bygg")).toMatchObject({ status: "Quoted", note: "Call Monday" });
    expect(reloaded.find((b) => b.id === "custom-1")?.company).toBe("Fjord Bygg AS");
    expect(reloaded.filter((b) => b.email.toLowerCase() === "post@sognbygg.no")).toHaveLength(1);
    expect(reloaded.find((b) => b.id === "custom-sbm")?.status).toBe("Replied");
    // second reload is stable
    expect(loadBuilders()).toEqual(reloaded);
  });

  it("re-adds a seed that is missing entirely", () => {
    const stored = SEED_BUILDERS.filter((b) => b.id !== "seed-sognehus").map((b) => ({ ...b }));
    const merged = mergeSeedBuilders(stored);
    expect(merged).toHaveLength(16);
    expect(merged.some((b) => b.id === "seed-sognehus")).toBe(true);
  });

  it("cycles Sent → Replied → Quoted → Won → Pass → Sent", () => {
    const seq: BuilderStatus[] = ["Sent"];
    for (let i = 0; i < 5; i++) seq.push(nextBuilderStatus(seq[seq.length - 1]));
    expect(seq).toEqual(["Sent", "Replied", "Quoted", "Won", "Pass", "Sent"]);
  });

  it("includes builders in JSON backup and reads them back", () => {
    const list = loadBuilders().map((b) => (b.id === "seed-tharaso" ? { ...b, status: "Won" as BuilderStatus, note: "Signed" } : b));
    const json = serializeBackup(createEmptyData(), list);
    const back = parseBackupBuilders(json);
    expect(back).toHaveLength(16);
    expect(back?.find((b) => b.id === "seed-tharaso")).toMatchObject({ status: "Won", note: "Signed" });
    expect(parseBackupBuilders(JSON.stringify({ app: "mmaler-hq", data: createEmptyData() }))).toBeNull();
  });
});
