import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { asyncHandler } from '../lib/http';

const router = Router();

const EMPTY_PROFILE = {
  id: 1,
  dailyCalories: null as number | null,
  dailyProtein: null as number | null,
  dailyFiber: null as number | null,
  dailyCarbs: null as number | null,
  preferences: null as string | null,
  allergies: null as string | null,
  updatedAt: null as string | null,
};

// GET /api/profile — returns the single dietary profile (defaults if unset)
router.get('/', asyncHandler(async (_req: Request, res: Response) => {
  const profile = await prisma.profile.findUnique({ where: { id: 1 } });
  res.json(profile ?? EMPTY_PROFILE);
}));

// PUT /api/profile — upsert the single dietary profile
router.put('/', asyncHandler(async (req: Request, res: Response) => {
  const { dailyCalories, dailyProtein, dailyFiber, dailyCarbs, preferences, allergies } = req.body;
  const data = {
    dailyCalories: dailyCalories ?? null,
    dailyProtein: dailyProtein ?? null,
    dailyFiber: dailyFiber ?? null,
    dailyCarbs: dailyCarbs ?? null,
    preferences: preferences ?? null,
    allergies: allergies ?? null,
  };
  const profile = await prisma.profile.upsert({
    where: { id: 1 },
    create: { id: 1, ...data },
    update: data,
  });
  res.json(profile);
}));

export default router;
