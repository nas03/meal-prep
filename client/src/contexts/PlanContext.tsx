import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, type MealPlan as MealPlanType, type MealPlanSummary } from '../api/client';

type Tab = 'active' | 'history';

interface PlanContextValue {
  tab: Tab;
  summaries: MealPlanSummary[];
  historySummaries: MealPlanSummary[];
  selectedId: number | null;
  plan: MealPlanType | null;
  loading: boolean;
  editingDate: boolean;
  setEditingDate: (v: boolean) => void;
  switchTab: (t: Tab) => void;
  setSelectedId: (id: number | null) => void;
  refreshPlan: () => void;
  handleStartDateChange: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  handleArchive: () => Promise<void>;
  handleRestore: (id: number) => Promise<void>;
  handleDeleteHistory: (id: number) => Promise<void>;
  handleExportICS: () => void;
}

const PlanContext = createContext<PlanContextValue | null>(null);

export function PlanProvider({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState<Tab>('active');
  const [summaries, setSummaries] = useState<MealPlanSummary[]>([]);
  const [historySummaries, setHistorySummaries] = useState<MealPlanSummary[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [plan, setPlan] = useState<MealPlanType | null>(null);
  const [loading, setLoading] = useState(false);
  const [editingDate, setEditingDate] = useState(false);
  const latestPlanIdRef = useRef<number | null>(null);
  // Mirror `tab` into a ref so the polling interval (set up once) reads the
  // current tab instead of the stale value captured at mount.
  const tabRef = useRef<Tab>('active');
  tabRef.current = tab;

  async function loadSummaries() {
    try {
      const [active, history] = await Promise.all([
        api.mealPlans.list(),
        api.mealPlans.listHistory(),
      ]);
      setSummaries(active);
      setHistorySummaries(history);
      if (active.length > 0) {
        const latestId = active[0].id;
        // Only auto-advance selection on the Active tab — never hijack the
        // selection while the user is browsing History.
        if (tabRef.current === 'active') {
          if (latestPlanIdRef.current !== null && latestId !== latestPlanIdRef.current) {
            setSelectedId(latestId);
          } else if (latestPlanIdRef.current === null) {
            setSelectedId((prev) => prev ?? latestId);
          }
        }
        latestPlanIdRef.current = latestId;
      }
    } catch {
      // server may not be running yet
    }
  }

  useEffect(() => {
    loadSummaries();
    const interval = setInterval(loadSummaries, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    setLoading(true);
    api.mealPlans.get(selectedId).then(setPlan).finally(() => setLoading(false));
  }, [selectedId]);

  // Switching tabs must also move the selection to a plan that belongs to that
  // tab — otherwise the dropdown shows a tab's plan while selectedId still
  // points at the other tab's plan.
  function switchTab(newTab: Tab) {
    if (newTab === tab) return;
    setTab(newTab);
    const list = newTab === 'active' ? summaries : historySummaries;
    setSelectedId(list.length > 0 ? list[0].id : null);
  }

  function refreshPlan() {
    if (!selectedId) return;
    api.mealPlans.get(selectedId).then(setPlan);
  }

  async function handleStartDateChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (!selectedId) return;
    const value = e.target.value;
    await api.mealPlans.update(selectedId, { startDate: value || null });
    setEditingDate(false);
    refreshPlan();
    await loadSummaries();
  }

  async function handleArchive() {
    if (!selectedId || !plan) return;
    if (!confirm('Move this plan to history?')) return;
    await api.mealPlans.archive(selectedId);
    setSelectedId(null);
    setPlan(null);
    await loadSummaries();
  }

  async function handleRestore(id: number) {
    // Swap: send every currently-active plan back to history, then make this one
    // active. The restored plan is still in history here, so it isn't in `summaries`.
    if (
      summaries.length > 0 &&
      !confirm('Make this the active plan? The current active plan will be moved to history.')
    ) {
      return;
    }
    await Promise.all(summaries.map((s) => api.mealPlans.archive(s.id)));
    await api.mealPlans.restore(id);
    await loadSummaries();
    setTab('active');
    setSelectedId(id);
  }

  async function handleDeleteHistory(id: number) {
    if (!confirm('Permanently delete this history plan? This cannot be undone.')) return;
    await api.mealPlans.delete(id);
    setPlan(null);
    setSelectedId(null);
    await loadSummaries();
  }

  // Export the plan's meals as an .ics calendar (all-day events anchored on start date).
  function handleExportICS() {
    if (!plan) return;
    if (!plan.startDate) {
      alert('Set a start date first to anchor the calendar.');
      return;
    }
    const start = new Date(plan.startDate);
    const pad = (n: number) => String(n).padStart(2, '0');
    const icsDate = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
    const esc = (s: string) => s.replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');

    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MealPrep//EN', 'CALSCALE:GREGORIAN'];
    for (const day of plan.days) {
      const d = new Date(start);
      d.setDate(start.getDate() + (day.dayNumber - 1));
      const dateStr = icsDate(d);
      for (const [slot, meal] of [['Lunch', day.lunch], ['Dinner', day.dinner]] as const) {
        if (!meal) continue;
        lines.push(
          'BEGIN:VEVENT',
          `UID:plan${plan.id}-d${day.dayNumber}-${slot.toLowerCase()}@mealprep`,
          `DTSTART;VALUE=DATE:${dateStr}`,
          `SUMMARY:${esc(`${slot}: ${meal.name}`)}`,
          'END:VEVENT'
        );
      }
    }
    lines.push('END:VCALENDAR');

    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `meal-plan-${plan.id}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const value: PlanContextValue = {
    tab,
    summaries,
    historySummaries,
    selectedId,
    plan,
    loading,
    editingDate,
    setEditingDate,
    switchTab,
    setSelectedId,
    refreshPlan,
    handleStartDateChange,
    handleArchive,
    handleRestore,
    handleDeleteHistory,
    handleExportICS,
  };
  return <PlanContext.Provider value={value}>{children}</PlanContext.Provider>;
}

export function usePlan(): PlanContextValue {
  const ctx = useContext(PlanContext);
  if (!ctx) throw new Error('usePlan must be used within a PlanProvider');
  return ctx;
}
