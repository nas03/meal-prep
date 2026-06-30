import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';

vi.mock('../lib/prisma', () => ({
  default: {
    mealPlan: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    recipe: {
      upsert: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    meal: {
      create: vi.fn(),
      update: vi.fn(),
    },
    day: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    groceryItem: {
      findUnique: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

import prisma from '../lib/prisma';

const app = createApp();

const validBody = {
  budget: 200,
  weeks: 2,
  stores: ['coles', 'woolworths'],
  pantryItems: ['rice', 'oil'],
  plan: {
    groceryList: [
      { item: 'Chicken breast 1kg', store: 'coles', estimatedPrice: 14.0 },
    ],
    days: [
      {
        day: 1,
        lunch: { recipeName: 'Chicken Rice Bowl', recipeId: null },
        dinner: { recipeName: 'Tuna Pasta', recipeId: null },
      },
    ],
    recipes: [
      {
        name: 'Chicken Rice Bowl',
        prepTime: 20,
        instructions: '1. Cook rice. 2. Pan-fry chicken.',
        ingredients: [{ name: 'Chicken breast', quantity: 200, unit: 'g' }],
        protein: 46, fiber: 8, carbs: 60, calories: 650,
        tags: ['high-protein', 'quick'],
      },
      {
        name: 'Tuna Pasta',
        prepTime: 15,
        instructions: '1. Boil pasta. 2. Mix tuna.',
        ingredients: [{ name: 'Pasta', quantity: 100, unit: 'g' }],
        protein: 30, fiber: 4, carbs: 55, calories: 500,
        tags: ['quick'],
      },
    ],
  },
};

describe('POST /api/meal-plan', () => {
  beforeEach(() => {
    vi.mocked(prisma.$transaction).mockImplementation((async (fn: any) => fn(prisma)) as any);
    let recipeIdCounter = 1;
    vi.mocked(prisma.recipe.upsert).mockImplementation((async ({ create }: any) => ({
      id: recipeIdCounter++,
      ...create,
    })) as any);
    vi.mocked(prisma.meal.create).mockImplementation((async ({ data }: any) => ({
      id: Math.floor(Math.random() * 1000),
      ...data,
    })) as any);
    vi.mocked(prisma.day.create).mockResolvedValue({} as any);
    vi.mocked(prisma.mealPlan.create).mockResolvedValue({
      id: 1,
      budget: 200,
      weeks: 2,
      stores: 'coles,woolworths',
      createdAt: new Date(),
    } as any);
  });

  it('returns planId, recipesCreated, daysCreated on valid input', async () => {
    const res = await request(app).post('/api/meal-plan').send(validBody);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      planId: 1,
      recipesCreated: 2,
      daysCreated: 1,
    });
  });

  it('returns 400 when plan is missing', async () => {
    const res = await request(app).post('/api/meal-plan').send({ budget: 200, weeks: 2 });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/meal-plans', () => {
  it('returns list of plans ordered by createdAt desc', async () => {
    vi.mocked(prisma.mealPlan.findMany).mockResolvedValue([
      { id: 1, budget: 200, weeks: 2, stores: 'coles', createdAt: new Date() } as any,
    ]);
    const res = await request(app).get('/api/meal-plans');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].id).toBe(1);
  });
});

describe('GET /api/meal-plans/:id', () => {
  it('returns the plan with days and groceries', async () => {
    vi.mocked(prisma.mealPlan.findUnique).mockResolvedValue({
      id: 1, budget: 200, weeks: 2, stores: 'coles', createdAt: new Date(),
      days: [], groceries: [],
    } as any);
    const res = await request(app).get('/api/meal-plans/1');
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(1);
  });

  it('returns 404 for unknown plan', async () => {
    vi.mocked(prisma.mealPlan.findUnique).mockResolvedValue(null);
    const res = await request(app).get('/api/meal-plans/999');
    expect(res.status).toBe(404);
  });
});

describe('POST /api/meal-plans/:id/swap-meals', () => {
  beforeEach(() => {
    vi.mocked(prisma.$transaction).mockImplementation((async (fn: any) => fn(prisma)) as any);
  });

  it('returns 404 when a day belongs to a different plan', async () => {
    // fromDay is on plan 99, but the route is for plan 1 → must be rejected.
    vi.mocked(prisma.day.findUnique)
      .mockResolvedValueOnce({ id: 1, planId: 99, lunchId: 10, dinnerId: 11 } as any)
      .mockResolvedValueOnce({ id: 2, planId: 1, lunchId: 12, dinnerId: 13 } as any);
    const res = await request(app).post('/api/meal-plans/1/swap-meals').send({
      fromDayId: 1, fromSlot: 'lunch', toDayId: 2, toSlot: 'dinner',
    });
    expect(res.status).toBe(404);
  });

  it('swaps meals when both days belong to the plan', async () => {
    vi.mocked(prisma.day.findUnique)
      .mockResolvedValueOnce({ id: 1, planId: 1, lunchId: 10, dinnerId: 11 } as any)
      .mockResolvedValueOnce({ id: 2, planId: 1, lunchId: 12, dinnerId: 13 } as any);
    vi.mocked(prisma.day.update).mockResolvedValue({} as any);
    const res = await request(app).post('/api/meal-plans/1/swap-meals').send({
      fromDayId: 1, fromSlot: 'lunch', toDayId: 2, toSlot: 'dinner',
    });
    expect(res.status).toBe(204);
  });
});

describe('POST /api/meal-plans/:id/restore', () => {
  beforeEach(() => {
    vi.mocked(prisma.$transaction).mockImplementation((async (fn: any) => fn(prisma)) as any);
  });

  it('archives every other active plan so only one stays active', async () => {
    vi.mocked(prisma.mealPlan.findUnique).mockResolvedValue({ id: 5, isHistory: true } as any);
    const updateMany = vi.mocked(prisma.mealPlan.updateMany);
    updateMany.mockResolvedValue({ count: 2 });
    vi.mocked(prisma.mealPlan.update).mockResolvedValue({ id: 5, isHistory: false } as any);

    const res = await request(app).post('/api/meal-plans/5/restore');

    expect(res.status).toBe(200);
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { isHistory: false }, data: { isHistory: true } })
    );
  });

  it('returns 404 when the plan does not exist', async () => {
    vi.mocked(prisma.mealPlan.findUnique).mockResolvedValue(null);
    const res = await request(app).post('/api/meal-plans/999/restore');
    expect(res.status).toBe(404);
  });
});

describe('PUT /api/meal-plans/:id/groceries/:itemId', () => {
  it('returns 404 when the item belongs to a different plan', async () => {
    vi.mocked(prisma.groceryItem.findUnique).mockResolvedValue({ id: 9, planId: 77 } as any);
    const res = await request(app).put('/api/meal-plans/1/groceries/9').send({ name: 'x' });
    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/meal-plans/:id/groceries/:itemId', () => {
  it('returns 404 when the item belongs to a different plan', async () => {
    vi.mocked(prisma.groceryItem.findUnique).mockResolvedValue({ id: 9, planId: 77 } as any);
    const res = await request(app).delete('/api/meal-plans/1/groceries/9');
    expect(res.status).toBe(404);
  });

  it('stays idempotent (204) when the item is already gone', async () => {
    vi.mocked(prisma.groceryItem.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.groceryItem.deleteMany).mockResolvedValue({ count: 0 });
    const res = await request(app).delete('/api/meal-plans/1/groceries/9');
    expect(res.status).toBe(204);
  });
});

describe('PATCH /api/meal-plans/:id/day/:dayNumber/slot/:slot', () => {
  beforeEach(() => {
    vi.mocked(prisma.$transaction).mockImplementation((async (fn: any) => fn(prisma)) as any);
  });

  it('returns 400 for an invalid slot', async () => {
    const res = await request(app).patch('/api/meal-plans/1/day/1/slot/snack').send({ recipeName: 'X' });
    expect(res.status).toBe(400);
  });

  it('sets the slot to an existing recipe looked up by name', async () => {
    vi.mocked(prisma.day.findFirst).mockResolvedValue({ id: 7, planId: 1, dayNumber: 1, lunchId: 10, dinnerId: 11 } as any);
    vi.mocked(prisma.recipe.findUnique).mockResolvedValue({ id: 99 } as any);
    vi.mocked(prisma.meal.update).mockResolvedValue({} as any);
    const res = await request(app).patch('/api/meal-plans/1/day/1/slot/lunch').send({ recipeName: 'Tuna Pasta' });
    expect(res.status).toBe(200);
    expect(prisma.meal.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 10 }, data: expect.objectContaining({ name: 'Tuna Pasta', recipeId: 99 }),
    }));
  });

  it('creates the recipe when a full payload is given and it does not exist', async () => {
    vi.mocked(prisma.day.findFirst).mockResolvedValue({ id: 7, planId: 1, dayNumber: 1, lunchId: 10, dinnerId: 11 } as any);
    vi.mocked(prisma.recipe.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.recipe.create).mockResolvedValue({ id: 55 } as any);
    vi.mocked(prisma.meal.update).mockResolvedValue({} as any);
    const res = await request(app).patch('/api/meal-plans/1/day/1/slot/dinner').send({
      recipeName: 'Veggie Bowl',
      recipe: { name: 'Veggie Bowl', prepTime: 15, instructions: 'cook', ingredients: [], protein: 10, fiber: 8, carbs: 40, calories: 400, tags: ['veg'] },
    });
    expect(res.status).toBe(200);
    expect(prisma.recipe.create).toHaveBeenCalled();
    expect(prisma.meal.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 11 }, data: expect.objectContaining({ recipeId: 55 }) }));
  });

  it('404 when the day does not exist', async () => {
    vi.mocked(prisma.day.findFirst).mockResolvedValue(null);
    const res = await request(app).patch('/api/meal-plans/1/day/9/slot/lunch').send({ recipeName: 'X' });
    expect(res.status).toBe(404);
  });
});
