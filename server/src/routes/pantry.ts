import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { asyncHandler, HttpError, parseId } from '../lib/http';

const router = Router();

/** Parse a date string, or throw 400 if it's present but invalid. */
function parseDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const d = new Date(value as string);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, `Invalid date: "${value}"`);
  return d;
}

router.get('/', asyncHandler(async (_req: Request, res: Response) => {
  const items = await prisma.pantryItem.findMany({
    orderBy: [{ alwaysStocked: 'desc' }, { name: 'asc' }],
  });
  res.json(items);
}));

// POST /api/pantry/consume — decrement pantry stock after cooking a recipe.
// Body: { items: [{ name, quantity, unit }] }. Matches pantry items by name
// (case-insensitive substring); decrements quantity when units align, else
// records what was used in `leftover`. Always-stocked items are never reduced.
// All writes run in one transaction so a mid-loop failure leaves no partial state.
router.post('/consume', asyncHandler(async (req: Request, res: Response) => {
  const { items } = req.body as { items?: Array<{ name?: unknown; quantity?: unknown; unit?: unknown }> };
  if (!Array.isArray(items)) throw new HttpError(400, 'items must be an array');

  const result = await prisma.$transaction(async (tx) => {
    const pantry = await tx.pantryItem.findMany();
    const updated: string[] = [];
    const skipped: string[] = [];

    for (const ing of items) {
      const name = typeof ing.name === 'string' ? ing.name.trim() : '';
      const needle = name.toLowerCase();
      if (!needle) continue;
      const quantity = typeof ing.quantity === 'number' ? ing.quantity : 0;
      const unit = typeof ing.unit === 'string' ? ing.unit : '';

      // Match by bidirectional name overlap, then pick the TIGHTEST match so a
      // short ingredient ("rice") decrements "Rice" rather than "Rice flour".
      const match = pantry
        .filter((p) => !p.alwaysStocked &&
          (p.name.toLowerCase().includes(needle) || needle.includes(p.name.toLowerCase())))
        .sort((a, b) => Math.abs(a.name.length - name.length) - Math.abs(b.name.length - name.length))[0];
      if (!match) { skipped.push(name); continue; }

      const unitsMatch = (match.unit ?? '').toLowerCase() === unit.toLowerCase();
      if (match.quantity != null && unitsMatch) {
        const next = Math.max(0, match.quantity - quantity);
        await tx.pantryItem.update({ where: { id: match.id }, data: { quantity: next } });
        match.quantity = next; // reflect locally for duplicate ingredients
        updated.push(`${match.name} → ${next}${match.unit ?? ''}`);
      } else {
        const note = `used ${quantity}${unit} (${new Date().toLocaleDateString('en-AU')})`;
        await tx.pantryItem.update({ where: { id: match.id }, data: { leftover: note } });
        updated.push(`${match.name} → ${note}`);
      }
    }
    return { updated, skipped };
  });

  res.json(result);
}));

router.post('/', asyncHandler(async (req: Request, res: Response) => {
  const { name, category, quantity, unit, leftover, alwaysStocked, expiryDate } = req.body;
  if (!name || !category) {
    throw new HttpError(400, 'name and category are required');
  }
  const item = await prisma.pantryItem.create({
    data: {
      name,
      category,
      quantity: quantity ?? null,
      unit: unit ?? null,
      leftover: leftover ?? null,
      alwaysStocked: alwaysStocked ?? false,
      expiryDate: parseDate(expiryDate),
    },
  });
  res.status(201).json(item);
}));

router.put('/:id', asyncHandler(async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  const { name, category, quantity, unit, leftover, alwaysStocked, expiryDate } = req.body;
  // A missing id surfaces as Prisma P2025 → mapped to 404 by the error handler.
  const item = await prisma.pantryItem.update({
    where: { id },
    data: {
      ...(name !== undefined && { name }),
      ...(category !== undefined && { category }),
      ...(quantity !== undefined && { quantity }),
      ...(unit !== undefined && { unit }),
      ...(leftover !== undefined && { leftover: leftover ?? null }),
      ...(alwaysStocked !== undefined && { alwaysStocked }),
      ...(expiryDate !== undefined && { expiryDate: parseDate(expiryDate) }),
    },
  });
  res.json(item);
}));

router.delete('/:id', asyncHandler(async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  // Idempotent delete — succeed even if the record is already gone, so unchecking
  // a grocery item whose pantry entry was removed never errors.
  await prisma.pantryItem.deleteMany({ where: { id } });
  res.status(204).send();
}));

export default router;
