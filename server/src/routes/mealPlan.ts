import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { asyncHandler, HttpError, parseId } from '../lib/http';

const router = Router();

interface GroceryInput {
  item: string;
  store: string;
  quantity?: string;
  estimatedPrice: number;
}

interface DayInput {
  day: number;
  lunch: { recipeName: string; recipeId: number | null };
  dinner: { recipeName: string; recipeId: number | null };
}

interface RecipeInput {
  name: string;
  prepTime: number;
  instructions: string;
  ingredients: Array<{ name: string; quantity: number; unit: string }>;
  protein: number;
  fiber: number;
  carbs: number;
  calories: number;
  tags: string[];
}

const PLAN_SELECT = { id: true, budget: true, weeks: true, stores: true, startDate: true, isHistory: true, actualSpend: true, createdAt: true } as const;

/** Parse a date string, or throw 400 if it's present but invalid. */
function parseDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const d = new Date(value as string);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, `Invalid date: "${value}"`);
  return d;
}

// POST /meal-plan — create a new plan (used by MCP push_meal_plan / generate_meal_plan)
router.post('/meal-plan', asyncHandler(async (req: Request, res: Response) => {
  const { budget, weeks, stores, startDate, plan } = req.body;

  if (typeof budget !== 'number' || typeof weeks !== 'number' || !Array.isArray(stores)) {
    throw new HttpError(400, 'budget (number), weeks (number), and stores (array) are required');
  }
  if (!plan || !plan.groceryList || !plan.days || !plan.recipes) {
    throw new HttpError(400, 'plan.groceryList, plan.days, and plan.recipes are required');
  }
  const start = parseDate(startDate);

  const result = await prisma.$transaction(async (tx) => {
    const recipeMap = new Map<string, number>();
    for (const r of plan.recipes as RecipeInput[]) {
      const recipe = await tx.recipe.upsert({
        where: { name: r.name },
        update: {
          prepTime: r.prepTime,
          instructions: r.instructions,
          protein: r.protein,
          fiber: r.fiber,
          carbs: r.carbs,
          calories: r.calories,
          tags: r.tags.join(','),
        },
        create: {
          name: r.name,
          prepTime: r.prepTime,
          instructions: r.instructions,
          protein: r.protein,
          fiber: r.fiber,
          carbs: r.carbs,
          calories: r.calories,
          tags: r.tags.join(','),
          ingredients: { create: r.ingredients.map((ing) => ({ name: ing.name, quantity: ing.quantity, unit: ing.unit })) },
        },
      });
      recipeMap.set(r.name, recipe.id);
    }

    const mealPlan = await tx.mealPlan.create({
      data: {
        budget,
        weeks,
        stores: (stores as string[]).join(','),
        ...(start && { startDate: start }),
        groceries: {
          create: (plan.groceryList as GroceryInput[]).map((g) => ({
            name: g.item,
            store: g.store,
            quantity: g.quantity ?? null,
            estimatedPrice: g.estimatedPrice,
          })),
        },
      },
    });

    for (const d of plan.days as DayInput[]) {
      const lunchRecipeId = recipeMap.get(d.lunch.recipeName) ?? null;
      const dinnerRecipeId = recipeMap.get(d.dinner.recipeName) ?? null;
      const lunch = await tx.meal.create({ data: { name: d.lunch.recipeName, recipeId: lunchRecipeId } });
      const dinner = await tx.meal.create({ data: { name: d.dinner.recipeName, recipeId: dinnerRecipeId } });
      await tx.day.create({ data: { planId: mealPlan.id, dayNumber: d.day, lunchId: lunch.id, dinnerId: dinner.id } });
    }

    return { planId: mealPlan.id, recipesCreated: plan.recipes.length, daysCreated: plan.days.length };
  });

  res.status(201).json(result);
}));

// PATCH /meal-plans/:id — update budget/weeks/stores/startDate
router.patch('/meal-plans/:id', asyncHandler(async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  const { budget, weeks, stores, startDate, actualSpend } = req.body;
  if (budget === undefined && weeks === undefined && stores === undefined && startDate === undefined && actualSpend === undefined) {
    throw new HttpError(400, 'At least one field is required');
  }
  const plan = await prisma.mealPlan.update({
    where: { id },
    data: {
      ...(budget !== undefined && { budget }),
      ...(weeks !== undefined && { weeks }),
      ...(stores !== undefined && { stores: Array.isArray(stores) ? stores.join(',') : stores }),
      ...(startDate !== undefined && { startDate: parseDate(startDate) }),
      ...(actualSpend !== undefined && { actualSpend: actualSpend ?? null }),
    },
    select: PLAN_SELECT,
  });
  res.json(plan);
}));

// POST /meal-plans/:id/swap-meals — swap two meal slots (drag-and-drop reschedule)
// Body: { fromDayId, fromSlot: 'lunch'|'dinner', toDayId, toSlot: 'lunch'|'dinner' }
router.post('/meal-plans/:id/swap-meals', asyncHandler(async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  const { fromDayId, fromSlot, toDayId, toSlot } = req.body as {
    fromDayId: number; fromSlot: 'lunch' | 'dinner'; toDayId: number; toSlot: 'lunch' | 'dinner';
  };
  if (!Number.isInteger(fromDayId) || !Number.isInteger(toDayId) ||
      !['lunch', 'dinner'].includes(fromSlot) || !['lunch', 'dinner'].includes(toSlot)) {
    throw new HttpError(400, 'fromDayId, toDayId (integers) and fromSlot, toSlot ("lunch"|"dinner") are required');
  }
  const slotData = (s: 'lunch' | 'dinner', mealId: number | null) =>
    s === 'lunch' ? { lunchId: mealId } : { dinnerId: mealId };

  await prisma.$transaction(async (tx) => {
    const [fromDay, toDay] = await Promise.all([
      tx.day.findUnique({ where: { id: fromDayId } }),
      tx.day.findUnique({ where: { id: toDayId } }),
    ]);
    if (!fromDay || !toDay) throw new HttpError(404, 'Day not found');
    // Both days must belong to the plan in the URL — never swap across plans.
    if (fromDay.planId !== id || toDay.planId !== id) throw new HttpError(404, 'Day not found');

    const fromMealId = fromSlot === 'lunch' ? fromDay.lunchId : fromDay.dinnerId;
    const toMealId = toSlot === 'lunch' ? toDay.lunchId : toDay.dinnerId;
    if (fromDayId === toDayId && fromSlot === toSlot) return; // no-op

    // Clear both slots first so the unique constraint on lunchId/dinnerId can't collide mid-swap.
    await tx.day.update({ where: { id: fromDayId }, data: slotData(fromSlot, null) });
    await tx.day.update({ where: { id: toDayId }, data: slotData(toSlot, null) });
    await tx.day.update({ where: { id: toDayId }, data: slotData(toSlot, fromMealId) });
    await tx.day.update({ where: { id: fromDayId }, data: slotData(fromSlot, toMealId) });
  });

  res.status(204).send();
}));

// POST /meal-plans/:id/archive — move a plan to history
router.post('/meal-plans/:id/archive', asyncHandler(async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  const plan = await prisma.mealPlan.update({ where: { id }, data: { isHistory: true }, select: PLAN_SELECT });
  res.json(plan);
}));

// POST /meal-plans/:id/restore — pull a plan out of history.
// Enforces the single-active-plan invariant server-side: archive every
// currently-active plan, then promote this one, in one transaction.
router.post('/meal-plans/:id/restore', asyncHandler(async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  const existing = await prisma.mealPlan.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new HttpError(404, 'Plan not found');
  const plan = await prisma.$transaction(async (tx) => {
    await tx.mealPlan.updateMany({ where: { isHistory: false }, data: { isHistory: true } });
    return tx.mealPlan.update({ where: { id }, data: { isHistory: false }, select: PLAN_SELECT });
  });
  res.json(plan);
}));

// POST /meal-plans/:id/groceries
router.post('/meal-plans/:id/groceries', asyncHandler(async (req: Request, res: Response) => {
  const planId = parseId(req.params.id);
  const { name, store, quantity, estimatedPrice } = req.body;
  if (!name || !store || estimatedPrice === undefined) {
    throw new HttpError(400, 'name, store, and estimatedPrice are required');
  }
  // Verify the plan exists so a bad id returns 404 rather than a raw FK error.
  const plan = await prisma.mealPlan.findUnique({ where: { id: planId }, select: { id: true } });
  if (!plan) throw new HttpError(404, 'Plan not found');

  const item = await prisma.groceryItem.create({ data: { planId, name, store, quantity: quantity ?? null, estimatedPrice } });
  res.status(201).json(item);
}));

// PUT /meal-plans/:id/groceries/:itemId
router.put('/meal-plans/:id/groceries/:itemId', asyncHandler(async (req: Request, res: Response) => {
  const planId = parseId(req.params.id);
  const itemId = parseId(req.params.itemId, 'itemId');
  const existing = await prisma.groceryItem.findUnique({ where: { id: itemId }, select: { planId: true } });
  if (!existing || existing.planId !== planId) throw new HttpError(404, 'Grocery item not found');
  const { name, store, quantity, estimatedPrice, pantryItemId } = req.body;
  const item = await prisma.groceryItem.update({
    where: { id: itemId },
    data: {
      ...(name !== undefined && { name }),
      ...(store !== undefined && { store }),
      ...(quantity !== undefined && { quantity: quantity ?? null }),
      ...(estimatedPrice !== undefined && { estimatedPrice }),
      ...(pantryItemId !== undefined && { pantryItemId: pantryItemId ?? null }),
    },
  });
  res.json(item);
}));

// DELETE /meal-plans/:id/groceries/:itemId
router.delete('/meal-plans/:id/groceries/:itemId', asyncHandler(async (req: Request, res: Response) => {
  const planId = parseId(req.params.id);
  const itemId = parseId(req.params.itemId, 'itemId');
  const existing = await prisma.groceryItem.findUnique({ where: { id: itemId }, select: { planId: true } });
  // Cross-plan access is rejected; a missing item is a no-op (idempotent 204).
  if (existing && existing.planId !== planId) throw new HttpError(404, 'Grocery item not found');
  await prisma.groceryItem.deleteMany({ where: { id: itemId } });
  res.status(204).send();
}));

// PATCH /meal-plans/:id/day/:dayNumber/slot/:slot — set a meal slot to a recipe.
// Body: { recipeName, recipe? }. If `recipe` is given and the name is new it is
// created; the slot's meal is then pointed at that recipe (find-or-create by name).
router.patch('/meal-plans/:id/day/:dayNumber/slot/:slot', asyncHandler(async (req: Request, res: Response) => {
  const planId = parseId(req.params.id);
  const dayNumber = Number(req.params.dayNumber);
  const slot = req.params.slot;
  if (!Number.isInteger(dayNumber) || dayNumber < 1) throw new HttpError(400, 'Invalid dayNumber');
  if (slot !== 'lunch' && slot !== 'dinner') throw new HttpError(400, 'slot must be "lunch" or "dinner"');
  const { recipeName, recipe } = req.body ?? {};
  if (!recipeName || typeof recipeName !== 'string') throw new HttpError(400, 'recipeName is required');

  const result = await prisma.$transaction(async (tx) => {
    const day = await tx.day.findFirst({ where: { planId, dayNumber } });
    if (!day) throw new HttpError(404, 'Day not found');

    let recipeId: number | null;
    let existing = await tx.recipe.findUnique({ where: { name: recipeName } });
    if (!existing && recipe) {
      existing = await tx.recipe.create({
        data: {
          name: recipe.name ?? recipeName,
          prepTime: recipe.prepTime ?? 0,
          instructions: recipe.instructions ?? '',
          protein: recipe.protein ?? 0,
          fiber: recipe.fiber ?? 0,
          carbs: recipe.carbs ?? 0,
          calories: recipe.calories ?? 0,
          tags: Array.isArray(recipe.tags) ? recipe.tags.join(',') : (recipe.tags ?? ''),
          ingredients: { create: (recipe.ingredients ?? []).map((ing: { name: string; quantity: number; unit: string }) => ({ name: ing.name, quantity: ing.quantity, unit: ing.unit })) },
        },
      });
    }
    recipeId = existing?.id ?? null;

    const mealId = slot === 'lunch' ? day.lunchId : day.dinnerId;
    if (mealId) {
      await tx.meal.update({ where: { id: mealId }, data: { name: recipeName, recipeId } });
    } else {
      const meal = await tx.meal.create({ data: { name: recipeName, recipeId } });
      await tx.day.update({ where: { id: day.id }, data: slot === 'lunch' ? { lunchId: meal.id } : { dinnerId: meal.id } });
    }
    return { dayNumber, slot, recipeName, recipeId };
  });

  res.json(result);
}));

// DELETE /meal-plans/:id — permanently delete a plan
router.delete('/meal-plans/:id', asyncHandler(async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  // Cascade deletes groceries and days (via Prisma cascade); meals must be unlinked first
  const days = await prisma.day.findMany({ where: { planId: id }, select: { lunchId: true, dinnerId: true } });
  const mealIds = days.flatMap((d) => [d.lunchId, d.dinnerId]).filter(Boolean) as number[];
  await prisma.mealPlan.delete({ where: { id } });
  if (mealIds.length) await prisma.meal.deleteMany({ where: { id: { in: mealIds } } });
  res.status(204).send();
}));

// GET /meal-plans — active plans only; ?history=true for archived
router.get('/meal-plans', asyncHandler(async (req: Request, res: Response) => {
  const history = req.query.history === 'true';
  const plans = await prisma.mealPlan.findMany({
    where: { isHistory: history },
    orderBy: { createdAt: 'desc' },
    select: PLAN_SELECT,
  });
  res.json(plans);
}));

// GET /meal-plans/:id
router.get('/meal-plans/:id', asyncHandler(async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  const plan = await prisma.mealPlan.findUnique({
    where: { id },
    include: {
      groceries: { orderBy: { store: 'asc' } },
      days: {
        orderBy: { dayNumber: 'asc' },
        include: {
          lunch: { include: { recipe: true } },
          dinner: { include: { recipe: true } },
        },
      },
    },
  });
  if (!plan) throw new HttpError(404, 'Plan not found');
  res.json(plan);
}));

export default router;
