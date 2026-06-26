import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';

const router = Router();

router.get('/', async (_req: Request, res: Response) => {
  const items = await prisma.pantryItem.findMany({
    orderBy: [{ alwaysStocked: 'desc' }, { name: 'asc' }],
  });
  res.json(items);
});

router.post('/', async (req: Request, res: Response) => {
  const { name, category, quantity, unit, alwaysStocked, expiryDate } = req.body;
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
      alwaysStocked: alwaysStocked ?? false,
      expiryDate: expiryDate ? new Date(expiryDate) : null,
    },
  });
  res.status(201).json(item);
});

router.put('/:id', async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  const { name, category, quantity, unit, alwaysStocked, expiryDate } = req.body;
  const item = await prisma.pantryItem.update({
    where: { id },
    data: {
      ...(name !== undefined && { name }),
      ...(category !== undefined && { category }),
      ...(quantity !== undefined && { quantity }),
      ...(unit !== undefined && { unit }),
      ...(alwaysStocked !== undefined && { alwaysStocked }),
      ...(expiryDate !== undefined && { expiryDate: expiryDate ? new Date(expiryDate) : null }),
    },
  });
  res.json(item);
});

router.delete('/:id', async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  await prisma.pantryItem.delete({ where: { id } });
  res.status(204).send();
});

export default router;
