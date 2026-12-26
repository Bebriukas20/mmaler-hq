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
import { TaxTab } from "./components/TaxTab";

export function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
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

  useEffect(() => {
    saveAppData(data);
  }, [data]);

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

  const handleRestoreBackup = (restored: AppData) => {
    setData(restored);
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
            : "MVA 25% & TAX POTS";

  return (
    <div className="min-h-[100dvh] bg-[#F7F8FA] text-[#11161C] overflow-x-hidden">
      <Header subtitle={subtitle} onOpenSettings={() => setSettingsOpen(true)} />

      <main className="pt-1">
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
          />
        )}

        {activeTab === "calendar" && (
          <CalendarTab
            jobs={data.jobs}
            onOpenJob={(job) => {
              setSelectedJobId(job.id);
              setActiveTab("jobs");
            }}
            onAddJob={() => {
              setActiveTab("jobs");
              setAddJobSignal((n) => n + 1);
            }}
          />
        )}

        {activeTab === "expenses" && (
          <ExpensesTab
            data={data}
            onSaveExpense={handleSaveExpense}
            onDeleteExpense={handleDeleteExpense}
            onOpenSettings={() => setSettingsOpen(true)}
            openAddExpenseSignal={addExpenseSignal}
          />
        )}

        {activeTab === "tax" && (
          <TaxTab
            data={data}
            selectedYear={selectedYear}
            selectedMonth={selectedMonth}
            onRestoreBackup={handleRestoreBackup}
          />
        )}
      </main>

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
