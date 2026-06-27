import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { asyncHandler, HttpError, parseId } from '../lib/http';

const router = Router();

router.get('/', asyncHandler(async (_req: Request, res: Response) => {
  const recipes = await prisma.recipe.findMany({
    orderBy: { name: 'asc' },
    include: { ingredients: true },
  });
  res.json(recipes);
}));

router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  const recipe = await prisma.recipe.findUnique({ where: { id }, include: { ingredients: true } });
  if (!recipe) throw new HttpError(404, 'Recipe not found');
  res.json(recipe);
}));

router.post('/', asyncHandler(async (req: Request, res: Response) => {
  const { name, prepTime, instructions, protein, fiber, carbs, calories, tags, servings, rating, notes, imageUrl, ingredients } = req.body;
  if (!name || !instructions) {
    throw new HttpError(400, 'name and instructions are required');
  }
  // A duplicate name surfaces as Prisma P2002 → mapped to 409 by the error handler.
  const recipe = await prisma.recipe.create({
    data: {
      name,
      prepTime: prepTime ?? 0,
      instructions,
      protein: protein ?? 0,
      fiber: fiber ?? 0,
      carbs: carbs ?? 0,
      calories: calories ?? 0,
      tags: Array.isArray(tags) ? tags.join(',') : (tags ?? ''),
      servings: servings ?? 1,
      rating: rating ?? null,
      notes: notes ?? null,
      imageUrl: imageUrl ?? null,
      ingredients: {
        create: (ingredients ?? []).map((ing: { name: string; quantity: number; unit: string }) => ({
          name: ing.name, quantity: ing.quantity, unit: ing.unit,
        })),
      },
    },
    include: { ingredients: true },
  });
  res.status(201).json(recipe);
}));

router.put('/:id', asyncHandler(async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  const { name, prepTime, instructions, protein, fiber, carbs, calories, tags, servings, rating, notes, imageUrl, ingredients } = req.body;

  // Ensure the recipe exists first so a missing id returns 404 (not a 404 buried
  // in the transaction, and not a confusing partial update).
  const existing = await prisma.recipe.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new HttpError(404, 'Recipe not found');

  const recipe = await prisma.$transaction(async (tx) => {
    await tx.recipe.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(prepTime !== undefined && { prepTime }),
        ...(instructions !== undefined && { instructions }),
        ...(protein !== undefined && { protein }),
        ...(fiber !== undefined && { fiber }),
        ...(carbs !== undefined && { carbs }),
        ...(calories !== undefined && { calories }),
        ...(tags !== undefined && { tags: Array.isArray(tags) ? tags.join(',') : tags }),
        ...(servings !== undefined && { servings }),
        ...(rating !== undefined && { rating: rating ?? null }),
        ...(notes !== undefined && { notes: notes ?? null }),
        ...(imageUrl !== undefined && { imageUrl: imageUrl ?? null }),
      },
    });

    if (ingredients !== undefined) {
      await tx.recipeIngredient.deleteMany({ where: { recipeId: id } });
      await tx.recipeIngredient.createMany({
        data: (ingredients as { name: string; quantity: number; unit: string }[]).map((ing) => ({
          recipeId: id, name: ing.name, quantity: ing.quantity, unit: ing.unit,
        })),
      });
    }

    return tx.recipe.findUnique({ where: { id }, include: { ingredients: true } });
  });

  res.json(recipe);
}));

router.delete('/:id', asyncHandler(async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  await prisma.meal.updateMany({ where: { recipeId: id }, data: { recipeId: null } });
  // Idempotent: succeed even if the recipe is already gone.
  await prisma.recipe.deleteMany({ where: { id } });
  res.status(204).send();
}));

export default router;
