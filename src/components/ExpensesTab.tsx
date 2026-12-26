import { useEffect, useMemo, useState } from "react";
import { Camera, Image as ImageIcon, Loader2, Pencil, Search, Sparkles, Trash2, X } from "lucide-react";
import type { AppData, Expense, ExpenseCategory, Job, MvaRate } from "../types";
import { FIKEN_CATEGORIES, getCategoryMeta, getDefaultFikenKonto, splitExpenseMva } from "../lib/fiken";
import { formatNok, formatShortDate, parseDecimal, todayIso } from "../lib/format";
import { scanReceiptWithGemini } from "../lib/geminiReceipt";
import {
  compressReceiptImage,
  deleteReceiptPhoto,
  getReceiptPhoto,
  saveReceiptPhoto,
} from "../lib/receiptStore";
import { loadGeminiApiKey } from "../lib/storage";
import { ExpenseCategoryBadge } from "./Icons";

interface ExpensesTabProps {
  data: AppData;
  onSaveExpense: (expense: Expense) => void;
  onDeleteExpense: (expenseId: string) => void;
  onOpenSettings: () => void;
  openAddExpenseSignal: number;
}

export function ExpensesTab({
  data,
  onSaveExpense,
  onDeleteExpense,
  onOpenSettings,
  openAddExpenseSignal,
}: ExpensesTabProps) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [editingExpense, setEditingExpense] = useState<Expense | "new" | null>(null);
  const [viewingReceiptId, setViewingReceiptId] = useState<string | null>(null);
  const [viewingUrl, setViewingUrl] = useState<string | null>(null);

  useEffect(() => {
    if (openAddExpenseSignal > 0) setEditingExpense("new");
  }, [openAddExpenseSignal]);

  useEffect(() => {
    let activeUrl: string | null = null;
    if (!viewingReceiptId) {
      setViewingUrl(null);
      return;
    }
    getReceiptPhoto(viewingReceiptId)
      .then((rec) => {
        if (rec?.blob) {
          activeUrl = URL.createObjectURL(rec.blob);
          setViewingUrl(activeUrl);
        } else {
          setViewingUrl(null);
        }
      })
      .catch(() => setViewingUrl(null));
    return () => {
      if (activeUrl) URL.revokeObjectURL(activeUrl);
    };
  }, [viewingReceiptId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.expenses
      .filter((e) => {
        if (categoryFilter !== "all" && e.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          e.name.toLowerCase().includes(q) ||
          e.vendor.toLowerCase().includes(q) ||
          e.fikenKonto.includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.expenses, search, categoryFilter]);

  const totals = useMemo(() => {
    let exMva = 0;
    let mva = 0;
    let inclMva = 0;
    for (const e of filtered) {
      const s = splitExpenseMva(e.amountInclMva, e.mvaRate);
      exMva += s.exMva;
      mva += s.mva;
      inclMva += s.inclMva;
    }
    return { exMva, mva, inclMva };
  }, [filtered]);

  return (
    <div className="w-full max-w-[480px] mx-auto px-4 pb-28 flex flex-col gap-3">
      {/* Unified Total Expenses Summary */}
      <section className="card-studio p-3.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#5A6572]">
            Total Expenses ({filtered.length})
          </span>
          <button
            type="button"
            onClick={() => setEditingExpense("new")}
            className="text-[12.5px] font-bold text-[#C2410C]"
          >
            + Add Expense
          </button>
        </div>

        <div className="mt-1.5 flex items-baseline justify-between gap-2">
          <span className="font-mono-num text-[24px] font-semibold text-[#11161C]">
            {formatNok(totals.inclMva)}
          </span>
          <span className="text-[12px] font-medium text-[#5A6572]">incl. MVA</span>
        </div>

        <div className="grid grid-cols-2 gap-2 mt-2.5 pt-2.5 border-t border-[rgba(15,23,32,0.06)] text-[12px]">
          <div>
            <span className="text-[#5A6572]">Ex MVA: </span>
            <strong className="font-mono-num text-[#11161C]">{formatNok(totals.exMva)}</strong>
          </div>
          <div className="text-right">
            <span className="text-[#5A6572]">Deductible MVA: </span>
            <strong className="font-mono-num text-[#1554D6]">{formatNok(totals.mva)}</strong>
          </div>
        </div>
      </section>

      {/* Search & Category Filter (stacked, zero horizontal scroll) */}
      <div className="grid grid-cols-1 gap-2">
        <div className="relative">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7B8794] pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search expense, vendor, or Konto..."
            className="w-full h-11 pl-9 pr-3 rounded-[12px] bg-white border border-[rgba(15,23,32,0.08)] text-[#11161C]"
          />
        </div>
        <select
          aria-label="Filter expenses by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-full h-11 px-3 rounded-[12px] bg-white border border-[rgba(15,23,32,0.08)] text-[#11161C] font-medium"
        >
          <option value="all">All categories (NS 4102 / Fiken)</option>
          {FIKEN_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.defaultKonto} · {c.label}
            </option>
          ))}
        </select>
      </div>

      {/* Unified Expenses List */}
      {filtered.length === 0 ? (
        <div className="card-studio p-6 text-center">
          <p className="text-[14px] font-semibold text-[#11161C]">No expenses logged yet</p>
          <p className="text-[12.5px] text-[#5A6572] mt-1">
            Add a receipt or expense — NS 4102 Fiken Konto codes auto-map per category.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map((exp) => {
            const cat = getCategoryMeta(exp.category);
            return (
              <div key={exp.id} className="card-studio p-3 flex items-center gap-3">
                <ExpenseCategoryBadge category={exp.category} size={34} />
                <div className="min-w-0 flex-1">
                  <div className="text-[14.5px] font-semibold text-[#11161C] truncate">
                    {exp.name}
                  </div>
                  <div className="text-[12px] font-medium text-[#5A6572] truncate">
                    {exp.vendor || cat.label} · {formatShortDate(exp.date)} ·{" "}
                    <span className="font-mono-num font-semibold text-[#11161C]">
                      Konto {exp.fikenKonto}
                    </span>
                  </div>
                </div>
                <div className="shrink-0 flex flex-col items-end gap-1">
                  <span className="font-mono-num text-[13.5px] font-semibold text-[#11161C]">
                    {formatNok(exp.amountInclMva)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {exp.receiptPhotoId && (
                      <button
                        type="button"
                        onClick={() => setViewingReceiptId(exp.receiptPhotoId ?? null)}
                        aria-label="View receipt photo"
                        className="h-6 px-2 rounded-full bg-[#EBF2FF] text-[#1554D6] text-[10.5px] font-bold inline-flex items-center gap-1"
                      >
                        <ImageIcon size={11} />
                        Receipt
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditingExpense(exp)}
                      aria-label="Edit expense"
                      className="w-6 h-6 rounded-full bg-[#F7F8FA] flex items-center justify-center text-[#5A6572]"
                    >
                      <Pencil size={12} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Expense Sheet */}
      {editingExpense && (
        <ExpenseFormSheet
          initial={editingExpense === "new" ? null : editingExpense}
          jobs={data.jobs}
          onClose={() => setEditingExpense(null)}
          onOpenSettings={() => {
            setEditingExpense(null);
            onOpenSettings();
          }}
          onSave={(exp) => {
            onSaveExpense(exp);
            setEditingExpense(null);
          }}
          onDelete={
            editingExpense !== "new"
              ? async () => {
                  if (editingExpense.receiptPhotoId) {
                    await deleteReceiptPhoto(editingExpense.receiptPhotoId).catch(() => {});
                  }
                  onDeleteExpense(editingExpense.id);
                  setEditingExpense(null);
                }
              : undefined
          }
        />
      )}

      {/* Full-size Receipt Viewer */}
      {viewingReceiptId && (
        <div
          className="sheet-backdrop"
          onClick={() => setViewingReceiptId(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Receipt photo"
        >
          <div className="sheet-panel safe-bottom" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 h-14 border-b border-[rgba(15,23,32,0.07)]">
              <span className="text-[16px] font-bold text-[#11161C]">Receipt Photo (On-Device)</span>
              <button
                type="button"
                onClick={() => setViewingReceiptId(null)}
                aria-label="Close receipt viewer"
                className="w-9 h-9 rounded-full bg-[#F7F8FA] flex items-center justify-center text-[#5A6572]"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-4 flex flex-col items-center gap-3 overflow-y-auto">
              {viewingUrl ? (
                <img
                  src={viewingUrl}
                  alt="Stored receipt"
                  className="w-full max-h-[65dvh] object-contain rounded-[14px] border border-[rgba(15,23,32,0.08)]"
                />
              ) : (
                <p className="text-[13px] text-[#5A6572] py-8">Receipt photo not found on this device.</p>
              )}
              <p className="text-[11.5px] text-[#7B8794] text-center">
                Stored privately in IndexedDB on this phone only.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ExpenseFormSheet({
  initial,
  jobs,
  onClose,
  onOpenSettings,
  onSave,
  onDelete,
}: {
  initial: Expense | null;
  jobs: Job[];
  onClose: () => void;
  onOpenSettings: () => void;
  onSave: (exp: Expense) => void;
  onDelete?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [vendor, setVendor] = useState(initial?.vendor ?? "");
  const [amountText, setAmountText] = useState(initial ? String(initial.amountInclMva) : "");
  const [mvaRate, setMvaRate] = useState<MvaRate>(initial?.mvaRate ?? 25);
  const [date, setDate] = useState(initial?.date ?? todayIso());
  const [category, setCategory] = useState<ExpenseCategory>(initial?.category ?? "paint_materials");
  const [fikenKonto, setFikenKonto] = useState(
    initial?.fikenKonto ?? getDefaultFikenKonto(initial?.category ?? "paint_materials")
  );
  const [jobId, setJobId] = useState(initial?.jobId ?? "");
  const [receiptPhotoId, setReceiptPhotoId] = useState<string | null>(initial?.receiptPhotoId ?? null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState<string>("");
  const [error, setError] = useState("");

  const geminiKey = loadGeminiApiKey();

  useEffect(() => {
    let url: string | null = null;
    if (!receiptPhotoId) {
      setPreviewUrl(null);
      return;
    }
    getReceiptPhoto(receiptPhotoId)
      .then((rec) => {
        if (rec?.blob) {
          url = URL.createObjectURL(rec.blob);
          setPreviewUrl(url);
        }
      })
      .catch(() => {});
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [receiptPhotoId]);

  const handleCategoryChange = (nextCat: ExpenseCategory) => {
    setCategory(nextCat);
    setFikenKonto(getDefaultFikenKonto(nextCat));
  };

  const handlePhotoPick = async (file: File | null) => {
    if (!file) return;
    setError("");
    setScanMsg("");
    try {
      const compressed = await compressReceiptImage(file);
      const id = `rcpt-${crypto.randomUUID()}`;
      await saveReceiptPhoto({
        id,
        blob: compressed.blob,
        mimeType: "image/jpeg",
        width: compressed.width,
        height: compressed.height,
        createdAt: new Date().toISOString(),
      });
      setReceiptPhotoId(id);

      if (geminiKey) {
        setScanning(true);
        setScanMsg("Scanning receipt with Gemini 3.5 Flash Lite...");
        try {
          const parsed = await scanReceiptWithGemini(compressed.base64, geminiKey);
          if (parsed.name) setName(parsed.name);
          if (parsed.vendor) setVendor(parsed.vendor);
          if (parsed.totalNok !== undefined) setAmountText(String(parsed.totalNok));
          if (parsed.date) setDate(parsed.date);
          if (parsed.mvaRate !== undefined) setMvaRate(parsed.mvaRate);
          if (parsed.category) setCategory(parsed.category);
          if (parsed.fikenKonto) setFikenKonto(parsed.fikenKonto);
          setScanMsg("Receipt scanned — review fields before saving.");
        } catch (err) {
          setScanMsg(err instanceof Error ? err.message : "Could not scan receipt automatically.");
        } finally {
          setScanning(false);
        }
      } else {
        setScanMsg("Photo saved on device.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save receipt photo.");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Enter an expense name.");
      return;
    }
    const parsedAmt = parseDecimal(amountText);
    if (!Number.isFinite(parsedAmt) || parsedAmt <= 0) {
      setError("Enter a valid NOK amount (commas like 1250,50 work).");
      return;
    }
    onSave({
      id: initial?.id ?? `exp-${crypto.randomUUID()}`,
      name: trimmedName,
      vendor: vendor.trim(),
      amountInclMva: Math.round(parsedAmt * 100) / 100,
      mvaRate,
      date: date || todayIso(),
      category,
      fikenKonto: fikenKonto.trim() || getDefaultFikenKonto(category),
      jobId: jobId || null,
      receiptPhotoId,
      createdAt: initial?.createdAt ?? new Date().toISOString(),
    });
  };

  return (
    <div
      className="sheet-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={initial ? "Edit expense" : "New expense"}
    >
      <form className="sheet-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <div className="flex items-center justify-between px-4 h-14 border-b border-[rgba(15,23,32,0.07)] shrink-0">
          <button type="button" onClick={onClose} className="text-[14px] font-semibold text-[#5A6572]">
            Cancel
          </button>
          <span className="text-[17px] font-bold text-[#11161C]">
            {initial ? "Edit Expense" : "New Expense"}
          </span>
          <span className="w-12" />
        </div>

        <div className="p-4 overflow-y-auto overflow-x-hidden flex flex-col gap-3">
          {error && (
            <div className="px-3 py-2 rounded-[10px] bg-[#FFF0E9] text-[#C2410C] text-[13px] font-semibold">
              {error}
            </div>
          )}

          {/* Receipt Photo + Gemini Scan Box */}
          <div className="p-3 rounded-[14px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.08)] flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-bold text-[#11161C] inline-flex items-center gap-1.5">
                <Camera size={15} className="text-[#C2410C]" />
                Receipt photo (stored locally)
              </span>
              {receiptPhotoId && (
                <button
                  type="button"
                  onClick={async () => {
                    await deleteReceiptPhoto(receiptPhotoId).catch(() => {});
                    setReceiptPhotoId(null);
                  }}
                  className="text-[11.5px] font-bold text-[#C2410C]"
                >
                  Remove
                </button>
              )}
            </div>

            <label className="w-full h-11 rounded-[11px] bg-white border border-[rgba(15,23,32,0.12)] flex items-center justify-center gap-2 text-[13.5px] font-semibold text-[#11161C] cursor-pointer">
              {scanning ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
              <span>{receiptPhotoId ? "Replace receipt photo" : "Snap or upload receipt"}</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={(e) => handlePhotoPick(e.target.files?.[0] ?? null)}
              />
            </label>

            {previewUrl && (
              <img
                src={previewUrl}
                alt="Receipt thumbnail"
                className="w-full h-28 object-cover rounded-[10px] border border-[rgba(15,23,32,0.08)]"
              />
            )}

            {scanMsg && (
              <div className="text-[12px] font-semibold text-[#087A54]">{scanMsg}</div>
            )}

            {!geminiKey && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="w-full py-2 px-3 rounded-[10px] bg-[#EBF2FF] text-[#1554D6] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Sparkles size={13} />
                <span>Add Gemini key in Settings to auto-fill</span>
              </button>
            )}
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[#11161C] mb-1">
              Expense name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Jotun Lady Wonderwall 10L"
              className="w-full h-12 px-3 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.1)] text-[#11161C]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[13px] font-semibold text-[#11161C] mb-1">Vendor</label>
              <input
                type="text"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="Fargerike / Circle K"
                className="w-full h-12 px-3 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.1)] text-[#11161C]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#11161C] mb-1">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-12 px-2.5 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.1)] text-[#11161C]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[#11161C] mb-1">
              Total incl. MVA (NOK)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              placeholder="e.g. 1250,50"
              className="w-full h-12 px-3 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.1)] font-mono-num text-[#11161C]"
            />
          </div>

          {/* 4-column MVA Rate Grid */}
          <div>
            <label className="block text-[13px] font-semibold text-[#11161C] mb-1.5">MVA rate</label>
            <div className="grid grid-cols-4 gap-2">
              {([25, 15, 12, 0] as MvaRate[]).map((rate) => {
                const on = mvaRate === rate;
                return (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setMvaRate(rate)}
                    className="h-11 rounded-[11px] font-mono-num text-[13.5px] font-semibold"
                    style={{
                      background: on ? "#EBF2FF" : "#F7F8FA",
                      color: on ? "#1554D6" : "#5A6572",
                      border: on ? "1.5px solid #1E6BFF" : "1.5px solid transparent",
                    }}
                  >
                    {rate}%
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2-column Wrapping Category Grid (never side-scrolls) */}
          <div>
            <label className="block text-[13px] font-semibold text-[#11161C] mb-1.5">
              Category (auto-maps Fiken Konto)
            </label>
            <div className="grid grid-cols-2 gap-2">
              {FIKEN_CATEGORIES.map((c) => {
                const on = category === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleCategoryChange(c.id)}
                    className="min-h-[44px] px-2.5 py-1.5 rounded-[12px] text-left flex items-center justify-between gap-1"
                    style={{
                      background: on ? c.tintBg : "#F7F8FA",
                      color: on ? c.tintText : "#5A6572",
                      border: on ? `1.5px solid ${c.swatch}` : "1.5px solid transparent",
                    }}
                  >
                    <span className="text-[12px] font-bold truncate">{c.shortLabel}</span>
                    <span className="font-mono-num text-[11px] font-semibold opacity-80 shrink-0">
                      {c.defaultKonto}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editable Fiken Konto + Optional Linked Job */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[13px] font-semibold text-[#11161C] mb-1">
                Fiken Konto
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={fikenKonto}
                onChange={(e) => setFikenKonto(e.target.value)}
                placeholder="4000"
                className="w-full h-12 px-3 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.1)] font-mono-num text-[#11161C]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-[#11161C] mb-1">
                Linked job
              </label>
              <select
                value={jobId}
                onChange={(e) => setJobId(e.target.value)}
                className="w-full h-12 px-2.5 rounded-[12px] bg-[#F7F8FA] border border-[rgba(15,23,32,0.1)] text-[#11161C]"
              >
                <option value="">None</option>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="w-full h-11 rounded-[12px] bg-[#FFF0E9] text-[#C2410C] text-[13.5px] font-bold inline-flex items-center justify-center gap-1.5"
            >
              <Trash2 size={15} />
              Delete Expense
            </button>
          )}
        </div>

        <div className="p-4 border-t border-[rgba(15,23,32,0.07)] safe-bottom shrink-0">
          <button
            type="submit"
            className="w-full h-[52px] rounded-[14px] bg-[#11161C] text-white text-[16px] font-bold"
          >
            {initial ? "Save Changes" : "Save Expense"}
          </button>
        </div>
      </form>
    </div>
  );
}
