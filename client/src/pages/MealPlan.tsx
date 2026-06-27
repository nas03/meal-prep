import { useEffect, useRef, useState } from 'react';
import { api, MealPlan as MealPlanType, MealPlanSummary } from '../api/client';
import { GroceryPanel } from '../components/GroceryPanel';
import { MealTablePanel } from '../components/MealTablePanel';

type Tab = 'active' | 'history';

function SpinnerIcon() {
  return (
    <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0" strokeOpacity="0.25" />
      <path d="M21 12a9 9 0 00-9-9" />
    </svg>
  );
}

function HistoryIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 102.13-9.36L1 10" />
    </svg>
  );
}

export function MealPlan() {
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
  // points at the other tab's plan (the displayed plan + Restore target are wrong).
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
    if (summaries.length > 0 &&
        !confirm('Make this the active plan? The current active plan will be moved to history.')) {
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
    if (!plan.startDate) { alert('Set a start date first to anchor the calendar.'); return; }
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

  const currentSummaries = tab === 'active' ? summaries : historySummaries;

  const startDateValue = plan?.startDate
    ? new Date(plan.startDate).toISOString().slice(0, 10)
    : '';

  return (
    <div className="flex flex-col h-screen">
      {/* Top bar — glass */}
      <div className="flex items-center gap-3 px-6 py-3 bg-white/60 backdrop-blur-xl backdrop-saturate-[1.75] border-b border-white/40 shadow-glass-md flex-wrap">
        {/* Active / History tabs */}
        <div className="flex items-center gap-1 bg-black/6 rounded-lg p-0.5">
          <button
            onClick={() => switchTab('active')}
            className={`px-3 py-1 text-[12px] font-medium rounded-md transition-all ${
              tab === 'active'
                ? 'bg-white shadow-glass-btn text-apple-text-primary'
                : 'text-apple-text-secondary hover:text-apple-text-primary'
            }`}
          >
            Active
          </button>
          <button
            onClick={() => switchTab('history')}
            className={`flex items-center gap-1.5 px-3 py-1 text-[12px] font-medium rounded-md transition-all ${
              tab === 'history'
                ? 'bg-white shadow-glass-btn text-apple-text-primary'
                : 'text-apple-text-secondary hover:text-apple-text-primary'
            }`}
          >
            <HistoryIcon />
            History {historySummaries.length > 0 && `(${historySummaries.length})`}
          </button>
        </div>

        {/* Plan selector */}
        <select
          value={selectedId ?? ''}
          onChange={(e) => setSelectedId(Number(e.target.value))}
          className="text-[13px] text-apple-text-primary bg-white/60 border border-white/50 rounded-btn px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-apple-blue shadow-glass-btn backdrop-blur-sm"
        >
          {currentSummaries.length === 0 && (
            <option value="" disabled>{tab === 'history' ? 'No history yet' : 'No plans yet'}</option>
          )}
          {currentSummaries.map((s) => (
            <option key={s.id} value={s.id}>
              {new Date(s.createdAt).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}
              {' '}— {s.weeks}w · ${s.budget}
            </option>
          ))}
        </select>

        {/* Start date (active plans only) */}
        {plan && tab === 'active' && (
          <div className="flex items-center gap-1.5 text-[12px] text-apple-text-secondary">
            <span>Start:</span>
            {editingDate ? (
              <input
                type="date"
                defaultValue={startDateValue}
                autoFocus
                onBlur={() => setEditingDate(false)}
                onChange={handleStartDateChange}
                className="text-[12px] border border-apple-blue rounded px-2 py-0.5 focus:outline-none bg-white/70"
              />
            ) : (
              <button
                onClick={() => setEditingDate(true)}
                className="px-2 py-0.5 rounded-btn bg-white/50 border border-white/50 hover:bg-white/70 hover:border-apple-blue/40 transition-all text-apple-text-primary shadow-glass-btn"
              >
                {plan.startDate
                  ? new Date(plan.startDate).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })
                  : 'Set date'}
              </button>
            )}
          </div>
        )}

        {/* Export + Archive buttons for active plan */}
        {plan && tab === 'active' && (
          <div className="ml-auto flex items-center gap-1">
            <button
              onClick={handleExportICS}
              title="Export meals to calendar (.ics)"
              className="flex items-center gap-1.5 text-[12px] text-apple-text-secondary hover:text-apple-text-primary px-2 py-1 rounded-btn hover:bg-white/50 transition-all"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              Export
            </button>
            <button
              onClick={handleArchive}
              title="Move to history"
              className="flex items-center gap-1.5 text-[12px] text-apple-text-secondary hover:text-apple-text-primary px-2 py-1 rounded-btn hover:bg-white/50 transition-all"
            >
              <HistoryIcon /> Archive
            </button>
          </div>
        )}

        {/* Restore / Delete buttons for history plan */}
        {plan && tab === 'history' && selectedId && (
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => handleRestore(selectedId)}
              className="text-[12px] text-apple-blue hover:text-apple-blue-hover px-2 py-1 rounded-btn hover:bg-white/50 transition-all"
            >
              Restore as active
            </button>
            <button
              onClick={() => handleDeleteHistory(selectedId)}
              className="text-[12px] text-red-500 hover:text-red-600 px-2 py-1 rounded-btn hover:bg-red-50/60 transition-all"
            >
              Delete
            </button>
          </div>
        )}

        {loading && (
          <div className="flex items-center gap-2 text-[12px] text-apple-text-secondary ml-auto">
            <SpinnerIcon />
            Loading…
          </div>
        )}
      </div>

      {/* Split panels */}
      {plan ? (
        <div className="flex flex-1 min-h-0">
          <div className="w-[420px] flex-shrink-0 border-r border-white/30 overflow-hidden flex flex-col bg-white/50 backdrop-blur-xl">
            <GroceryPanel plan={plan} onRefresh={refreshPlan} />
          </div>
          <div className="flex-1 overflow-hidden flex flex-col bg-white/40 backdrop-blur-xl">
            <MealTablePanel plan={plan} onRefresh={refreshPlan} />
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-white/60 backdrop-blur-sm shadow-glass flex items-center justify-center border border-white/50">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#86868b" strokeWidth="1.5">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            </div>
            <p className="text-[15px] font-medium text-apple-text-primary mb-1">
              {tab === 'history' ? 'No history yet' : 'No plan yet'}
            </p>
            <p className="text-[13px] text-apple-text-secondary">
              {tab === 'history'
                ? 'Archived plans will appear here.'
                : 'Use Claude Desktop to generate and push a meal plan.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
