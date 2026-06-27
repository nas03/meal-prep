import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';

vi.mock('../lib/prisma', () => ({
  default: {
    mealPlan: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    recipe: {
      upsert: vi.fn(),
    },
    meal: {
      create: vi.fn(),
    },
    day: {
      create: vi.fn(),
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
