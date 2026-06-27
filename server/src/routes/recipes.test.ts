import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';

vi.mock('../lib/prisma', () => ({
  default: {
    recipe: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  },
}));

import prisma from '../lib/prisma';

const app = createApp();

const mockRecipe = {
  id: 1,
  name: 'Chicken Rice Bowl',
  prepTime: 20,
  instructions: '1. Cook rice.',
  protein: 46,
  fiber: 8,
  carbs: 60,
  calories: 650,
  tags: 'high-protein,quick',
  ingredients: [{ id: 1, recipeId: 1, name: 'Chicken breast', quantity: 200, unit: 'g' }],
};

describe('GET /api/recipes', () => {
  it('returns all recipes with ingredients', async () => {
    vi.mocked(prisma.recipe.findMany).mockResolvedValue([mockRecipe] as any);
    const res = await request(app).get('/api/recipes');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].name).toBe('Chicken Rice Bowl');
  });
});

describe('GET /api/recipes/:id', () => {
  it('returns recipe with ingredients', async () => {
    vi.mocked(prisma.recipe.findUnique).mockResolvedValue(mockRecipe as any);
    const res = await request(app).get('/api/recipes/1');
    expect(res.status).toBe(200);
    expect(res.body.ingredients).toHaveLength(1);
  });

  it('returns 404 for unknown recipe', async () => {
    vi.mocked(prisma.recipe.findUnique).mockResolvedValue(null);
    const res = await request(app).get('/api/recipes/999');
    expect(res.status).toBe(404);
  });
});

describe('POST /api/recipes', () => {
  it('maps a duplicate name (Prisma P2002) to 409 instead of hanging', async () => {
    vi.mocked(prisma.recipe.create).mockRejectedValue(
      Object.assign(new Error('Unique constraint failed'), { code: 'P2002', meta: { target: ['name'] } })
    );
    const res = await request(app).post('/api/recipes').send({ name: 'Tuna Pasta', instructions: 'x' });
    expect(res.status).toBe(409);
  });
});
