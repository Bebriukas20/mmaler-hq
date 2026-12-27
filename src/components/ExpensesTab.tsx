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
  isDesktop?: boolean;
}

export function ExpensesTab({
  data,
  onSaveExpense,
  onDeleteExpense,
  onOpenSettings,
  openAddExpenseSignal,
  isDesktop,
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
    <div className="desk-page w-full max-w-[480px] mx-auto px-4 pb-28 flex flex-col gap-3">
      {/* Unified Total Expenses Summary */}
      <section className="lg:hidden card-studio p-3.5">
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

      {isDesktop && (<>
      {/* Desktop summary strip */}
      <section className="hidden lg:grid grid-cols-4 card-studio overflow-hidden">
        {[
          { label: "Total ex MVA", value: formatNok(totals.exMva), color: "#11161C" },
          { label: "Input MVA", value: formatNok(totals.mva), color: "#1554D6" },
          { label: "Total incl. MVA", value: formatNok(totals.inclMva), color: "#C2410C" },
          { label: "Expenses", value: String(filtered.length), color: "#11161C" },
        ].map((k, i) => (
          <div key={k.label} className={`px-5 py-4 ${i > 0 ? "border-l border-[rgba(15,23,32,0.07)]" : ""}`}>
            <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#5A6572]">{k.label}</div>
            <div className="stat-num font-mono-num text-[22px] font-semibold mt-1" style={{ color: k.color }}>{k.value}</div>
          </div>
        ))}
      </section>

      </>)}

      {/* Search & Category Filter (stacked, zero horizontal scroll) */}
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-[minmax(0,1fr)_320px]">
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

      {isDesktop && (<>
      {/* Desktop ledger */}
      {filtered.length > 0 && (
        <div className="hidden lg:block card-studio overflow-hidden">
          <table className="desk-ledger w-full border-collapse">
            <thead>
              <tr>
                <th>Date</th>
                <th>Expense &amp; Vendor</th>
                <th>Category</th>
                <th>Fiken Konto</th>
                <th className="!text-right">MVA</th>
                <th className="!text-right">Total (NOK)</th>
                <th>Receipt</th>
                <th className="!text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((exp) => {
                const cat = getCategoryMeta(exp.category);
                const split = splitExpenseMva(exp.amountInclMva, exp.mvaRate);
                return (
                  <tr key={exp.id}>
                    <td className="whitespace-nowrap font-mono-num text-[#5A6572]">{formatShortDate(exp.date)}</td>
                    <td className="max-w-[280px]">
                      <div className="font-semibold text-[#11161C] truncate">{exp.name}</div>
                      <div className="text-[12px] text-[#5A6572] truncate">{exp.vendor || "—"}</div>
                    </td>
                    <td>
                      <div className="flex items-center gap-2 min-w-0">
                        <ExpenseCategoryBadge category={exp.category} size={28} />
                        <span className="text-[13px] font-medium text-[#11161C] whitespace-nowrap">{cat.label}</span>
                      </div>
                    </td>
                    <td>
                      <KontoCell
                        value={exp.fikenKonto}
                        label={`Fiken Konto for ${exp.name}`}
                        onCommit={(code) => onSaveExpense({ ...exp, fikenKonto: code })}
                      />
                    </td>
                    <td className="text-right whitespace-nowrap">
                      <span className="font-mono-num font-semibold text-[#1554D6]">{formatNok(split.mva)}</span>
                      <span className="text-[11.5px] text-[#7B8794] ml-1">{exp.mvaRate}%</span>
                    </td>
                    <td className="text-right whitespace-nowrap font-mono-num font-semibold text-[#11161C]">
                      {formatNok(exp.amountInclMva)}
                    </td>
                    <td>
                      {exp.receiptPhotoId ? (
                        <button
                          type="button"
                          onClick={() => setViewingReceiptId(exp.receiptPhotoId ?? null)}
                          aria-label={`View receipt for ${exp.name}`}
                          className="inline-flex items-center gap-2 rounded-[9px] hover:bg-[#F7F8FA] p-0.5 pr-2"
                        >
                          <ReceiptThumb photoId={exp.receiptPhotoId} />
                          <span className="text-[12px] font-semibold text-[#1554D6]">View</span>
                        </button>
                      ) : (
                        <span className="text-[12px] text-[#7B8794]">—</span>
                      )}
                    </td>
                    <td className="text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setEditingExpense(exp)}
                        aria-label={`Edit ${exp.name}`}
                        className="w-8 h-8 rounded-full bg-[#F7F8FA] inline-flex items-center justify-center text-[#5A6572] hover:bg-[#EEF1F5]"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm(`Delete "${exp.name}"?`)) return;
                          if (exp.receiptPhotoId) await deleteReceiptPhoto(exp.receiptPhotoId).catch(() => {});
                          onDeleteExpense(exp.id);
                        }}
                        aria-label={`Delete ${exp.name}`}
                        className="ml-1.5 w-8 h-8 rounded-full bg-[#FFF0E9] inline-flex items-center justify-center text-[#C2410C]"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      </>)}

      {/* Unified Expenses List */}
      {filtered.length === 0 ? (
        <div className="card-studio p-6 text-center">
          <p className="text-[14px] font-semibold text-[#11161C]">No expenses logged yet</p>
          <p className="text-[12.5px] text-[#5A6572] mt-1">
            Add a receipt or expense — NS 4102 Fiken Konto codes auto-map per category.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2 lg:hidden">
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

function KontoCell({ value, label, onCommit }: { value: string; label: string; onCommit: (code: string) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    const next = draft.trim();
    if (!next) {
      setDraft(value);
      return;
    }
    if (next !== value) onCommit(next);
  };
  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={label}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "Escape") setDraft(value);
      }}
      className="desk-konto"
    />
  );
}

function ReceiptThumb({ photoId }: { photoId: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let obj: string | null = null;
    let alive = true;
    getReceiptPhoto(photoId)
      .then((rec) => {
        if (!alive || !rec?.blob) return;
        obj = URL.createObjectURL(rec.blob);
        setUrl(obj);
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (obj) URL.revokeObjectURL(obj);
    };
  }, [photoId]);
  return (
    <span className="w-9 h-9 rounded-[8px] overflow-hidden bg-[#F7F8FA] border border-[rgba(15,23,32,0.08)] inline-flex items-center justify-center text-[#7B8794]">
      {url ? <img src={url} alt="" className="w-full h-full object-cover" /> : <ImageIcon size={14} />}
    </span>
  );
}
