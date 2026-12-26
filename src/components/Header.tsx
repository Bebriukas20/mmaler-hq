import { Settings } from "lucide-react";

interface HeaderProps {
  subtitle: string;
  onOpenSettings: () => void;
  rightSlot?: React.ReactNode;
}

export function Header({ subtitle, onOpenSettings, rightSlot }: HeaderProps) {
  return (
    <header className="w-full max-w-[480px] mx-auto px-4 pt-3 pb-2 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2.5 min-w-0">
        {/* M.Maler brand tile: #11161C rounded square, white M, Tangerine #F06429 paint dot */}
        <div
          className="shrink-0 flex items-center justify-center relative"
          style={{ width: 38, height: 38, borderRadius: 11, background: "#11161C" }}
          aria-hidden="true"
        >
          <svg width="24" height="24" viewBox="0 0 180 180" fill="none">
            <path
              d="M36 132V48h20l26 48 26-48h20v84h-18V78l-22 40h-12L54 78v54H36z"
              fill="#FFFFFF"
            />
            <circle cx="144" cy="124" r="13" fill="#F06429" />
          </svg>
        </div>
        <div className="min-w-0">
          <div className="text-[17px] font-bold leading-tight text-[#11161C] tracking-[-0.01em] truncate">
            M.Maler HQ
          </div>
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#5A6572] truncate">
            {subtitle}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {rightSlot}
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open Settings"
          className="w-10 h-10 rounded-full bg-white border border-[rgba(15,23,32,0.08)] flex items-center justify-center text-[#11161C] active:scale-95 transition-transform"
        >
          <Settings size={18} strokeWidth={1.9} />
        </button>
      </div>
    </header>
  );
}
