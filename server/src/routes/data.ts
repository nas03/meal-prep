import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { asyncHandler, HttpError } from '../lib/http';

const router = Router();

interface SnapshotMeal { recipeName: string | null; recipeId: number | null }
interface SnapshotDay { dayNumber: number; lunch: SnapshotMeal | null; dinner: SnapshotMeal | null }
interface SnapshotPlan {
  budget: number; weeks: number; stores: string; startDate?: string | null;
  isHistory?: boolean; actualSpend?: number | null;
  groceries?: Array<{ name: string; store: string; quantity?: string | null; estimatedPrice: number }>;
  days?: SnapshotDay[];
}

// GET /api/export — a full JSON snapshot of the database for backup.
router.get('/export', asyncHandler(async (_req: Request, res: Response) => {
  const [recipes, pantry, profile, plans] = await Promise.all([
    prisma.recipe.findMany({ include: { ingredients: true }, orderBy: { name: 'asc' } }),
    prisma.pantryItem.findMany({ orderBy: { name: 'asc' } }),
    prisma.profile.findUnique({ where: { id: 1 } }),
    prisma.mealPlan.findMany({
      orderBy: { createdAt: 'asc' },
      include: {
        groceries: true,
        days: { orderBy: { dayNumber: 'asc' }, include: { lunch: true, dinner: true } },
      },
    }),
  ]);

  res.json({
    version: 1,
    exportedAt: new Date().toISOString(),
    recipes,
    pantry,
    profile: profile ?? null,
    plans: plans.map((p) => ({
      budget: p.budget,
      weeks: p.weeks,
      stores: p.stores,
      startDate: p.startDate,
      isHistory: p.isHistory,
      actualSpend: p.actualSpend,
      groceries: p.groceries.map((g) => ({
        name: g.name, store: g.store, quantity: g.quantity, estimatedPrice: g.estimatedPrice,
      })),
      days: p.days.map((d) => ({
        dayNumber: d.dayNumber,
        lunch: d.lunch ? { recipeName: d.lunch.name, recipeId: d.lunch.recipeId } : null,
        dinner: d.dinner ? { recipeName: d.dinner.name, recipeId: d.dinner.recipeId } : null,
      })),
    })),
  });
}));

// POST /api/import — restore/merge a snapshot. Additive by default; ?replace=true
// truncates everything first (full restore) inside one transaction.
router.post('/import', asyncHandler(async (req: Request, res: Response) => {
  const snapshot = req.body;
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) {
    throw new HttpError(400, 'snapshot object required');
  }
  const replace = req.query.replace === 'true';

  const result = await prisma.$transaction(async (tx) => {
    if (replace) {
      // mealPlan delete cascades to days + groceries; meals orphan safely afterwards.
      await tx.mealPlan.deleteMany();
      await tx.meal.deleteMany();
      await tx.recipe.deleteMany();
      await tx.pantryItem.deleteMany();
    }

    if (snapshot.profile) {
      await tx.profile.upsert({
        where: { id: 1 },
        create: { id: 1, ...snapshot.profile },
        update: { ...snapshot.profile },
      });
    }

    // Recipes upserted by name so an import is idempotent across runs.
    const recipeIdByName = new Map<string, number>();
    for (const r of snapshot.recipes ?? []) {
      const { ingredients, ...fields } = r;
      const saved = await tx.recipe.upsert({
        where: { name: r.name },
        update: { ...fields },
        create: {
          ...fields,
          ingredients: { create: (ingredients ?? []).map((i: { name: string; quantity: number; unit: string }) => ({ name: i.name, quantity: i.quantity, unit: i.unit })) },
        },
      });
      recipeIdByName.set(r.name, saved.id);
    }

    for (const p of snapshot.pantry ?? []) {
      await tx.pantryItem.create({ data: { name: p.name, category: p.category, quantity: p.quantity ?? null, unit: p.unit ?? null, leftover: p.leftover ?? null, alwaysStocked: p.alwaysStocked ?? false, expiryDate: p.expiryDate ? new Date(p.expiryDate) : null } });
    }

    let plansCreated = 0;
    for (const pl of snapshot.plans ?? []) {
      const plan = await tx.mealPlan.create({
        data: {
          budget: pl.budget, weeks: pl.weeks, stores: pl.stores,
          startDate: pl.startDate ? new Date(pl.startDate) : undefined,
          isHistory: pl.isHistory ?? false,
          actualSpend: pl.actualSpend ?? null,
          groceries: { create: (pl.groceries ?? []).map((g: { name: string; store: string; quantity?: string | null; estimatedPrice: number }) => ({ name: g.name, store: g.store, quantity: g.quantity ?? null, estimatedPrice: g.estimatedPrice })) },
        },
      });
      for (const d of pl.days ?? []) {
        const lunch = d.lunch ? await tx.meal.create({ data: { name: d.lunch.recipeName ?? '', recipeId: d.lunch.recipeId ?? recipeIdByName.get(d.lunch.recipeName ?? '') ?? null } }) : null;
        const dinner = d.dinner ? await tx.meal.create({ data: { name: d.dinner.recipeName ?? '', recipeId: d.dinner.recipeId ?? recipeIdByName.get(d.dinner.recipeName ?? '') ?? null } }) : null;
        await tx.day.create({ data: { planId: plan.id, dayNumber: d.dayNumber, lunchId: lunch?.id ?? null, dinnerId: dinner?.id ?? null } });
      }
      plansCreated++;
    }

    return {
      replaced: replace,
      recipes: (snapshot.recipes ?? []).length,
      pantry: (snapshot.pantry ?? []).length,
      plansCreated,
    };
  });

  res.json(result);
}));

export default router;
