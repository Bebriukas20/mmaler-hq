import { useEffect, useState } from "react";
import type { AppData, AppSettings, Expense, HourLog, Job, OverviewPeriod, TabId } from "./types";
import { computeElapsedMinutes, getNextStatus } from "./lib/jobs";
import { clearSampleData, loadAppData, saveAppData } from "./lib/storage";
import { todayIso } from "./lib/format";
import { BottomNav } from "./components/BottomNav";
import { CalendarTab } from "./components/CalendarTab";
import { ExpensesTab } from "./components/ExpensesTab";
import { FabSheet } from "./components/FabSheet";
import { Header } from "./components/Header";
import { JobsTab } from "./components/JobsTab";
import { OverviewTab } from "./components/OverviewTab";
import { SettingsSheet } from "./components/SettingsSheet";
import { Sidebar } from "./components/Sidebar";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { formatMonthYear } from "./lib/format";
import { TaxTab } from "./components/TaxTab";
import { BuildersTab } from "./components/BuildersTab";
import { loadBuilders, mergeSeedBuilders, saveBuilders, type Builder } from "./lib/builders";

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches
  );
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => setIsDesktop(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return isDesktop;
}

export function App() {
  const isDesktop = useIsDesktop();
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [builders, setBuilders] = useState<Builder[]>(() => loadBuilders());
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [fabOpen, setFabOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);

  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1); // 1-based
  const [overviewPeriod, setOverviewPeriod] = useState<OverviewPeriod>("month");

  const [addJobSignal, setAddJobSignal] = useState(0);
  const [logHoursSignal, setLogHoursSignal] = useState(0);
  const [addExpenseSignal, setAddExpenseSignal] = useState(0);
  const [addJobDate, setAddJobDate] = useState<string | null>(null);
  const [taxControlsSlot, setTaxControlsSlot] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    saveAppData(data);
  }, [data]);

  useEffect(() => {
    saveBuilders(builders);
  }, [builders]);

  const stepMonth = (delta: number) => {
    const dt = new Date(selectedYear, selectedMonth - 1 + delta, 1);
    setSelectedYear(dt.getFullYear());
    setSelectedMonth(dt.getMonth() + 1);
  };

  const handleSaveJob = (job: Job) => {
    setData((prev) => {
      const exists = prev.jobs.some((j) => j.id === job.id);
      const jobs = exists ? prev.jobs.map((j) => (j.id === job.id ? job : j)) : [job, ...prev.jobs];
      return { ...prev, jobs };
    });
  };

  const handleDeleteJob = (jobId: string) => {
    setData((prev) => ({
      ...prev,
      jobs: prev.jobs.filter((j) => j.id !== jobId),
      hourLogs: prev.hourLogs.filter((h) => h.jobId !== jobId),
      activeTimer: prev.activeTimer?.jobId === jobId ? null : prev.activeTimer,
    }));
  };

  const handleAdvanceStatus = (jobId: string) => {
    setData((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) => {
        if (j.id !== jobId) return j;
        const next = getNextStatus(j);
        return next ? { ...j, status: next } : j;
      }),
    }));
  };

  const handleStartTimer = (jobId: string | null) => {
    setData((prev) => ({
      ...prev,
      activeTimer: {
        jobId,
        startedAt: Date.now(),
      },
    }));
  };

  const handleStopTimer = () => {
    setData((prev) => {
      if (!prev.activeTimer) return prev;
      const minutes = computeElapsedMinutes(prev.activeTimer, Date.now());
      const log: HourLog = {
        id: `hr-${crypto.randomUUID()}`,
        jobId: prev.activeTimer.jobId,
        date: todayIso(),
        minutes,
        note: "Shift timer",
        createdAt: new Date().toISOString(),
      };
      return {
        ...prev,
        activeTimer: null,
        hourLogs: [log, ...prev.hourLogs],
      };
    });
  };

  const handleAddHourLog = (log: HourLog) => {
    setData((prev) => ({
      ...prev,
      hourLogs: [log, ...prev.hourLogs],
    }));
  };

  const handleDeleteHourLog = (logId: string) => {
    setData((prev) => ({
      ...prev,
      hourLogs: prev.hourLogs.filter((h) => h.id !== logId),
    }));
  };

  const handleSaveExpense = (exp: Expense) => {
    setData((prev) => {
      const exists = prev.expenses.some((e) => e.id === exp.id);
      const expenses = exists
        ? prev.expenses.map((e) => (e.id === exp.id ? exp : e))
        : [exp, ...prev.expenses];
      return { ...prev, expenses };
    });
  };

  const handleDeleteExpense = (expenseId: string) => {
    setData((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== expenseId),
    }));
  };

  const handleUpdateSettings = (settings: AppSettings) => {
    setData((prev) => ({ ...prev, settings }));
  };

  const handleClearSampleData = () => {
    setData((prev) => clearSampleData(prev));
  };

  const handleRestoreBackup = (restored: AppData, restoredBuilders?: Builder[] | null) => {
    setData(restored);
    // Older backups carry no builders list: keep the current one untouched.
    if (restoredBuilders) setBuilders(mergeSeedBuilders(restoredBuilders));
  };


  const pageTitle =
    activeTab === "overview"
      ? "Overview"
      : activeTab === "jobs"
        ? "Jobs"
        : activeTab === "calendar"
          ? "Calendar"
          : activeTab === "expenses"
            ? "Expenses"
            : activeTab === "tax"
              ? "Tax & MVA"
              : "Builders";

  const openAddJob = () => {
    setAddJobDate(null);
    setActiveTab("jobs");
    setAddJobSignal((n) => n + 1);
  };
  const openAddExpense = () => {
    setActiveTab("expenses");
    setAddExpenseSignal((n) => n + 1);
  };
  const openLogHours = () => {
    setActiveTab("jobs");
    setLogHoursSignal((n) => n + 1);
  };

  const subtitle =
    activeTab === "overview"
      ? "WORKSHOP · SOGN"
      : activeTab === "jobs"
        ? "PIPELINE & HOURS"
        : activeTab === "calendar"
          ? "SCHEDULE"
          : activeTab === "expenses"
            ? "RECEIPTS & FIKEN"
            : activeTab === "tax"
              ? "MVA 25% & TAX POTS"
              : "B2B OUTREACH · SOGN";

  return (
    <div className="min-h-[100dvh] bg-[#F7F8FA] text-[#11161C] overflow-x-hidden">
      {isDesktop && (
      <Sidebar
        activeTab={activeTab}
        onSelect={setActiveTab}
        onOpenSettings={() => setSettingsOpen(true)}
        onAddJob={openAddJob}
        onSnapReceipt={openAddExpense}
        onLogHours={openLogHours}
      />
      )}

      <div className="desk-main min-w-0">
      <div className="lg:hidden">
        <Header subtitle={subtitle} onOpenSettings={() => setSettingsOpen(true)} />
      </div>

      <div className="desk-workspace lg:pt-7 lg:pb-6">
      {/* Desktop top bar */}
      {isDesktop && (
      <div className="hidden lg:flex items-end justify-between gap-6 mb-6 min-h-[44px]">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#7B8794]">{subtitle}</div>
          <h1 className="desk-title text-[28px] font-bold leading-tight tracking-[-0.02em] text-[#11161C] mt-0.5">{pageTitle}</h1>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {activeTab === "overview" && (
            <>
              <div className="grid grid-cols-3 bg-white border border-[rgba(15,23,32,0.08)] rounded-full p-0.5">
                {(
                  [
                    { id: "month", label: "Month" },
                    { id: "year", label: "Year" },
                    { id: "all", label: "All" },
                  ] as { id: OverviewPeriod; label: string }[]
                ).map((p) => {
                  const on = overviewPeriod === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setOverviewPeriod(p.id)}
                      className="px-4 h-9 rounded-full text-[13px] font-semibold transition-colors whitespace-nowrap"
                      style={{ background: on ? "#11161C" : "transparent", color: on ? "#FFFFFF" : "#5A6572" }}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
              {overviewPeriod === "month" && (
                <div className="flex items-center gap-1 bg-white border border-[rgba(15,23,32,0.08)] rounded-full px-1.5 h-10">
                  <button
                    type="button"
                    onClick={() => stepMonth(-1)}
                    aria-label="Previous month (desktop)"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[#5A6572] hover:bg-[#F7F8FA]"
                  >
                    <ChevronLeft size={17} strokeWidth={2} />
                  </button>
                  <span className="text-[13.5px] font-semibold text-[#11161C] px-1.5 whitespace-nowrap min-w-[112px] text-center">
                    {formatMonthYear(selectedYear, selectedMonth - 1)}
                  </span>
                  <button
                    type="button"
                    onClick={() => stepMonth(1)}
                    aria-label="Next month (desktop)"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[#5A6572] hover:bg-[#F7F8FA]"
                  >
                    <ChevronRight size={17} strokeWidth={2} />
                  </button>
                </div>
              )}
            </>
          )}
          {activeTab === "tax" && <div ref={setTaxControlsSlot} className="flex items-center gap-2" />}
          {activeTab === "jobs" && (
            <button
              type="button"
              onClick={openAddJob}
              className="h-10 px-4 rounded-[11px] bg-[#11161C] text-white text-[13.5px] font-bold inline-flex items-center gap-1.5"
            >
              <Plus size={16} strokeWidth={2.3} />
              Add Job
            </button>
          )}
          {activeTab === "expenses" && (
            <button
              type="button"
              onClick={openAddExpense}
              className="h-10 px-4 rounded-[11px] bg-[#11161C] text-white text-[13.5px] font-bold inline-flex items-center gap-1.5"
            >
              <Plus size={16} strokeWidth={2.3} />
              Add Expense
            </button>
          )}
        </div>
      </div>
      )}

      <main className="pt-1 lg:pt-0">
        {activeTab === "overview" && (
          <OverviewTab
            data={data}
            selectedYear={selectedYear}
            selectedMonth={selectedMonth}
            period={overviewPeriod}
            onChangePeriod={setOverviewPeriod}
            onStepMonth={stepMonth}
            onSeeAllJobs={() => setActiveTab("jobs")}
            onOpenJob={(job) => {
              setSelectedJobId(job.id);
              setActiveTab("jobs");
            }}
            onOpenSettings={() => setSettingsOpen(true)}
            isDesktop={isDesktop}
          />
        )}

        {activeTab === "jobs" && (
          <JobsTab
            data={data}
            selectedJobId={selectedJobId}
            onSelectJobId={setSelectedJobId}
            onAdvanceStatus={handleAdvanceStatus}
            onSaveJob={handleSaveJob}
            onDeleteJob={handleDeleteJob}
            onStartTimer={handleStartTimer}
            onStopTimer={handleStopTimer}
            onAddHourLog={handleAddHourLog}
            onDeleteHourLog={handleDeleteHourLog}
            openAddJobSignal={addJobSignal}
            openLogHoursSignal={logHoursSignal}
          addJobDefaultDate={addJobDate}
          />
        )}

        {activeTab === "calendar" && (
          <CalendarTab
            isDesktop={isDesktop}
            jobs={data.jobs}
            onOpenJob={(job) => {
              setSelectedJobId(job.id);
              setActiveTab("jobs");
            }}
            onAddJob={(date) => {
              setAddJobDate(date ?? null);
              setActiveTab("jobs");
              setAddJobSignal((n) => n + 1);
            }}
          />
        )}

        {activeTab === "expenses" && (
          <ExpensesTab
            isDesktop={isDesktop}
            data={data}
            onSaveExpense={handleSaveExpense}
            onDeleteExpense={handleDeleteExpense}
            onOpenSettings={() => setSettingsOpen(true)}
            openAddExpenseSignal={addExpenseSignal}
          />
        )}

        {activeTab === "builders" && <BuildersTab builders={builders} onChange={setBuilders} />}

        {activeTab === "tax" && (
          <TaxTab
            data={data}
            selectedYear={selectedYear}
            selectedMonth={selectedMonth}
            onRestoreBackup={handleRestoreBackup}
            desktopControlsTarget={taxControlsSlot}
          />
        )}
      </main>

      {activeTab !== "builders" && (
      <FabSheet
        open={fabOpen}
        onOpen={() => setFabOpen(true)}
        onClose={() => setFabOpen(false)}
        onAddJob={() => {
          setActiveTab("jobs");
          setAddJobSignal((n) => n + 1);
        }}
        onSnapReceipt={() => {
          setActiveTab("expenses");
          setAddExpenseSignal((n) => n + 1);
        }}
        onLogHours={() => {
          setActiveTab("jobs");
          setLogHoursSignal((n) => n + 1);
        }}
      />
      )}

      </div>
      </div>

      <BottomNav activeTab={activeTab} onSelect={setActiveTab} />

      {settingsOpen && (
        <SettingsSheet
          data={data}
          onClose={() => setSettingsOpen(false)}
          onUpdateSettings={handleUpdateSettings}
          onClearSampleData={handleClearSampleData}
          onRestoreBackup={handleRestoreBackup}
        />
      )}
    </div>
  );
}
