import { useEffect, useState } from 'react';
import { usePlan } from '../contexts/PlanContext';
import { useTimezone } from '../contexts/TimezoneContext';
import { api, Profile } from '../api/client';
import { getTodayDayNumber } from '../lib/date';
import { MealTablePanel, NutritionSummary } from '../components/MealTablePanel';
import {
  CalendarIcon,
  HistoryIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '../components/icons';

export function Week() {
  const {
    plan,
    loading,
    tab,
    summaries,
    historySummaries,
    selectedId,
    switchTab,
    setSelectedId,
    editingDate,
    setEditingDate,
    handleStartDateChange,
    handleArchive,
    handleRestore,
    handleDeleteHistory,
    handleExportICS,
    refreshPlan,
  } = usePlan();
  const { timezone } = useTimezone();
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    api.profile.get().then(setProfile).catch(() => {
      /* optional */
    });
  }, []);

  const todayDn = plan ? getTodayDayNumber(plan.startDate, timezone) : null;
  const todayWeek =
    plan && todayDn && todayDn >= 1 && todayDn <= plan.weeks * 7 ? Math.ceil(todayDn / 7) : null;
  const [week, setWeek] = useState(todayWeek ?? 1);
  useEffect(() => {
    setWeek(todayWeek ?? 1);
  }, [plan?.id, plan?.startDate, timezone]);

  const current = tab === 'active' ? summaries : historySummaries;
  const startDateValue = plan?.startDate ? new Date(plan.startDate).toISOString().slice(0, 10) : '';
  const daysInWeek = plan
    ? plan.days.filter((d) => d.dayNumber > (week - 1) * 7 && d.dayNumber <= week * 7)
    : [];

  return (
    <div className="mx-auto max-w-[1080px] px-6 nav:px-10 pt-8 pb-16">
      {/* Row 1 — clean header */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-[.14em] text-terra mb-1">
            The plan · {plan?.weeks ?? 1} weeks · ${plan?.budget ?? 0}
          </div>
          <h1 className="font-display text-[34px] font-medium tracking-tight text-ink leading-none">
            Week {week}
          </h1>
          <p className="text-[13px] text-muted mt-1.5">
            {plan?.startDate
              ? `Starts ${new Date(plan.startDate).toLocaleDateString('en-AU', {
                  day: 'numeric',
                  month: 'short',
                })} · ${plan.days.length} days`
              : 'No start date set'}
          </p>
        </div>
        {plan && (
          <div className="flex items-center gap-1 bg-surface rounded-control border border-hairlineControl p-1 mt-1">
            <button
              onClick={() => setWeek((w) => Math.max(1, w - 1))}
              disabled={week === 1}
              className="w-7 h-7 grid place-items-center rounded-control text-muted hover:bg-surfaceWarm disabled:opacity-30 transition-colors"
            >
              <ChevronLeftIcon />
            </button>
            <span className="text-[12px] font-semibold text-ink tabular-nums px-1">
              Wk {week}/{plan.weeks}
            </span>
            <button
              onClick={() => setWeek((w) => Math.min(plan.weeks, w + 1))}
              disabled={week === plan.weeks}
              className="w-7 h-7 grid place-items-center rounded-control text-muted hover:bg-surfaceWarm disabled:opacity-30 transition-colors"
            >
              <ChevronRightIcon />
            </button>
          </div>
        )}
      </div>

      {/* Row 2 — plan management */}
      <div className="flex items-center gap-3 flex-wrap mb-5">
        <div className="flex items-center gap-1 bg-surfaceWarm rounded-control p-0.5 border border-hairlineControl">
          <button
            onClick={() => switchTab('active')}
            className={`px-3 py-1 text-[12px] font-medium rounded-control ${
              tab === 'active' ? 'bg-surface text-ink shadow-card' : 'text-muted'
            }`}
          >
            Active
          </button>
          <button
            onClick={() => switchTab('history')}
            className={`flex items-center gap-1.5 px-3 py-1 text-[12px] font-medium rounded-control ${
              tab === 'history' ? 'bg-surface text-ink shadow-card' : 'text-muted'
            }`}
          >
            <HistoryIcon /> History {historySummaries.length > 0 && `(${historySummaries.length})`}
          </button>
        </div>

        <select
          value={selectedId ?? ''}
          onChange={(e) => setSelectedId(Number(e.target.value))}
          className="text-[13px] text-ink bg-surface border border-hairlineControl rounded-control px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-herb"
        >
          {current.length === 0 && (
            <option value="" disabled>
              {tab === 'history' ? 'No history yet' : 'No plans yet'}
            </option>
          )}
          {current.map((s) => (
            <option key={s.id} value={s.id}>
              {new Date(s.createdAt).toLocaleDateString('en-AU', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}{' '}
              — {s.weeks}w · ${s.budget}
            </option>
          ))}
        </select>

        {plan && tab === 'active' && (
          <div className="flex items-center gap-1.5 text-[12px] text-muted">
            <span>Start:</span>
            {editingDate ? (
              <input
                type="date"
                defaultValue={startDateValue}
                autoFocus
                onBlur={() => setEditingDate(false)}
                onChange={handleStartDateChange}
                className="text-[12px] border border-herb rounded px-2 py-0.5 focus:outline-none bg-surface"
              />
            ) : (
              <button
                onClick={() => setEditingDate(true)}
                className="px-2 py-0.5 rounded-control bg-surface border border-hairlineControl hover:border-herb text-ink"
              >
                {plan.startDate
                  ? new Date(plan.startDate).toLocaleDateString('en-AU', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Set date'}
              </button>
            )}
          </div>
        )}

        {plan && tab === 'history' && selectedId && (
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => handleRestore(selectedId)}
              className="text-[12px] text-herb hover:text-herb-ink px-2 py-1"
            >
              Restore as active
            </button>
            <button
              onClick={() => handleDeleteHistory(selectedId)}
              className="text-[12px] text-danger px-2 py-1"
            >
              Delete
            </button>
          </div>
        )}
        {loading && <span className="text-[12px] text-muted ml-auto">Loading…</span>}
      </div>

      {/* Board */}
      {plan ? (
        <>
          <div className="bg-surface rounded-card shadow-card overflow-hidden mb-5">
            <MealTablePanel plan={plan} week={week} onRefresh={refreshPlan} />
          </div>
          {daysInWeek.length > 0 && <NutritionSummary days={daysInWeek} profile={profile} />}
        </>
      ) : (
        <div className="bg-surface rounded-card shadow-card p-12 text-center text-muted">
          {tab === 'history'
            ? 'No history yet — archived plans appear here.'
            : 'No plan yet. Use Claude Desktop to generate and push a meal plan.'}
        </div>
      )}

      {/* Footer */}
      {plan && tab === 'active' && (
        <div className="flex items-center gap-4 mt-2">
          <button
            onClick={handleExportICS}
            className="flex items-center gap-1.5 text-[13px] text-herb hover:text-herb-ink"
          >
            <CalendarIcon size={15} /> Export to calendar
          </button>
          <button
            onClick={handleArchive}
            className="flex items-center gap-1.5 text-[13px] text-muted hover:text-ink"
          >
            <HistoryIcon /> Archive plan
          </button>
        </div>
      )}
    </div>
  );
}
