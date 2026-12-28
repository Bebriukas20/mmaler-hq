import { useState } from "react";
import { Download, Eye, EyeOff, KeyRound, Trash2, Upload, X } from "lucide-react";
import type { Builder } from "../lib/builders";
import type { AppData, AppSettings } from "../types";
import { parseDecimal, todayIso } from "../lib/format";
import {
  loadGeminiApiKey,
  parseBackupBuilders,
  parseBackupJson,
  saveGeminiApiKey,
  serializeBackup,
} from "../lib/storage";

interface SettingsSheetProps {
  data: AppData;
  onClose: () => void;
  onUpdateSettings: (settings: AppSettings) => void;
  onClearSampleData: () => void;
  onRestoreBackup: (restored: AppData, builders?: Builder[] | null) => void;
}

export function SettingsSheet({
  data,
  onClose,
  onUpdateSettings,
  onClearSampleData,
  onRestoreBackup,
}: SettingsSheetProps) {
  const [geminiKey, setGeminiKey] = useState(() => loadGeminiApiKey());
  const [showKey, setShowKey] = useState(false);
  const [taxRateText, setTaxRateText] = useState(String(data.settings.incomeTaxRate));
  const [benchmarkText, setBenchmarkText] = useState(String(data.settings.hourlyBenchmarkExMva));
  const [mvaRegistered, setMvaRegistered] = useState(data.settings.mvaRegistered);
  const [confirmClear, setConfirmClear] = useState(false);
  const [notice, setNotice] = useState("");

  const handleSaveKey = () => {
    saveGeminiApiKey(geminiKey);
    setNotice(geminiKey.trim() ? "Gemini API key saved on this phone." : "Gemini API key cleared.");
  };

  const handleSaveNumbers = () => {
    const tax = parseDecimal(taxRateText);
    const bench = parseDecimal(benchmarkText);
    onUpdateSettings({
      incomeTaxRate: Number.isFinite(tax) ? Math.min(60, Math.max(0, tax)) : 30,
      hourlyBenchmarkExMva: Number.isFinite(bench) && bench > 0 ? bench : 600,
      mvaRegistered,
    });
    setNotice("Settings saved.");
  };

  const handleExportJson = () => {
    const blob = new Blob([serializeBackup(data)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mmaler-hq-backup-${todayIso()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setNotice("JSON backup exported.");
  };

  const handleImportJson = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      if (!parsed) {
        setNotice("Invalid JSON backup file.");
        return;
      }
      onRestoreBackup(parsed, parseBackupBuilders(text));
      setNotice("Backup restored.");
    } catch {
      setNotice("Could not read backup file.");
    }
  };

  return (
    <div className="sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Settings">
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 h-14 border-b border-[rgba(15,23,32,0.07)] shrink-0">
          <span className="text-[17px] font-bold text-[#11161C]">Settings</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-9 h-9 rounded-full bg-[#F7F8FA] flex items-center justify-center text-[#5A6572]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 overflow-y-auto overflow-x-hidden flex flex-col gap-4">
          {notice && (
            <div className="px-3 py-2 rounded-[10px] bg-[#E6F7F1] text-[#087A54] text-[13px] font-semibold">
              {notice}
            </div>
          )}

          {/* Gemini 3.5 Flash Lite Receipt Scanner Key */}
          <section className="p-3.5 rounded-[14px] bg-[#F7F8FA] flex flex-col gap-2">
            <div className="flex items-center gap-2 text-[13.5px] font-bold text-[#11161C]">
              <KeyRound size={15} className="text-[#1554D6]" />
              Gemini API Key (Receipt Scanner)
            </div>
            <div className="relative">
              <input
                type={showKey ? "text" : "password"}
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder="AIza..."
                autoComplete="off"
                className="w-full h-11 pl-3 pr-10 rounded-[11px] bg-white border border-[rgba(15,23,32,0.1)] font-mono-num text-[#11161C]"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                aria-label={showKey ? "Hide API key" : "Show API key"}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#5A6572]"
              >
                {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <p className="text-[11.5px] text-[#5A6572]">
              Stored only on this phone. Sent only to Google Gemini when scanning receipts.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleSaveKey}
                className="h-10 rounded-[10px] bg-[#11161C] text-white text-[13px] font-bold"
              >
                Save Key
              </button>
              <button
                type="button"
                onClick={() => {
                  setGeminiKey("");
                  saveGeminiApiKey("");
                  setNotice("Gemini API key cleared.");
                }}
                className="h-10 rounded-[10px] bg-white border border-[rgba(15,23,32,0.1)] text-[#5A6572] text-[13px] font-bold"
              >
                Clear Key
              </button>
            </div>
          </section>

          {/* Tax & Benchmark Settings */}
          <section className="p-3.5 rounded-[14px] bg-[#F7F8FA] flex flex-col gap-3">
            <div className="text-[13.5px] font-bold text-[#11161C]">Tax &amp; Rate Targets</div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[12px] font-semibold text-[#5A6572] mb-1">
                  Income tax set-aside (%)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={taxRateText}
                  onChange={(e) => setTaxRateText(e.target.value)}
                  className="w-full h-11 px-3 rounded-[11px] bg-white border border-[rgba(15,23,32,0.1)] font-mono-num text-[#11161C]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#5A6572] mb-1">
                  Target kr/h ex MVA
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={benchmarkText}
                  onChange={(e) => setBenchmarkText(e.target.value)}
                  className="w-full h-11 px-3 rounded-[11px] bg-white border border-[rgba(15,23,32,0.1)] font-mono-num text-[#11161C]"
                />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#11161C]">
              <input
                type="checkbox"
                checked={mvaRegistered}
                onChange={(e) => setMvaRegistered(e.target.checked)}
                className="w-4 h-4 accent-[#1E6BFF]"
              />
              MVA registered (25% VAT)
            </label>
            <button
              type="button"
              onClick={handleSaveNumbers}
              className="h-10 rounded-[10px] bg-[#11161C] text-white text-[13px] font-bold"
            >
              Save Targets
            </button>
          </section>

          {/* JSON Backup & Restore */}
          <section className="p-3.5 rounded-[14px] bg-[#F7F8FA] flex flex-col gap-2">
            <div className="text-[13.5px] font-bold text-[#11161C]">Phone-Only Data Backup</div>
            <p className="text-[11.5px] text-[#5A6572]">
              All jobs, hours and expenses stay locally on this phone — zero login wall, works offline.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="h-10 rounded-[10px] bg-white border border-[rgba(15,23,32,0.1)] text-[#11161C] text-[13px] font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Download size={14} />
                Export JSON
              </button>
              <label className="h-10 rounded-[10px] bg-white border border-[rgba(15,23,32,0.1)] text-[#11161C] text-[13px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                <Upload size={14} />
                Restore JSON
                <input
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={(e) => handleImportJson(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>
          </section>

          {/* Clear Sample Data */}
          <section className="p-3.5 rounded-[14px] bg-[#FFF0E9] flex flex-col gap-2">
            <div className="text-[13.5px] font-bold text-[#C2410C]">Start Fresh</div>
            <p className="text-[12px] text-[#C2410C]">
              Wipe all demo sample jobs, hours and expenses so you can track real M.Maler numbers.
            </p>
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="h-11 rounded-[11px] bg-[#F06429] text-white text-[13.5px] font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Trash2 size={15} />
                Clear Sample Data
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearSampleData();
                    setConfirmClear(false);
                    setNotice("All sample data cleared.");
                  }}
                  className="h-11 rounded-[11px] bg-[#11161C] text-white text-[13px] font-bold"
                >
                  Confirm Wipe
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="h-11 rounded-[11px] bg-white text-[#11161C] text-[13px] font-bold"
                >
                  Cancel
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
