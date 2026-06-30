import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';

vi.mock('../lib/prisma', () => ({
  default: {
    mealPlan: { findMany: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
    recipe: { findMany: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() },
    meal: { create: vi.fn(), deleteMany: vi.fn() },
    day: { create: vi.fn() },
    groceryItem: { create: vi.fn() },
    pantryItem: { findMany: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
    profile: { findUnique: vi.fn(), upsert: vi.fn() },
    $transaction: vi.fn(),
  },
}));

import prisma from '../lib/prisma';

const app = createApp();

beforeEach(() => vi.clearAllMocks());

describe('GET /api/export', () => {
  it('returns a shaped snapshot of the whole database', async () => {
    vi.mocked(prisma.recipe.findMany).mockResolvedValue([
      { id: 1, name: 'Tuna Pasta', ingredients: [{ id: 9, recipeId: 1, name: 'Pasta', quantity: 100, unit: 'g' }] } as any,
    ]);
    vi.mocked(prisma.pantryItem.findMany).mockResolvedValue([{ id: 1, name: 'Rice', category: 'Staples' } as any]);
    vi.mocked(prisma.profile.findUnique).mockResolvedValue({ id: 1, dailyCalories: 2200 } as any);
    vi.mocked(prisma.mealPlan.findMany).mockResolvedValue([
      {
        id: 1, budget: 180, weeks: 1, stores: 'coles', startDate: null, isHistory: false, actualSpend: null,
        createdAt: new Date('2026-06-28'),
        groceries: [{ id: 2, name: 'Chicken', store: 'coles', quantity: '2', estimatedPrice: 10 }],
        days: [{ id: 3, dayNumber: 1, lunch: { id: 4, name: 'Lunch recipe', recipeId: 1 }, dinner: { id: 5, name: 'Dinner recipe', recipeId: null } }],
      } as any,
    ]);

    const res = await request(app).get('/api/export');

    expect(res.status).toBe(200);
    expect(res.body.version).toBe(1);
    expect(res.body.recipes[0].name).toBe('Tuna Pasta');
    expect(res.body.pantry[0].name).toBe('Rice');
    expect(res.body.profile.dailyCalories).toBe(2200);
    expect(res.body.plans[0]).toMatchObject({
      budget: 180,
      groceries: [{ name: 'Chicken', store: 'coles', quantity: '2', estimatedPrice: 10 }],
      days: [{ dayNumber: 1, lunch: { recipeName: 'Lunch recipe', recipeId: 1 }, dinner: { recipeName: 'Dinner recipe', recipeId: null } }],
    });
  });
});

describe('POST /api/import', () => {
  beforeEach(() => {
    vi.mocked(prisma.$transaction).mockImplementation((async (fn: any) => fn(prisma)) as any);
    vi.mocked(prisma.profile.upsert).mockResolvedValue({ id: 1 } as any);
    vi.mocked(prisma.recipe.upsert).mockResolvedValue({ id: 1, name: 'R' } as any);
    vi.mocked(prisma.pantryItem.create).mockResolvedValue({ id: 1 } as any);
    vi.mocked(prisma.mealPlan.create).mockResolvedValue({ id: 1 } as any);
    vi.mocked(prisma.meal.create).mockImplementation((async ({ data }: any) => ({ id: 1, ...data })) as any);
    vi.mocked(prisma.day.create).mockResolvedValue({} as any);
  });

  it('rejects a non-object body with 400', async () => {
    const res = await request(app).post('/api/import').send([1, 2, 3]);
    expect(res.status).toBe(400);
  });

  it('truncates first when replace=true', async () => {
    const delPlans = vi.mocked(prisma.mealPlan.deleteMany);
    delPlans.mockResolvedValue({ count: 0 });
    const res = await request(app)
      .post('/api/import?replace=true')
      .send({ recipes: [], pantry: [], plans: [], profile: null });

    expect(res.status).toBe(200);
    expect(delPlans).toHaveBeenCalled();
  });

  it('additively rebuilds plans without truncating', async () => {
    const delPlans = vi.mocked(prisma.mealPlan.deleteMany);
    const createPlan = vi.mocked(prisma.mealPlan.create);
    createPlan.mockResolvedValue({ id: 7 } as any);

    const res = await request(app)
      .post('/api/import')
      .send({
        profile: { dailyCalories: 2000 },
        recipes: [{ name: 'R', ingredients: [] }],
        pantry: [{ name: 'Rice', category: 'Staples' }],
        plans: [{ budget: 100, weeks: 1, stores: 'coles', groceries: [], days: [] }],
      });

    expect(res.status).toBe(200);
    expect(delPlans).not.toHaveBeenCalled();
    expect(createPlan).toHaveBeenCalled();
    expect(prisma.profile.upsert).toHaveBeenCalled();
    expect(prisma.recipe.upsert).toHaveBeenCalled();
    expect(prisma.pantryItem.create).toHaveBeenCalled();
  });
});
