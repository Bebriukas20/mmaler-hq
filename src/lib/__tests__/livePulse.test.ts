import { describe, expect, it } from "vitest";
import {
  describeLastActivity,
  groupActivePages,
  isQuoteEvent,
  newHits,
  pageLabel,
  parsePulse,
} from "../livePulse";

describe("pageLabel", () => {
  it("maps mmaler.no paths to readable names", () => {
    expect(pageLabel("/")).toBe("Home");
    expect(pageLabel("/en/")).toBe("Home");
    expect(pageLabel("/fornying/")).toBe("Workshop");
    expect(pageLabel("/en/refinishing/")).toBe("Workshop");
    expect(pageLabel("/pristilbud/")).toBe("Quote form");
    expect(pageLabel("/en/quote/")).toBe("Quote form");
    expect(pageLabel("/prisestimat/")).toBe("Price estimate");
    expect(pageLabel("/kontakt/")).toBe("Contact");
    expect(pageLabel("/takmaling/")).toBe("Roof painting");
    expect(pageLabel("/maler-laerdal/")).toBe("Lærdal");
    expect(pageLabel("/en/painter-sogndal/")).toBe("Sogndal");
  });

  it("falls back to a capitalised last segment", () => {
    expect(pageLabel("/some-new-page/")).toBe("Some new page");
    expect(pageLabel("/404.html")).toBe("Not found");
  });
});

describe("parsePulse", () => {
  it("accepts a valid payload and drops malformed entries", () => {
    const d = parsePulse({
      activeNow: 2,
      activePages: [{ path: "/", count: 2 }, { path: 5 }],
      todayVisits: 9,
      recentHits: [{ ts: 10, path: "/", event: "pageview" }, { path: "/x" }],
      serverTs: 20,
    });
    expect(d).not.toBeNull();
    expect(d!.activeNow).toBe(2);
    expect(d!.activePages).toEqual([{ path: "/", count: 2 }]);
    expect(d!.recentHits).toHaveLength(1);
    expect(d!.todayVisits).toBe(9);
  });

  it("rejects unusable payloads", () => {
    expect(parsePulse(null)).toBeNull();
    expect(parsePulse({ error: "x" })).toBeNull();
  });
});

describe("pulse helpers", () => {
  it("finds hits newer than the last seen timestamp, oldest first", () => {
    const hits = [
      { ts: 30, path: "/", event: "pageview" },
      { ts: 10, path: "/", event: "pageview" },
      { ts: 20, path: "/kontakt/", event: "quote_focus" },
    ];
    expect(newHits(hits, 10).map((h) => h.ts)).toEqual([20, 30]);
    expect(newHits(hits, 30)).toEqual([]);
  });

  it("flags quote events", () => {
    expect(isQuoteEvent("quote_focus")).toBe(true);
    expect(isQuoteEvent("quote_open")).toBe(true);
    expect(isQuoteEvent("pageview")).toBe(false);
  });

  it("describes the last activity relative to the server clock", () => {
    const now = 1_000_000_000;
    expect(describeLastActivity(undefined, now)).toBe("No hits yet today");
    expect(describeLastActivity({ ts: now - 5000, path: "/", event: "pageview" }, now)).toBe("Just now · Home");
    expect(describeLastActivity({ ts: now - 4 * 60_000, path: "/pristilbud/", event: "quote_focus" }, now)).toBe("4 min ago · Quote form");
    expect(describeLastActivity({ ts: now - 3 * 60 * 60_000, path: "/kontakt/", event: "pageview" }, now)).toMatch(/^\d{2}:\d{2} · Contact$/);
  });

  it("groups active pages that share a label", () => {
    expect(groupActivePages([{ path: "/", count: 1 }, { path: "/en/", count: 2 }, { path: "/fornying/", count: 1 }])).toEqual([
      { label: "Home", count: 3 },
      { label: "Workshop", count: 1 },
    ]);
  });
});
