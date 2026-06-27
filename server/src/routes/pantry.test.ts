import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';

vi.mock('../lib/prisma', () => ({
  default: {
    pantryItem: {
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
}));

import prisma from '../lib/prisma';

const app = createApp();

const mockItem = {
  id: 1,
  name: 'Rice',
  category: 'Staples',
  quantity: 2,
  unit: 'kg',
  leftover: null,
  alwaysStocked: false,
  expiryDate: null,
  updatedAt: new Date(),
};

describe('GET /api/pantry', () => {
  it('returns all pantry items', async () => {
    vi.mocked(prisma.pantryItem.findMany).mockResolvedValue([mockItem]);
    const res = await request(app).get('/api/pantry');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].name).toBe('Rice');
  });
});

describe('POST /api/pantry', () => {
  it('creates a pantry item', async () => {
    vi.mocked(prisma.pantryItem.create).mockResolvedValue(mockItem);
    const res = await request(app)
      .post('/api/pantry')
      .send({ name: 'Rice', category: 'Staples', quantity: 2, unit: 'kg' });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Rice');
  });

  it('returns 400 when name is missing', async () => {
    const res = await request(app).post('/api/pantry').send({ category: 'Staples' });
    expect(res.status).toBe(400);
  });

  it('returns 400 when category is missing', async () => {
    const res = await request(app).post('/api/pantry').send({ name: 'Rice' });
    expect(res.status).toBe(400);
  });
});

describe('PUT /api/pantry/:id', () => {
  it('updates a pantry item', async () => {
    vi.mocked(prisma.pantryItem.update).mockResolvedValue({ ...mockItem, quantity: 5 });
    const res = await request(app).put('/api/pantry/1').send({ quantity: 5 });
    expect(res.status).toBe(200);
    expect(res.body.quantity).toBe(5);
  });

  it('returns 400 for a non-numeric id (does not hang)', async () => {
    const res = await request(app).put('/api/pantry/abc').send({ quantity: 5 });
    expect(res.status).toBe(400);
  });

  it('maps a Prisma P2025 (missing record) to 404 instead of hanging', async () => {
    vi.mocked(prisma.pantryItem.update).mockRejectedValue(
      Object.assign(new Error('Record to update not found'), { code: 'P2025' })
    );
    const res = await request(app).put('/api/pantry/999').send({ quantity: 5 });
    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/pantry/:id', () => {
  it('deletes a pantry item (idempotent)', async () => {
    vi.mocked(prisma.pantryItem.deleteMany).mockResolvedValue({ count: 1 });
    const res = await request(app).delete('/api/pantry/1');
    expect(res.status).toBe(204);
  });
});
