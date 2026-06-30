import { useEffect, useMemo, useState } from 'react';
import { api, MealPlan, Profile } from '../api/client';
import { monthlySpend, proteinTargetMet, mostCookedRecipes } from '../lib/insights';

function money(n: number) {
  return `$${n.toFixed(2)}`;
}
function monthOf(plan: MealPlan): string {
  return new Date(plan.createdAt).toISOString().slice(0, 7);
}

export function Insights() {
  const [plans, setPlans] = useState<MealPlan[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const [editingActual, setEditingActual] = useState(false);
  const [actualDraft, setActualDraft] = useState('');

  async function load() {
    setLoading(true);
    try {
      const [active, history] = await Promise.all([api.mealPlans.list(), api.mealPlans.listHistory()]);
      const summaries = [...active, ...history];
      const full = await Promise.all(summaries.map((s) => api.mealPlans.get(s.id)));
      full.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setPlans(full);
      api.profile.get().then(setProfile).catch(() => {});
    } catch {
      /* server may be down */
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const months = useMemo(() => monthlySpend(plans).slice(-3), [plans]);
  const protein = useMemo(() => proteinTargetMet(plans, profile?.dailyProtein ?? null), [plans, profile]);
  const topRecipes = useMemo(() => mostCookedRecipes(plans, 5), [plans]);

  const maxEstimate = Math.max(1, ...months.map((m) => m.estimated));
  const current = months[months.length - 1];
  // Most recent plan in the current month — that's whose actualSpend we edit.
  const currentPlan = current ? plans.find((p) => monthOf(p) === current.month) : undefined;

  async function saveActual() {
    setEditingActual(false);
    if (!currentPlan) return;
    const val = actualDraft.trim() === '' ? null : parseFloat(actualDraft);
    if (val !== null && (isNaN(val) || val < 0)) return;
    try {
      await api.mealPlans.update(currentPlan.id, { actualSpend: val });
      load();
    } catch {
      /* revert silently */
    }
  }

  return (
    <div className="mx-auto max-w-[880px] px-6 nav:px-10 pt-8 pb-16">
      <div className="mb-6">
        <div className="text-[12px] font-semibold uppercase tracking-[.14em] text-terra mb-1">Trends</div>
        <h1 className="font-display text-[34px] font-medium tracking-tight text-ink leading-none">Insights</h1>
      </div>

      {loading ? (
        <div className="text-[13px] text-muted">Loading…</div>
      ) : plans.length === 0 ? (
        <div className="bg-surface rounded-card shadow-card p-12 text-center text-muted">
          No plans tracked yet. Generate a plan to see trends here.
        </div>
      ) : (
        <>
          <div className="grid gap-5 nav:grid-cols-2 mb-5">
            {/* Spend vs budget */}
            <div className="bg-surface rounded-card shadow-card p-5">
              <div className="text-[11px] font-bold uppercase tracking-[.06em] text-muted mb-4">
                Spend vs budget
              </div>
              <div className="flex items-end justify-between gap-3 h-32 mb-4">
                {months.map((m, i) => {
                  const isCurrent = i === months.length - 1;
                  const h = Math.round((m.estimated / maxEstimate) * 100);
                  return (
                    <div key={m.month} className="flex-1 flex flex-col items-center justify-end gap-1.5">
                      <span className="text-[11px] tabular-nums text-muted">{money(m.estimated)}</span>
                      <div
                        className={`w-full rounded-t-control ${isCurrent ? 'bg-herb' : 'bg-herb-light/40'}`}
                        style={{ height: `${Math.max(4, h)}%` }}
                      />
                      <span className="text-[10.5px] text-faint">
                        {new Date(m.month + '-01').toLocaleDateString('en-AU', { month: 'short' })}
                      </span>
                    </div>
                  );
                })}
              </div>
              {current && (
                <div className="flex items-center justify-between text-[12.5px] pt-3 border-t border-hairlineRow">
                  <span className="text-muted">This month actual</span>
                  {editingActual ? (
                    <input
                      autoFocus
                      value={actualDraft}
                      onChange={(e) => setActualDraft(e.target.value)}
                      onBlur={saveActual}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveActual();
                        if (e.key === 'Escape') setEditingActual(false);
                      }}
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      className="w-24 text-[12px] border border-herb rounded px-2 py-0.5 text-right focus:outline-none bg-surface tabular-nums"
                    />
                  ) : (
                    <button
                      onClick={() => {
                        setActualDraft(current.actual?.toString() ?? '');
                        setEditingActual(true);
                      }}
                      className="px-2 py-0.5 rounded-control bg-surfaceWarm border border-hairlineControl hover:border-herb text-ink tabular-nums"
                    >
                      {current.actual != null ? money(current.actual) : 'Set'}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Protein target met */}
            <div className="bg-surface rounded-card shadow-card p-5">
              <div className="text-[11px] font-bold uppercase tracking-[.06em] text-muted mb-4">
                Protein target met
              </div>
              <div className="flex items-center gap-4">
                <div className="relative w-[88px] h-[88px] flex-shrink-0">
                  <div
                    className="absolute inset-0 rounded-full"
                    style={{ background: `conic-gradient(#2E6B4A ${protein.pct * 3.6}deg, #F1EBDD 0)` }}
                  />
                  <div className="absolute inset-[9px] rounded-full bg-surface grid place-items-center text-center">
                    <div className="font-display text-[20px] font-medium text-ink leading-none">{protein.pct}%</div>
                  </div>
                </div>
                <div className="text-[13px] text-ink2 leading-relaxed">
                  {protein.total > 0 ? (
                    <>
                      <strong className="text-ink">{protein.met}</strong> of {protein.total} plan-days hit your{' '}
                      {profile?.dailyProtein ? `${profile.dailyProtein}g` : ''} protein target.
                    </>
                  ) : (
                    <>No plan days to score yet.</>
                  )}
                  {!profile?.dailyProtein && (
                    <div className="text-[11px] text-faint mt-1">Set a protein target in Settings → Dietary.</div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Most-cooked recipes */}
          <div className="bg-surface rounded-card shadow-card p-5">
            <div className="text-[11px] font-bold uppercase tracking-[.06em] text-muted mb-4">
              Most-cooked recipes
            </div>
            {topRecipes.length === 0 ? (
              <div className="text-[13px] text-muted">No meals planned yet.</div>
            ) : (
              <ol className="divide-y divide-hairlineRow">
                {topRecipes.map((r, i) => (
                  <li key={r.name} className="flex items-center gap-4 py-2.5">
                    <span className="font-display text-[18px] font-medium text-herb w-6">{i + 1}</span>
                    <span className="flex-1 text-[14px] text-ink truncate">{r.name}</span>
                    <span className="text-[12px] text-muted tabular-nums">
                      {r.count} {r.count === 1 ? 'meal' : 'meals'}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </>
      )}
    </div>
  );
}
