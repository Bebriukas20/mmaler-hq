import { useEffect, useRef, useState } from "react";
import { Building2, CalendarDays, Camera, Clock, Landmark, LayoutGrid, PaintRoller, Plus, Receipt, Settings } from "lucide-react";
import type { TabId } from "../types";

interface SidebarProps {
  activeTab: TabId;
  onSelect: (tab: TabId) => void;
  onOpenSettings: () => void;
  onAddJob: () => void;
  onSnapReceipt: () => void;
  onLogHours: () => void;
}

const TABS: { id: TabId; label: string; Icon: typeof LayoutGrid }[] = [
  { id: "overview", label: "Overview", Icon: LayoutGrid },
  { id: "jobs", label: "Jobs", Icon: PaintRoller },
  { id: "calendar", label: "Calendar", Icon: CalendarDays },
  { id: "expenses", label: "Expenses", Icon: Receipt },
  { id: "tax", label: "Tax & MVA", Icon: Landmark },
  { id: "builders", label: "Builders", Icon: Building2 },
];

export function BrandMark({ size = 38 }: { size?: number }) {
  return (
    <div
      className="shrink-0 flex items-center justify-center relative"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.29), background: "#11161C" }}
      aria-hidden="true"
    >
      <svg width={size * 0.63} height={size * 0.63} viewBox="0 0 180 180" fill="none">
        <path d="M36 132V48h20l26 48 26-48h20v84h-18V78l-22 40h-12L54 78v54H36z" fill="#FFFFFF" />
        <circle cx="144" cy="124" r="13" fill="#F06429" />
      </svg>
    </div>
  );
}

export function Sidebar({ activeTab, onSelect, onOpenSettings, onAddJob, onSnapReceipt, onLogHours }: SidebarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const items = [
    { label: "Add Job", hint: "On-site or workshop refinishing", Icon: PaintRoller, bg: "#EBF2FF", fg: "#1554D6", run: onAddJob },
    { label: "Snap Receipt / Expense", hint: "Photo stays on this device", Icon: Camera, bg: "#FFF0E9", fg: "#C2410C", run: onSnapReceipt },
    { label: "Log Hours", hint: "Shift timer or manual hours", Icon: Clock, bg: "#E6F7F1", fg: "#087A54", run: onLogHours },
  ];

  return (
    <aside
      className="hidden lg:flex fixed left-0 top-0 bottom-0 z-30 desk-sidebar w-[248px] flex-col bg-white border-r border-[#E6E8EC]"
      aria-label="Desktop sidebar"
    >
      <div className="px-5 pt-6 pb-5 flex items-center gap-3">
        <BrandMark size={40} />
        <div className="min-w-0">
          <div className="text-[17px] font-bold leading-tight text-[#11161C] tracking-[-0.01em]">M.Maler HQ</div>
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#5A6572]">Workshop · Sogn</div>
        </div>
      </div>

      <div className="px-4 pb-5 relative" ref={wrapRef}>
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          className="w-full h-11 rounded-[12px] bg-[#11161C] text-white text-[14px] font-bold inline-flex items-center justify-center gap-2 hover:bg-[#1d2530] transition-colors"
        >
          <Plus size={17} strokeWidth={2.3} />
          New
        </button>
        {menuOpen && (
          <div
            role="menu"
            aria-label="Quick add"
            className="absolute left-4 right-4 top-[50px] z-40 bg-white rounded-[14px] border border-[rgba(15,23,32,0.1)] p-1.5 flex flex-col gap-0.5"
            style={{ boxShadow: "0 14px 34px rgba(17, 22, 28, 0.16)" }}
          >
            {items.map(({ label, hint, Icon, bg, fg, run }) => (
              <button
                key={label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  run();
                }}
                className="w-full px-2.5 py-2 rounded-[10px] flex items-center gap-3 text-left hover:bg-[#F7F8FA]"
              >
                <span className="shrink-0 w-8 h-8 rounded-[9px] flex items-center justify-center" style={{ background: bg, color: fg }}>
                  <Icon size={16} strokeWidth={1.9} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-semibold text-[#11161C] leading-tight">{label}</span>
                  <span className="block text-[11.5px] font-medium text-[#5A6572] leading-tight mt-0.5">{hint}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <nav aria-label="Desktop navigation" className="px-3 flex flex-col gap-1">
        {TABS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              aria-current={active ? "page" : undefined}
              className="h-11 px-3 rounded-[11px] flex items-center gap-3 text-left transition-colors"
              style={{
                background: active ? "#F1F3F6" : "transparent",
                color: active ? "#11161C" : "#5A6572",
                boxShadow: active ? "inset 3px 0 0 #11161C" : "none",
              }}
            >
              <Icon size={19} strokeWidth={active ? 2 : 1.8} />
              <span className="text-[14.5px]" style={{ fontWeight: active ? 700 : 600 }}>
                {label}
              </span>
            </button>
          );
        })}
      </nav>

      <div className="mt-auto px-3 pb-5 pt-4 border-t border-[#E6E8EC] mx-0">
        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full h-11 px-3 rounded-[11px] flex items-center gap-3 text-left text-[#5A6572] hover:bg-[#F7F8FA] transition-colors"
        >
          <Settings size={19} strokeWidth={1.8} />
          <span className="text-[14.5px] font-semibold">Settings</span>
        </button>
      </div>
    </aside>
  );
}
