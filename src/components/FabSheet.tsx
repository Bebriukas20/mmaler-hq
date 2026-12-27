import { Camera, Clock, PaintRoller, Plus, X } from "lucide-react";

interface FabSheetProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onAddJob: () => void;
  onSnapReceipt: () => void;
  onLogHours: () => void;
}

export function FabSheet({ open, onOpen, onClose, onAddJob, onSnapReceipt, onLogHours }: FabSheetProps) {
  return (
    <>
      <button
        type="button"
        onClick={onOpen}
        aria-label="Quick add"
        className="lg:hidden fixed z-40 flex items-center justify-center text-white active:scale-95 transition-transform"
        style={{
          width: 52,
          height: 52,
          borderRadius: 26,
          background: "#11161C",
          right: "max(16px, calc((100vw - 480px) / 2 + 16px))",
          bottom: 92,
          boxShadow: "0 8px 18px rgba(17, 22, 28, 0.22)",
        }}
      >
        <Plus size={22} strokeWidth={2.3} />
      </button>

      {open && (
        <div className="sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Quick actions">
          <div className="sheet-panel safe-bottom" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 h-14 border-b border-[rgba(15,23,32,0.07)]">
              <span className="text-[16px] font-bold text-[#11161C]">Quick Add</span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close quick add"
                className="w-9 h-9 rounded-full bg-[#F7F8FA] flex items-center justify-center text-[#5A6572]"
              >
                <X size={18} strokeWidth={2} />
              </button>
            </div>

            <div className="p-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onAddJob();
                }}
                className="w-full min-h-[58px] px-3.5 rounded-[14px] bg-[#F7F8FA] active:bg-[#EEF1F5] flex items-center gap-3.5 text-left"
              >
                <span
                  className="shrink-0 w-9 h-9 rounded-[11px] flex items-center justify-center"
                  style={{ background: "#EBF2FF", color: "#1554D6" }}
                >
                  <PaintRoller size={18} strokeWidth={1.9} />
                </span>
                <div className="min-w-0">
                  <div className="text-[15px] font-semibold text-[#11161C]">Add Job</div>
                  <div className="text-[12.5px] font-medium text-[#5A6572]">On-site painting or workshop refinishing</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSnapReceipt();
                }}
                className="w-full min-h-[58px] px-3.5 rounded-[14px] bg-[#F7F8FA] active:bg-[#EEF1F5] flex items-center gap-3.5 text-left"
              >
                <span
                  className="shrink-0 w-9 h-9 rounded-[11px] flex items-center justify-center"
                  style={{ background: "#FFF0E9", color: "#C2410C" }}
                >
                  <Camera size={18} strokeWidth={1.9} />
                </span>
                <div className="min-w-0">
                  <div className="text-[15px] font-semibold text-[#11161C]">Snap Receipt / Expense</div>
                  <div className="text-[12.5px] font-medium text-[#5A6572]">Store photo locally &amp; auto-fill with Gemini</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogHours();
                }}
                className="w-full min-h-[58px] px-3.5 rounded-[14px] bg-[#F7F8FA] active:bg-[#EEF1F5] flex items-center gap-3.5 text-left"
              >
                <span
                  className="shrink-0 w-9 h-9 rounded-[11px] flex items-center justify-center"
                  style={{ background: "#E6F7F1", color: "#087A54" }}
                >
                  <Clock size={18} strokeWidth={1.9} />
                </span>
                <div className="min-w-0">
                  <div className="text-[15px] font-semibold text-[#11161C]">Log Hours</div>
                  <div className="text-[12.5px] font-medium text-[#5A6572]">Start shift timer or add worked hours</div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
