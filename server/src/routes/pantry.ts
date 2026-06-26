import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';

const router = Router();

// Prisma throws P2025 when a where-targeted record doesn't exist.
function isRecordNotFound(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === 'P2025';
}

router.get('/', async (_req: Request, res: Response) => {
  const items = await prisma.pantryItem.findMany({
    orderBy: [{ alwaysStocked: 'desc' }, { name: 'asc' }],
  });
  res.json(items);
});

router.post('/', async (req: Request, res: Response) => {
  const { name, category, quantity, unit, leftover, alwaysStocked, expiryDate } = req.body;
  if (!name || !category) {
    res.status(400).json({ error: 'name and category are required' });
    return;
  }
  const item = await prisma.pantryItem.create({
    data: {
      name,
      category,
      quantity: quantity ?? null,
      unit: unit ?? null,
      leftover: leftover ?? null,
      alwaysStocked: alwaysStocked ?? false,
      expiryDate: expiryDate ? new Date(expiryDate) : null,
    },
  });
  res.status(201).json(item);
});

router.put('/:id', async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  const { name, category, quantity, unit, leftover, alwaysStocked, expiryDate } = req.body;
  try {
    const item = await prisma.pantryItem.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(category !== undefined && { category }),
        ...(quantity !== undefined && { quantity }),
        ...(unit !== undefined && { unit }),
        ...(leftover !== undefined && { leftover: leftover ?? null }),
        ...(alwaysStocked !== undefined && { alwaysStocked }),
        ...(expiryDate !== undefined && { expiryDate: expiryDate ? new Date(expiryDate) : null }),
      },
    });
    res.json(item);
  } catch (err) {
    if (isRecordNotFound(err)) {
      res.status(404).json({ error: 'Pantry item not found' });
      return;
    }
    throw err;
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  // Idempotent delete — succeed even if the record is already gone (P2025),
  // so unchecking a grocery item whose pantry entry was removed never errors.
  try {
    await prisma.pantryItem.delete({ where: { id } });
  } catch (err) {
    if (!isRecordNotFound(err)) throw err;
  }
  res.status(204).send();
});

export default router;
