import { describe, it, expect } from 'vitest';
import { mostCookedRecipes, proteinTargetMet, monthlySpend } from './insights';
import type { MealPlan } from '../api/client';

const plan = (over: Partial<MealPlan>): MealPlan =>
  ({
    id: 1,
    budget: 180,
    weeks: 1,
    stores: 'coles',
    startDate: null,
    isHistory: false,
    actualSpend: null,
    createdAt: '2026-06-03T00:00:00Z',
    days: [],
    groceries: [],
    ...over,
  }) as MealPlan;

const meal = (name: string, protein: number) =>
  ({ id: 1, name, recipeId: 1, recipe: { id: 1, name, protein, fiber: 0, carbs: 0, calories: 0 } }) as never;
const day = (lunch: ReturnType<typeof meal> | null, dinner: ReturnType<typeof meal> | null) =>
  ({ id: 1, dayNumber: 1, lunch, dinner }) as never;

describe('mostCookedRecipes', () => {
  it('counts recipe occurrences across lunch+dinner of every day, ranked desc', () => {
    const p = plan({
      days: [
        day(meal('Tuna pasta', 30), meal('Salmon bowl', 40)),
        day(meal('Tuna pasta', 30), meal('Tuna pasta', 30)),
      ],
    });
    expect(mostCookedRecipes([p], 10)).toEqual([
      { name: 'Tuna pasta', count: 3 },
      { name: 'Salmon bowl', count: 1 },
    ]);
  });

  it('respects the limit', () => {
    const p = plan({ days: [day(meal('A', 1), meal('B', 1)), day(meal('C', 1), null)] });
    expect(mostCookedRecipes([p], 2)).toHaveLength(2);
  });
});

describe('proteinTargetMet', () => {
  it('counts days where lunch+dinner protein meets the daily target', () => {
    const p = plan({
      days: [day(meal('a', 30), meal('b', 40)), day(meal('c', 10), meal('d', 10))],
    });
    // day1: 70 >= 70 met; day2: 20 < 70 not
    expect(proteinTargetMet([p], 70)).toEqual({ met: 1, total: 2, pct: 50 });
  });

  it('returns pct 0 with no target', () => {
    const p = plan({ days: [day(meal('a', 30), null)] });
    expect(proteinTargetMet([p], null).pct).toBe(0);
  });
});

describe('monthlySpend', () => {
  it('groups estimated/actual/budget by YYYY-MM, ordered ascending', () => {
    const a = plan({
      id: 1,
      budget: 180,
      actualSpend: 100,
      createdAt: '2026-06-03T00:00:00Z',
      groceries: [{ estimatedPrice: 50, quantity: '2' }] as never,
    });
    const b = plan({
      id: 2,
      budget: 200,
      actualSpend: null,
      createdAt: '2026-05-10T00:00:00Z',
      groceries: [{ estimatedPrice: 30, quantity: null }] as never,
    });
    const rows = monthlySpend([a, b]);
    expect(rows.map((r) => r.month)).toEqual(['2026-05', '2026-06']);
    expect(rows[1]).toEqual({ month: '2026-06', estimated: 100, actual: 100, budget: 180 });
    expect(rows[0].actual).toBeNull();
  });
});
