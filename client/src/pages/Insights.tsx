import { useEffect, useState } from 'react';
import { api, MealPlan } from '../api/client';
import { sumTotals } from '../lib/pricing';

interface Row {
  plan: MealPlan;
  estimated: number;
}

function money(n: number) {
  return `$${n.toFixed(2)}`;
}

export function Insights() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState('');

  async function load() {
    setLoading(true);
    try {
      const [active, history] = await Promise.all([api.mealPlans.list(), api.mealPlans.listHistory()]);
      const summaries = [...active, ...history];
      const full = await Promise.all(summaries.map((s) => api.mealPlans.get(s.id)));
      const built = full.map((plan) => ({
        plan,
        estimated: sumTotals(plan.groceries),
      }));
      built.sort((a, b) => new Date(a.plan.createdAt).getTime() - new Date(b.plan.createdAt).getTime());
      setRows(built);
    } catch { /* server may be down */ } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function saveActual(planId: number) {
    const val = draft.trim() === '' ? null : parseFloat(draft);
    setEditing(null);
    if (val !== null && (isNaN(val) || val < 0)) return;
    await api.mealPlans.update(planId, { actualSpend: val });
    setRows((prev) => prev.map((r) => (r.plan.id === planId ? { ...r, plan: { ...r.plan, actualSpend: val } } : r)));
  }

  // Aggregates
  const withActual = rows.filter((r) => r.plan.actualSpend != null);
  const avgActual = withActual.length
    ? withActual.reduce((s, r) => s + (r.plan.actualSpend ?? 0), 0) / withActual.length
    : null;
  const avgEstimated = rows.length ? rows.reduce((s, r) => s + r.estimated, 0) / rows.length : 0;
  const maxScale = Math.max(1, ...rows.map((r) => Math.max(r.plan.budget, r.estimated, r.plan.actualSpend ?? 0)));

  return (
    <div className="flex flex-col h-screen">
      <div className="flex items-center justify-between px-6 py-4 bg-white/60 backdrop-blur-xl backdrop-saturate-[1.75] border-b border-white/40 shadow-glass-md">
        <h1 className="text-[17px] font-semibold text-apple-text-primary tracking-tight">Insights</h1>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {loading ? (
          <div className="text-[13px] text-apple-text-secondary">Loading…</div>
        ) : rows.length === 0 ? (
          <div className="text-[14px] text-apple-text-secondary">No plans yet.</div>
        ) : (
          <>
            {/* Summary cards */}
            <div className="grid grid-cols-3 gap-4">
              {[
                { label: 'Plans tracked', value: String(rows.length) },
                { label: 'Avg estimated / plan', value: money(avgEstimated) },
                { label: 'Avg actual / plan', value: avgActual != null ? money(avgActual) : '—' },
              ].map((c) => (
                <div key={c.label} className="bg-white/65 backdrop-blur-xl border border-white/50 rounded-card shadow-glass p-4">
                  <div className="text-[12px] text-apple-text-secondary">{c.label}</div>
                  <div className="text-[22px] font-semibold text-apple-text-primary mt-1 tabular-nums">{c.value}</div>
                </div>
              ))}
            </div>

            {/* Per-plan breakdown */}
            <div className="bg-white/65 backdrop-blur-xl border border-white/50 rounded-card shadow-glass overflow-hidden">
              <div className="px-5 py-3 border-b border-white/40">
                <h2 className="text-[13px] font-semibold uppercase tracking-wider text-apple-text-secondary">Budget vs Estimated vs Actual</h2>
              </div>
              <div className="divide-y divide-white/40">
                {rows.map(({ plan, estimated }) => {
                  const actual = plan.actualSpend;
                  const overBudget = estimated > plan.budget;
                  return (
                    <div key={plan.id} className="px-5 py-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="text-[13px] font-medium text-apple-text-primary">
                          {new Date(plan.createdAt).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}
                          <span className="text-apple-text-secondary font-normal"> · {plan.weeks}w{plan.isHistory ? ' · history' : ''}</span>
                        </div>
                        <div className="flex items-center gap-3 text-[12px]">
                          <span className="text-apple-text-secondary">Actual</span>
                          {editing === plan.id ? (
                            <input
                              autoFocus
                              value={draft}
                              onChange={(e) => setDraft(e.target.value)}
                              onBlur={() => saveActual(plan.id)}
                              onKeyDown={(e) => { if (e.key === 'Enter') saveActual(plan.id); if (e.key === 'Escape') setEditing(null); }}
                              type="number" min="0" step="0.01"
                              className="w-24 text-[12px] border border-apple-blue rounded px-1.5 py-0.5 focus:outline-none bg-white/80"
                              placeholder="0.00"
                            />
                          ) : (
                            <button
                              onClick={() => { setEditing(plan.id); setDraft(actual?.toString() ?? ''); }}
                              className="px-2 py-0.5 rounded-btn bg-white/60 border border-white/50 hover:border-apple-blue/40 text-apple-text-primary shadow-glass-btn tabular-nums"
                            >
                              {actual != null ? money(actual) : 'Set'}
                            </button>
                          )}
                        </div>
                      </div>
                      {/* Bars */}
                      <div className="space-y-1.5">
                        {[
                          { label: 'Budget', val: plan.budget, color: 'bg-apple-text-secondary/40' },
                          { label: 'Estimated', val: estimated, color: overBudget ? 'bg-orange-400' : 'bg-apple-blue' },
                          ...(actual != null ? [{ label: 'Actual', val: actual, color: 'bg-green-500' }] : []),
                        ].map((bar) => (
                          <div key={bar.label} className="flex items-center gap-2">
                            <span className="w-16 text-[11px] text-apple-text-secondary">{bar.label}</span>
                            <div className="flex-1 h-3.5 rounded-full bg-black/5 overflow-hidden">
                              <div className={`h-full rounded-full ${bar.color}`} style={{ width: `${(bar.val / maxScale) * 100}%` }} />
                            </div>
                            <span className="w-16 text-right text-[11px] tabular-nums text-apple-text-primary">{money(bar.val)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
