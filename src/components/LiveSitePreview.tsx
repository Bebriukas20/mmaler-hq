import { useState } from "react";
import { ArrowUpRight, ChevronDown, ChevronUp, Monitor, RotateCw, Smartphone } from "lucide-react";

const COLLAPSE_KEY = "mmaler-hq-live-preview-collapsed";
const PREVIEW_BASE = "https://mmaler.no/?hq_preview=1";
const FRAME_H = 680;

type ViewMode = "desktop" | "phone";

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Desktop-only (>= 1024px) framed live preview of mmaler.no, shown below the
 * Live site monitor on Overview. Mounted only on desktop, so phones and tablets
 * never render the card or load the iframe. The iframe URL carries
 * hq_preview=1 so the site's beacon does not count these views.
 */
export function LiveSitePreview() {
  const [collapsed, setCollapsed] = useState<boolean>(readCollapsed);
  const [mode, setMode] = useState<ViewMode>("desktop");
  const [reloadKey, setReloadKey] = useState(0);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  };

  const src = reloadKey === 0 ? PREVIEW_BASE : `${PREVIEW_BASE}&r=${reloadKey}`;
  const phone = mode === "phone";

  const segBtn = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-[8px] px-3 h-8 text-[12.5px] font-semibold transition-colors ${
      active ? "bg-white text-[#11161C] shadow-[0_1px_2px_rgba(15,23,32,0.10)]" : "text-[#5A6572] hover:text-[#11161C]"
    }`;

  return (
    <section
      className="hidden lg:flex card-studio flex-col gap-4 p-5"
      aria-label="mmaler.no live site preview"
      data-live-site-preview
      data-collapsed={collapsed ? "1" : "0"}
    >
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex h-2.5 w-2.5 shrink-0 rounded-full bg-[#0D9F6E]" aria-hidden="true" />
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#5A6572]">Live website</div>
            <div className="text-[17px] font-bold text-[#11161C] leading-tight">mmaler.no · Live site</div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-0.5 rounded-[10px] bg-[#F1F2F4] p-0.5" role="group" aria-label="Preview width">
            <button
              type="button"
              onClick={() => setMode("desktop")}
              aria-pressed={!phone}
              className={segBtn(!phone)}
              data-preview-mode="desktop"
            >
              <Monitor size={14} strokeWidth={2.2} />
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setMode("phone")}
              aria-pressed={phone}
              className={segBtn(phone)}
              data-preview-mode="phone"
            >
              <Smartphone size={14} strokeWidth={2.2} />
              Phone
            </button>
          </div>

          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            disabled={collapsed}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E8EC] bg-white px-3 h-9 text-[12.5px] font-semibold text-[#11161C] hover:bg-[#F7F8FA] disabled:opacity-40 disabled:cursor-default transition-colors"
            aria-label="Reload preview"
            data-preview-reload
          >
            <RotateCw size={14} strokeWidth={2.2} />
            Reload
          </button>

          <button
            type="button"
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E8EC] bg-white px-3 h-9 text-[12.5px] font-semibold text-[#11161C] hover:bg-[#F7F8FA] transition-colors"
            data-preview-collapse
          >
            {collapsed ? <ChevronDown size={15} strokeWidth={2.2} /> : <ChevronUp size={15} strokeWidth={2.2} />}
            {collapsed ? "Expand" : "Collapse"}
          </button>

          <a
            href="https://mmaler.no/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 ml-1 text-[13px] font-semibold text-[#1554D6] hover:underline"
          >
            Open
            <ArrowUpRight size={15} strokeWidth={2.2} />
          </a>
        </div>
      </div>

      {!collapsed && (
        <div
          className={`rounded-[14px] border border-[#E6E8EC] bg-[#F7F8FA] overflow-hidden ${phone ? "flex justify-center px-4 py-5" : ""}`}
          data-preview-stage
        >
          <div
            className={`overflow-hidden bg-white ${
              phone
                ? "w-[390px] max-w-full rounded-[22px] border-[6px] border-[#11161C] shadow-[0_8px_24px_rgba(15,23,32,0.12)]"
                : "w-full rounded-[10px] border border-[#E6E8EC]"
            }`}
            data-preview-frame
            data-view={mode}
          >
            <iframe
              key={`${reloadKey}-${mode}`}
              src={src}
              loading="lazy"
              title="mmaler.no live preview"
              className="block w-full border-0 bg-white"
              style={{ height: FRAME_H }}
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      )}
    </section>
  );
}
