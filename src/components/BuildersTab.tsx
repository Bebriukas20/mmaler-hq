import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Check, Copy, Mail, Plus } from "lucide-react";
import {
  BUILDER_STATUSES,
  formatBuilderDate,
  newBuilderId,
  nextBuilderStatus,
  type Builder,
  type BuilderStatus,
} from "../lib/builders";
import { todayIso } from "../lib/format";

interface BuildersTabProps {
  builders: Builder[];
  onChange: (builders: Builder[]) => void;
}

type FilterId = "All" | BuilderStatus;

const STATUS_STYLE: Record<BuilderStatus, { bg: string; fg: string; border: string }> = {
  Sent: { bg: "#F1F3F6", fg: "#4A5563", border: "rgba(15,23,32,0.08)" },
  Replied: { bg: "#EBF2FF", fg: "#1554D6", border: "rgba(30,107,255,0.18)" },
  Quoted: { bg: "#FEF7E0", fg: "#8A6200", border: "rgba(230,161,0,0.28)" },
  Won: { bg: "#E6F7F1", fg: "#087A54", border: "rgba(13,159,110,0.22)" },
  Pass: { bg: "#FFFFFF", fg: "#8A94A0", border: "rgba(15,23,32,0.12)" },
};

function StatusPill({ status, onCycle, company }: { status: BuilderStatus; onCycle: () => void; company: string }) {
  const s = STATUS_STYLE[status];
  return (
    <button
      type="button"
      data-builder-status={status}
      onClick={onCycle}
      aria-label={`Status for ${company}: ${status}. Tap to change.`}
      className="h-8 min-w-[78px] px-3 rounded-full text-[12.5px] font-bold shrink-0 transition-colors"
      style={{ background: s.bg, color: s.fg, border: `1px solid ${s.border}` }}
    >
      {status}
    </button>
  );
}

function BuilderCard({
  b,
  onCycle,
  onNote,
}: {
  b: Builder;
  onCycle: () => void;
  onNote: (note: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  const copyEmail = async () => {
    if (!b.email) return;
    try {
      await navigator.clipboard.writeText(b.email);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = b.email;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
      } catch {
        /* ignore */
      }
      ta.remove();
    }
    setCopied(true);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <article data-builder-card={b.id} className="card-studio p-3.5 flex flex-col gap-2.5 min-w-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[15.5px] font-bold text-[#11161C] leading-snug break-words">{b.company}</h3>
          <div className="text-[12.5px] font-medium text-[#5A6572] mt-0.5">{b.town || "—"}</div>
        </div>
        <StatusPill status={b.status} onCycle={onCycle} company={b.company} />
      </div>

      {b.email ? (
        <div className="flex items-center gap-2 min-w-0">
          <a
            href={`mailto:${b.email}`}
            className="inline-flex items-center gap-1.5 min-w-0 text-[13.5px] font-semibold text-[#1554D6] truncate"
          >
            <Mail size={14} strokeWidth={2} className="shrink-0" />
            <span className="truncate">{b.email}</span>
          </a>
          <button
            type="button"
            onClick={copyEmail}
            aria-label={`Copy ${b.email}`}
            data-copy-email
            className="ml-auto shrink-0 h-8 px-2.5 rounded-[9px] border border-[rgba(15,23,32,0.08)] bg-[#F7F8FA] inline-flex items-center gap-1 text-[12px] font-semibold"
            style={{ color: copied ? "#087A54" : "#5A6572" }}
          >
            {copied ? <Check size={13} strokeWidth={2.3} /> : <Copy size={13} strokeWidth={2} />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      ) : (
        <div className="text-[13px] text-[#7B8794]">No email</div>
      )}

      <div className="flex items-center gap-2 min-w-0">
        <span className="shrink-0 text-[12px] font-semibold text-[#7B8794] whitespace-nowrap">
          {b.sentDate ? `Sent ${formatBuilderDate(b.sentDate)}` : "Not sent"}
        </span>
        <input
          type="text"
          data-builder-note
          value={b.note}
          onChange={(e) => onNote(e.target.value)}
          placeholder="Add note..."
          aria-label={`Note for ${b.company}`}
          className="flex-1 min-w-0 h-9 px-2.5 rounded-[10px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.08)] text-[#11161C] placeholder:text-[#9AA4AF]"
        />
      </div>
    </article>
  );
}

function AddCompanySheet({ onClose, onAdd }: { onClose: () => void; onAdd: (b: Builder) => void }) {
  const [company, setCompany] = useState("");
  const [town, setTown] = useState("");
  const [email, setEmail] = useState("");
  const [sentDate, setSentDate] = useState(todayIso());
  const [status, setStatus] = useState<BuilderStatus>("Sent");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!company.trim()) {
      setError("Enter the company name.");
      return;
    }
    onAdd({
      id: newBuilderId(),
      company: company.trim(),
      town: town.trim(),
      email: email.trim(),
      sentDate,
      status,
      note: note.trim(),
      createdAt: new Date().toISOString(),
    });
  };

  const field = "w-full h-12 px-3 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.1)] text-[#11161C]";

  return (
    <div className="sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Add company">
      <form data-add-company-sheet className="sheet-panel" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="flex items-center justify-between px-4 h-14 border-b border-[rgba(15,23,32,0.07)] shrink-0">
          <button type="button" onClick={onClose} className="text-[14px] font-semibold text-[#5A6572]">
            Cancel
          </button>
          <span className="text-[17px] font-bold text-[#11161C]">Add company</span>
          <span className="w-12" />
        </div>

        <div className="p-4 overflow-y-auto overflow-x-hidden flex flex-col gap-3">
          {error && (
            <div className="px-3 py-2 rounded-[10px] bg-[#FFF0E9] text-[#C2410C] text-[13px] font-semibold">{error}</div>
          )}
          <div>
            <label className="block text-[13px] font-semibold text-[#11161C] mb-1">Company name</label>
            <input type="text" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g. Fjord Bygg AS" className={field} autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <label className="block text-[13px] font-semibold text-[#11161C] mb-1">Town</label>
              <input type="text" value={town} onChange={(e) => setTown(e.target.value)} placeholder="Sogndal" className={field} />
            </div>
            <div className="min-w-0">
              <label className="block text-[13px] font-semibold text-[#11161C] mb-1">Date sent</label>
              <input type="date" value={sentDate} onChange={(e) => setSentDate(e.target.value)} className={field + " px-2.5"} />
            </div>
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-[#11161C] mb-1">Email</label>
            <input type="email" inputMode="email" autoCapitalize="off" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="post@company.no" className={field} />
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-[#11161C] mb-1">Status</label>
            <div className="grid grid-cols-5 gap-1 bg-[#F1F3F6] rounded-[12px] p-1">
              {BUILDER_STATUSES.map((s) => {
                const on = status === s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatus(s)}
                    className="h-9 rounded-[9px] text-[12.5px] font-semibold transition-colors"
                    style={{ background: on ? "#FFFFFF" : "transparent", color: on ? "#11161C" : "#5A6572", boxShadow: on ? "0 1px 2px rgba(15,23,32,0.08)" : "none" }}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className="block text-[13px] font-semibold text-[#11161C] mb-1">Note (optional)</label>
            <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add note..." className={field} />
          </div>
        </div>

        <div className="p-4 border-t border-[rgba(15,23,32,0.07)] safe-bottom shrink-0">
          <button type="submit" className="w-full h-[52px] rounded-[14px] bg-[#11161C] text-white text-[16px] font-bold">
            Save company
          </button>
        </div>
      </form>
    </div>
  );
}

export function BuildersTab({ builders, onChange }: BuildersTabProps) {
  const [filter, setFilter] = useState<FilterId>("All");
  const [addOpen, setAddOpen] = useState(false);

  const counts = useMemo(() => {
    const c: Record<FilterId, number> = { All: builders.length, Sent: 0, Replied: 0, Quoted: 0, Won: 0, Pass: 0 };
    for (const b of builders) c[b.status] += 1;
    return c;
  }, [builders]);

  const filters: FilterId[] = ["All", "Sent", "Replied", "Quoted", "Won", ...(counts.Pass > 0 || filter === "Pass" ? (["Pass"] as FilterId[]) : [])];
  const visible = filter === "All" ? builders : builders.filter((b) => b.status === filter);

  const cycle = (id: string) =>
    onChange(builders.map((b) => (b.id === id ? { ...b, status: nextBuilderStatus(b.status) } : b)));
  const setNote = (id: string, note: string) => onChange(builders.map((b) => (b.id === id ? { ...b, note } : b)));

  return (
    <div data-builders-tab className="desk-page w-full max-w-[480px] mx-auto px-4 pb-28 flex flex-col gap-3">
      {/* Mobile header row */}
      <div className="lg:hidden flex items-center justify-between gap-3 pt-1">
        <div className="min-w-0">
          <h2 className="text-[22px] font-bold tracking-[-0.02em] text-[#11161C] leading-tight">Builders</h2>
          <div className="text-[12.5px] font-medium text-[#5A6572]">B2B outreach · Sogn</div>
        </div>
        <button
          type="button"
          data-add-company
          onClick={() => setAddOpen(true)}
          className="h-10 px-3.5 rounded-[11px] bg-[#11161C] text-white text-[13.5px] font-bold inline-flex items-center gap-1.5 shrink-0"
        >
          <Plus size={16} strokeWidth={2.3} />
          Add company
        </button>
      </div>

      {/* Summary strip */}
      <section className="card-studio px-3.5 py-3 flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="font-mono-num text-[22px] font-bold text-[#11161C] leading-none">{builders.length}</span>
          <span className="text-[13px] font-semibold text-[#5A6572] truncate">companies in outreach</span>
        </div>
        <div className="hidden lg:flex items-center gap-4 text-[12.5px] font-semibold text-[#5A6572]">
          <span><b className="text-[#1554D6]">{counts.Replied}</b> replied</span>
          <span><b className="text-[#8A6200]">{counts.Quoted}</b> quoted</span>
          <span><b className="text-[#087A54]">{counts.Won}</b> won</span>
        </div>
        <button
          type="button"
          data-add-company
          onClick={() => setAddOpen(true)}
          className="hidden lg:inline-flex h-10 px-4 rounded-[11px] bg-[#11161C] text-white text-[13.5px] font-bold items-center gap-1.5 shrink-0"
        >
          <Plus size={16} strokeWidth={2.3} />
          Add company
        </button>
      </section>

      {/* Filter bar */}
      <div
        data-builder-filters
        role="tablist"
        aria-label="Filter builders by status"
        className="flex gap-1 bg-white border border-[rgba(15,23,32,0.08)] rounded-[12px] p-1"
      >
        {filters.map((f) => {
          const on = filter === f;
          return (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={on}
              data-builder-filter={f}
              onClick={() => setFilter(f)}
              className="flex-1 min-w-0 h-9 px-2 rounded-[9px] text-[12.5px] font-semibold whitespace-nowrap transition-colors inline-flex items-center justify-center gap-1"
              style={{ background: on ? "#11161C" : "transparent", color: on ? "#FFFFFF" : "#5A6572" }}
            >
              {f}
              <span className="font-mono-num text-[11.5px]" style={{ opacity: on ? 0.75 : 0.7 }}>{counts[f]}</span>
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <div className="card-studio px-4 py-8 text-center text-[13.5px] font-medium text-[#5A6572]">
          No companies marked {filter} yet.
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-3">
          {visible.map((b) => (
            <BuilderCard key={b.id} b={b} onCycle={() => cycle(b.id)} onNote={(n) => setNote(b.id, n)} />
          ))}
        </div>
      )}

      {addOpen && (
        <AddCompanySheet
          onClose={() => setAddOpen(false)}
          onAdd={(b) => {
            onChange([b, ...builders]);
            setAddOpen(false);
            setFilter("All");
          }}
        />
      )}
    </div>
  );
}
