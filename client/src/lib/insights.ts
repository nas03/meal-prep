import type { MealPlan, Day } from '../api/client';
import { sumTotals } from './pricing';

type MealLike = { name: string; recipe?: { protein?: number } | null };

/** Rank recipes by how often they appear (lunch+dinner) across all plan days. */
export function mostCookedRecipes(
  plans: MealPlan[],
  limit = 5
): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const p of plans) {
    for (const d of p.days as Day[]) {
      for (const slot of [d.lunch, d.dinner] as const) {
        const m = slot as MealLike | null;
        if (m?.name) counts.set(m.name, (counts.get(m.name) ?? 0) + 1);
      }
    }
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/** Share of plan-days whose lunch+dinner protein meets the daily target. */
export function proteinTargetMet(
  plans: MealPlan[],
  dailyProtein: number | null | undefined
): { met: number; total: number; pct: number } {
  let met = 0;
  let total = 0;
  for (const p of plans) {
    for (const d of p.days as Day[]) {
      const lunch = (d.lunch as MealLike | null)?.recipe?.protein ?? 0;
      const dinner = (d.dinner as MealLike | null)?.recipe?.protein ?? 0;
      total++;
      if (dailyProtein != null && lunch + dinner >= dailyProtein) met++;
    }
  }
  return { met, total, pct: total ? Math.round((met / total) * 100) : 0 };
}

/** Estimated/actual/budget spend grouped by YYYY-MM (createdAt), ascending. */
export function monthlySpend(
  plans: MealPlan[]
): { month: string; estimated: number; actual: number | null; budget: number }[] {
  const byMonth = new Map<string, { estimated: number; actual: number | null; budget: number }>();
  for (const p of plans) {
    const month = new Date(p.createdAt).toISOString().slice(0, 7);
    const row = byMonth.get(month) ?? { estimated: 0, actual: null, budget: 0 };
    row.estimated += sumTotals(p.groceries);
    row.budget += p.budget;
    if (p.actualSpend != null) row.actual = (row.actual ?? 0) + p.actualSpend;
    byMonth.set(month, row);
  }
  return [...byMonth.entries()]
    .map(([month, r]) => ({ month, ...r }))
    .sort((a, b) => a.month.localeCompare(b.month));
}
