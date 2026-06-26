import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';

const router = Router();

interface GroceryInput {
  item: string;
  store: string;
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

router.post('/meal-plan', async (req: Request, res: Response) => {
  const { budget, weeks, stores, plan } = req.body;
  if (!plan || !plan.groceryList || !plan.days || !plan.recipes) {
    res.status(400).json({ error: 'plan.groceryList, plan.days, and plan.recipes are required' });
    return;
  }

  const result = await prisma.$transaction(async (tx) => {
    // Upsert all recipes and build name→id map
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
          ingredients: {
            create: r.ingredients.map((ing) => ({
              name: ing.name,
              quantity: ing.quantity,
              unit: ing.unit,
            })),
          },
        },
      });
      recipeMap.set(r.name, recipe.id);
    }

    // Create MealPlan with grocery items
    const mealPlan = await tx.mealPlan.create({
      data: {
        budget,
        weeks,
        stores: (stores as string[]).join(','),
        groceries: {
          create: (plan.groceryList as GroceryInput[]).map((g) => ({
            name: g.item,
            store: g.store,
            estimatedPrice: g.estimatedPrice,
          })),
        },
      },
    });

    // Create days with meals
    for (const d of plan.days as DayInput[]) {
      const lunchRecipeId = recipeMap.get(d.lunch.recipeName) ?? null;
      const dinnerRecipeId = recipeMap.get(d.dinner.recipeName) ?? null;

      const lunch = await tx.meal.create({
        data: { name: d.lunch.recipeName, recipeId: lunchRecipeId },
      });
      const dinner = await tx.meal.create({
        data: { name: d.dinner.recipeName, recipeId: dinnerRecipeId },
      });

      await tx.day.create({
        data: {
          planId: mealPlan.id,
          dayNumber: d.day,
          lunchId: lunch.id,
          dinnerId: dinner.id,
        },
      });
    }

    return {
      planId: mealPlan.id,
      recipesCreated: plan.recipes.length,
      daysCreated: plan.days.length,
    };
  });

  res.status(201).json(result);
});

router.get('/meal-plans', async (_req: Request, res: Response) => {
  const plans = await prisma.mealPlan.findMany({
    orderBy: { createdAt: 'desc' },
    select: { id: true, budget: true, weeks: true, stores: true, createdAt: true },
  });
  res.json(plans);
});

router.get('/meal-plans/:id', async (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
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
  if (!plan) {
    res.status(404).json({ error: 'Plan not found' });
    return;
  }
  res.json(plan);
});

export default router;
