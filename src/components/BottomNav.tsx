import { Building2, CalendarDays, Landmark, LayoutGrid, PaintRoller, Receipt } from "lucide-react";
import type { TabId } from "../types";

interface BottomNavProps {
  activeTab: TabId;
  onSelect: (tab: TabId) => void;
}

const TABS: { id: TabId; label: string; Icon: typeof LayoutGrid }[] = [
  { id: "overview", label: "Overview", Icon: LayoutGrid },
  { id: "jobs", label: "Jobs", Icon: PaintRoller },
  { id: "calendar", label: "Calendar", Icon: CalendarDays },
  { id: "expenses", label: "Expenses", Icon: Receipt },
  { id: "tax", label: "Tax", Icon: Landmark },
  { id: "builders", label: "Builders", Icon: Building2 },
];

export function BottomNav({ activeTab, onSelect }: BottomNavProps) {
  return (
    <nav
      aria-label="Primary navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[rgba(15,23,32,0.08)]"
      style={{
        background: "rgba(255, 255, 255, 0.96)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
      }}
    >
      <div className="w-full max-w-[480px] mx-auto grid grid-cols-6 safe-bottom">
        {TABS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              aria-current={active ? "page" : undefined}
              className="relative flex flex-col items-center justify-center pt-2 pb-1 min-h-[62px] focus:outline-none"
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 -translate-x-1/2"
                  style={{
                    width: 22,
                    height: 3,
                    background: "#0D9F6E",
                    borderRadius: "0 0 3px 3px",
                  }}
                />
              )}
              <span
                className="flex items-center justify-center transition-colors"
                style={{
                  width: 42,
                  height: 30,
                  borderRadius: 15,
                  background: active ? "#E6F7F1" : "transparent",
                  color: active ? "#087A54" : "#7B8794",
                }}
              >
                <Icon size={21} strokeWidth={1.85} />
              </span>
              <span
                className="mt-0.5 whitespace-nowrap leading-tight"
                style={{
                  fontSize: 10,
                  fontWeight: active ? 700 : 600,
                  color: active ? "#11161C" : "#7B8794",
                }}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
