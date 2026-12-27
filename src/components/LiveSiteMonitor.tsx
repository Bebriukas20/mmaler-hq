import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import {
  PULSE_URL,
  describeLastActivity,
  groupActivePages,
  isQuoteEvent,
  newHits,
  parsePulse,
  type PulseData,
} from "../lib/livePulse";

const POLL_MS = 7000;
const STRIP_H = 116;

type Status = "loading" | "ok" | "error";

interface Spike {
  born: number; // performance.now()
  quote: boolean;
}

/**
 * Desktop-only (>= 1024px) live monitor for mmaler.no. Mounted only on desktop,
 * so mobile never polls the endpoint or creates the canvas.
 */
export function LiveSiteMonitor() {
  const [data, setData] = useState<PulseData | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(0);
  const spikesRef = useRef<Spike[]>([]);
  const lastHitTsRef = useRef<number | null>(null);

  useEffect(() => {
    let stopped = false;
    let timer: number | undefined;
    let controller: AbortController | null = null;

    const poll = async () => {
      if (stopped || document.hidden) return;
      controller?.abort();
      controller = new AbortController();
      try {
        const res = await fetch(`${PULSE_URL}?t=${Date.now()}`, { cache: "no-store", signal: controller.signal });
        if (!res.ok) throw new Error(String(res.status));
        const parsed = parsePulse(await res.json());
        if (!parsed) throw new Error("bad payload");
        if (stopped) return;
        const newest = parsed.recentHits.reduce((m, h) => Math.max(m, h.ts), 0);
        if (lastHitTsRef.current !== null) {
          const fresh = newHits(parsed.recentHits, lastHitTsRef.current).slice(-4);
          const now = performance.now();
          fresh.forEach((h, i) => spikesRef.current.push({ born: now + i * 450, quote: isQuoteEvent(h.event) }));
        }
        if (newest > (lastHitTsRef.current ?? 0)) lastHitTsRef.current = newest;
        if (lastHitTsRef.current === null) lastHitTsRef.current = 0;
        activeRef.current = parsed.activeNow;
        setData(parsed);
        setStatus("ok");
      } catch (err) {
        if (stopped || (err instanceof DOMException && err.name === "AbortError")) return;
        setStatus("error");
      }
    };

    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(async () => {
        await poll();
        schedule();
      }, POLL_MS);
    };

    const onVisibility = () => {
      if (!document.hidden) {
        void poll();
        schedule();
      } else {
        window.clearTimeout(timer);
      }
    };

    void poll();
    schedule();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // Oscilloscope strip
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let width = 0;
    let raf = 0;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, Math.round(rect.width));
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(STRIP_H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = (tMs: number) => {
      const t = tMs / 1000;
      const w = width;
      const h = STRIP_H;
      const mid = h / 2 + 4;
      const active = activeRef.current;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#11161C";
      ctx.fillRect(0, 0, w, h);

      // grid
      ctx.strokeStyle = "rgba(255,255,255,0.045)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0.5; x < w; x += 32) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = 0.5; y < h; y += 28) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.09)";
      ctx.beginPath();
      ctx.moveTo(0, Math.round(mid) + 0.5);
      ctx.lineTo(w, Math.round(mid) + 0.5);
      ctx.stroke();

      // expire old spikes
      spikesRef.current = spikesRef.current.filter((s) => tMs - s.born < 4200 && tMs >= s.born - 50);

      const step = 2;
      const pts: number[] = [];
      for (let x = 0; x <= w; x += step) {
        let y = 0;
        if (active > 0) {
          const amp = Math.min(15, 7 + active * 2.2);
          const sweep = x * 0.018 - t * 2.6;
          const env = 0.55 + 0.45 * Math.sin(x * 0.006 - t * 0.9);
          y -= amp * env * Math.sin(sweep) * (0.75 + 0.25 * Math.sin(x * 0.041 - t * 4.1));
          y -= amp * 0.28 * Math.sin(x * 0.073 + t * 5.3);
        } else {
          y -= 1.1 * Math.sin(t * 0.8) * Math.sin(x * 0.01);
        }
        for (const s of spikesRef.current) {
          const age = (tMs - s.born) / 1000;
          if (age < 0) continue;
          const speed = w / 2.6; // px per second, spike travels left -> right
          const cx = age * speed - 30;
          const d = x - cx;
          const sigma = s.quote ? 16 : 12;
          const fade = Math.max(0, 1 - age / 4.2);
          const peak = (s.quote ? 44 : 32) * fade;
          const g = Math.exp(-(d * d) / (2 * sigma * sigma));
          const ring = Math.exp(-((d + sigma * 1.6) ** 2) / (2 * (sigma * 0.55) ** 2));
          const ring2 = Math.exp(-((d - sigma * 1.5) ** 2) / (2 * (sigma * 0.5) ** 2));
          y += -peak * g + peak * 0.38 * ring + peak * 0.3 * ring2;
        }
        pts.push(Math.max(6, Math.min(h - 6, mid + y)));
      }

      const trace = () => {
        ctx.beginPath();
        pts.forEach((y, i) => (i === 0 ? ctx.moveTo(0, y) : ctx.lineTo(i * step, y)));
      };

      const live = active > 0 || spikesRef.current.length > 0;
      if (live) {
        // phosphor glow trail
        ctx.save();
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        trace();
        ctx.strokeStyle = "rgba(13,159,110,0.22)";
        ctx.lineWidth = 9;
        ctx.shadowColor = "rgba(52,211,153,0.75)";
        ctx.shadowBlur = 18;
        ctx.stroke();
        const grad = ctx.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, "#0D9F6E");
        grad.addColorStop(0.5, "#34D399");
        grad.addColorStop(1, "#6EE7B7");
        trace();
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.2;
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.restore();

        // tangerine accent on quote spikes: redraw the spike neighbourhood in tangerine
        for (const s of spikesRef.current) {
          if (!s.quote) continue;
          const age = (tMs - s.born) / 1000;
          if (age < 0) continue;
          const cx = age * (w / 2.6) - 30;
          ctx.save();
          ctx.beginPath();
          ctx.rect(cx - 46, 0, 92, h);
          ctx.clip();
          trace();
          ctx.strokeStyle = "#F06429";
          ctx.lineWidth = 2.6;
          ctx.shadowColor = "rgba(240,100,41,0.85)";
          ctx.shadowBlur = 14;
          ctx.stroke();
          ctx.restore();
        }

        // leading scan head
        const headX = ((t * 140) % (w + 80)) - 40;
        const hi = Math.max(0, Math.min(pts.length - 1, Math.round(headX / step)));
        if (headX >= 0 && headX <= w) {
          ctx.save();
          ctx.fillStyle = "#D1FAE5";
          ctx.shadowColor = "#34D399";
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(headX, pts[hi], 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else {
        ctx.save();
        trace();
        ctx.strokeStyle = "rgba(148,163,184,0.55)";
        ctx.lineWidth = 1.5;
        ctx.shadowColor = "rgba(148,163,184,0.35)";
        ctx.shadowBlur = 6 + 3 * Math.sin(t * 0.8);
        ctx.stroke();
        ctx.restore();
      }

      // corner labels
      ctx.font = "600 10px 'IBM Plex Mono', monospace";
      ctx.fillStyle = "rgba(255,255,255,0.38)";
      ctx.textBaseline = "top";
      ctx.fillText("mmaler.no · live signal", 12, 9);
      ctx.textAlign = "right";
      ctx.fillStyle = active > 0 ? "rgba(110,231,183,0.85)" : "rgba(255,255,255,0.38)";
      ctx.fillText(active > 0 ? `${active} on site` : "idle", w - 12, 9);
      ctx.textAlign = "left";

      if (!reduceMotion) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const activeNow = data?.activeNow ?? 0;
  const live = status === "ok" && activeNow > 0;
  const pages = data ? groupActivePages(data.activePages) : [];
  const lastHit = data?.recentHits[0];

  const badge =
    status === "error"
      ? { text: "Reconnecting…", cls: "bg-[#F1F2F4] text-[#5A6572]" }
      : status === "loading"
        ? { text: "Connecting…", cls: "bg-[#F1F2F4] text-[#5A6572]" }
        : live
          ? { text: `Live · ${activeNow} active`, cls: "bg-[#E6F7F1] text-[#087A54]" }
          : { text: "Quiet", cls: "bg-[#F1F2F4] text-[#5A6572]" };

  return (
    <section className="hidden lg:flex card-studio flex-col gap-4 p-5" aria-label="Live mmaler.no monitor" data-live-monitor>
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
            {live && <span className="absolute inline-flex h-full w-full rounded-full bg-[#0D9F6E] opacity-60 animate-ping" />}
            <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${live ? "bg-[#0D9F6E]" : "bg-[#B8BFC7]"}`} />
          </span>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#5A6572]">Live site monitor</div>
            <div className="text-[17px] font-bold text-[#11161C] leading-tight">mmaler.no</div>
          </div>
          <span className={`ml-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.06em] font-mono-num ${badge.cls}`}>
            {badge.text}
          </span>
        </div>
        <a
          href="https://mmaler.no/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#1554D6] hover:underline shrink-0"
        >
          Open mmaler.no
          <ArrowUpRight size={15} strokeWidth={2.2} />
        </a>
      </div>

      <div className="grid grid-cols-[minmax(0,300px)_minmax(0,1fr)] xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)] gap-5 items-stretch">
        <div className="grid grid-cols-2 gap-3 content-start">
          <div className="rounded-[14px] bg-[#F7F8FA] px-3.5 py-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#5A6572]">Active now</div>
            <div className={`stat-num font-mono-num text-[30px] leading-none font-semibold mt-1.5 ${live ? "text-[#0D9F6E]" : "text-[#11161C]"}`}>
              {data ? activeNow : "–"}
            </div>
          </div>
          <div className="rounded-[14px] bg-[#F7F8FA] px-3.5 py-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#5A6572]">Visits today</div>
            <div className="stat-num font-mono-num text-[30px] leading-none font-semibold mt-1.5 text-[#11161C]">
              {data ? data.todayVisits : "–"}
            </div>
          </div>
          <div className="rounded-[14px] bg-[#F7F8FA] px-3.5 py-3 col-span-2">
            <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#5A6572]">Active pages</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {!data ? (
                <span className="text-[13px] text-[#5A6572]">–</span>
              ) : activeNow === 0 || pages.length === 0 ? (
                <span className="text-[13px] font-medium text-[#5A6572]">Quiet right now</span>
              ) : (
                pages.map((p) => (
                  <span
                    key={p.label}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E6E8EC] bg-white px-2.5 py-1 text-[12.5px] font-semibold text-[#11161C]"
                  >
                    {p.label}
                    {p.count > 1 && <span className="font-mono-num text-[#087A54]">{p.count}</span>}
                  </span>
                ))
              )}
            </div>
          </div>
          <div className="col-span-2 px-0.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#5A6572]">Last activity</div>
            <div className="mt-1 text-[13.5px] font-semibold text-[#11161C] font-mono-num">
              {data ? describeLastActivity(lastHit, data.serverTs) : "–"}
            </div>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-[14px] bg-[#11161C] min-h-[116px]">
          <canvas ref={canvasRef} className="block w-full" style={{ height: STRIP_H }} aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
