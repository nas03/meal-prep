import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';

const router = Router();

router.get('/', async (_req: Request, res: Response) => {
  const recipes = await prisma.recipe.findMany({
    orderBy: { name: 'asc' },
    include: { ingredients: true },
  });
  res.json(recipes);
});

router.get('/:id', async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  const recipe = await prisma.recipe.findUnique({ where: { id }, include: { ingredients: true } });
  if (!recipe) { res.status(404).json({ error: 'Recipe not found' }); return; }
  res.json(recipe);
});

router.post('/', async (req: Request, res: Response) => {
  const { name, prepTime, instructions, protein, fiber, carbs, calories, tags, servings, rating, notes, imageUrl, ingredients } = req.body;
  if (!name || !instructions) {
    res.status(400).json({ error: 'name and instructions are required' });
    return;
  }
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
});

router.put('/:id', async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  const { name, prepTime, instructions, protein, fiber, carbs, calories, tags, servings, rating, notes, imageUrl, ingredients } = req.body;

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
});

router.delete('/:id', async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  await prisma.meal.updateMany({ where: { recipeId: id }, data: { recipeId: null } });
  await prisma.recipe.delete({ where: { id } });
  res.status(204).send();
});

export default router;
