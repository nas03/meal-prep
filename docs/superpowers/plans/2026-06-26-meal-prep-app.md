# Meal Prep App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local meal-prep web app with an Express/Prisma backend, React frontend, and MCP connector so Claude Desktop can push generated plans into the app.

**Architecture:** Three independent packages — `server/` (Express REST API + SQLite via Prisma), `client/` (React + Vite + Tailwind), and `mcp-server/` (stdio MCP bridge that calls the REST API). Claude Desktop connects to the MCP server, calls `get_pantry_items` and `push_meal_plan`, and the React frontend polls for new plans automatically.

**Tech Stack:** Bun, TypeScript 5, Express 4, Prisma 5, SQLite, Vite 5, React 18, React Router 6, Tailwind CSS 3, @modelcontextprotocol/sdk, vitest, supertest

---

## File Map

```
meal-prep/
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── prisma/
│   │   └── schema.prisma
│   └── src/
│       ├── index.ts               # Express app + server start
│       ├── app.ts                 # Express app factory (exported for tests)
│       ├── lib/
│       │   └── prisma.ts          # Prisma client singleton
│       └── routes/
│           ├── pantry.ts          # GET/POST/PUT/DELETE /api/pantry
│           ├── mealPlan.ts        # POST /api/meal-plan, GET /api/meal-plans, GET /api/meal-plans/:id
│           └── recipes.ts         # GET /api/recipes, GET /api/recipes/:id
├── mcp-server/
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       └── index.ts               # MCP stdio server: get_pantry_items + push_meal_plan
├── client/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── index.html
│   └── src/
│       ├── main.tsx
│       ├── App.tsx                # Router + sidebar layout
│       ├── index.css              # Tailwind directives + global tokens
│       ├── api/
│       │   └── client.ts          # fetch wrappers for all endpoints
│       ├── components/
│       │   ├── Sidebar.tsx        # Icon sidebar nav
│       │   ├── GroceryPanel.tsx   # Left scroll panel on Screen 1
│       │   ├── MealTablePanel.tsx # Right scroll panel on Screen 1
│       │   ├── RecipeCard.tsx     # Card for recipe grid
│       │   ├── RecipeDetail.tsx   # Recipe detail view
│       │   ├── PantryTable.tsx    # Table for pantry items
│       │   └── PantryModal.tsx    # Add/Edit pantry item modal
│       └── pages/
│           ├── MealPlan.tsx       # Screen 1
│           ├── Pantry.tsx         # Screen 2
│           └── Recipes.tsx        # Screen 3
```

---

## Task 1: Scaffold the server package

**Files:**
- Create: `server/package.json`
- Create: `server/tsconfig.json`
- Create: `server/vitest.config.ts`
- Create: `server/src/lib/prisma.ts`
- Create: `server/src/app.ts`
- Create: `server/src/index.ts`

- [ ] **Step 1: Create `server/package.json`**

```json
{
  "name": "meal-prep-server",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "bun --watch src/index.ts",
    "build": "bun build src/index.ts --outdir dist --target bun",
    "start": "bun src/index.ts",
    "test": "vitest run",
    "db:push": "prisma db push",
    "db:migrate": "prisma migrate dev",
    "db:studio": "prisma studio"
  },
  "dependencies": {
    "@prisma/client": "^5.22.0",
    "cors": "^2.8.5",
    "express": "^4.21.0"
  },
  "devDependencies": {
    "@types/cors": "^2.8.17",
    "@types/express": "^4.17.21",
    "@types/node": "^20.17.0",
    "@types/supertest": "^6.0.2",
    "prisma": "^5.22.0",
    "supertest": "^7.0.0",
    "typescript": "^5.6.0",
    "vitest": "^2.1.0"
  }
}
```

- [ ] **Step 2: Create `server/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "CommonJS",
    "lib": ["ES2022"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "resolveJsonModule": true
  },
  "include": ["src"],
  "exclude": ["node_modules", "dist"]
}
```

- [ ] **Step 3: Create `server/vitest.config.ts`**

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
  },
});
```

- [ ] **Step 4: Create `server/src/lib/prisma.ts`**

```typescript
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
export default prisma;
```

- [ ] **Step 5: Create `server/src/app.ts`**

```typescript
import express from 'express';
import cors from 'cors';
import pantryRouter from './routes/pantry';
import mealPlanRouter from './routes/mealPlan';
import recipesRouter from './routes/recipes';

export function createApp() {
  const app = express();
  app.use(cors({ origin: 'http://localhost:3000' }));
  app.use(express.json({ limit: '10mb' }));
  app.use('/api/pantry', pantryRouter);
  app.use('/api', mealPlanRouter);
  app.use('/api/recipes', recipesRouter);
  return app;
}
```

- [ ] **Step 6: Create `server/src/index.ts`**

```typescript
import { createApp } from './app';

const PORT = 3001;
const app = createApp();
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
```

- [ ] **Step 7: Install dependencies**

```bash
bun install --cwd server
```

Expected: packages install without errors.

- [ ] **Step 8: Commit**

```bash
cd server
git init ..
cd ..
git add server/
git commit -m "feat: scaffold server package"
```

---

## Task 2: Prisma schema and database

**Files:**
- Create: `server/prisma/schema.prisma`

- [ ] **Step 1: Create `server/prisma/schema.prisma`**

Note: The `Day` model stores `lunchId` and `dinnerId` as explicit FKs so Prisma can handle two optional one-to-one relations to the same `Meal` table.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

model MealPlan {
  id          Int           @id @default(autoincrement())
  budget      Float
  weeks       Int
  stores      String
  createdAt   DateTime      @default(now())
  days        Day[]
  groceries   GroceryItem[]
}

model Day {
  id        Int      @id @default(autoincrement())
  planId    Int
  dayNumber Int
  lunchId   Int?     @unique
  dinnerId  Int?     @unique
  plan      MealPlan @relation(fields: [planId], references: [id], onDelete: Cascade)
  lunch     Meal?    @relation("DayLunch", fields: [lunchId], references: [id])
  dinner    Meal?    @relation("DayDinner", fields: [dinnerId], references: [id])
}

model Meal {
  id        Int     @id @default(autoincrement())
  name      String
  recipeId  Int?
  recipe    Recipe? @relation(fields: [recipeId], references: [id])
  lunchDay  Day?    @relation("DayLunch")
  dinnerDay Day?    @relation("DayDinner")
}

model Recipe {
  id           Int                @id @default(autoincrement())
  name         String             @unique
  prepTime     Int
  instructions String
  protein      Float
  fiber        Float
  carbs        Float
  calories     Float
  tags         String
  ingredients  RecipeIngredient[]
  meals        Meal[]
}

model RecipeIngredient {
  id       Int    @id @default(autoincrement())
  recipeId Int
  name     String
  quantity Float
  unit     String
  recipe   Recipe @relation(fields: [recipeId], references: [id], onDelete: Cascade)
}

model GroceryItem {
  id             Int      @id @default(autoincrement())
  planId         Int
  name           String
  store          String
  estimatedPrice Float
  plan           MealPlan @relation(fields: [planId], references: [id], onDelete: Cascade)
}

model PantryItem {
  id            Int       @id @default(autoincrement())
  name          String
  category      String
  quantity      Float?
  unit          String?
  alwaysStocked Boolean   @default(false)
  expiryDate    DateTime?
  updatedAt     DateTime  @updatedAt
}
```

- [ ] **Step 2: Create `.env` in server/**

```bash
echo 'DATABASE_URL="file:./prisma/dev.db"' > server/.env
```

- [ ] **Step 3: Run migration**

```bash
cd server && npx prisma migrate dev --name init
```

Expected: `server/prisma/migrations/` created, `dev.db` generated.

- [ ] **Step 4: Generate Prisma client**

```bash
cd server && npx prisma generate
```

Expected: `@prisma/client` types generated, no errors.

- [ ] **Step 5: Commit**

```bash
git add server/prisma/ server/.env
git commit -m "feat: add prisma schema and sqlite database"
```

---

## Task 3: Pantry routes

**Files:**
- Create: `server/src/routes/pantry.ts`
- Create: `server/src/routes/pantry.test.ts`

- [ ] **Step 1: Write failing tests for pantry routes**

Create `server/src/routes/pantry.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';

vi.mock('../lib/prisma', () => ({
  default: {
    pantryItem: {
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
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
});

describe('PUT /api/pantry/:id', () => {
  it('updates a pantry item', async () => {
    vi.mocked(prisma.pantryItem.update).mockResolvedValue({ ...mockItem, quantity: 5 });
    const res = await request(app).put('/api/pantry/1').send({ quantity: 5 });
    expect(res.status).toBe(200);
    expect(res.body.quantity).toBe(5);
  });
});

describe('DELETE /api/pantry/:id', () => {
  it('deletes a pantry item', async () => {
    vi.mocked(prisma.pantryItem.delete).mockResolvedValue(mockItem);
    const res = await request(app).delete('/api/pantry/1');
    expect(res.status).toBe(204);
  });
});
```

- [ ] **Step 2: Run tests — expect all to fail**

```bash
cd server && bunx vitest run src/routes/pantry.test.ts
```

Expected: FAIL — `Cannot find module '../routes/pantry'`

- [ ] **Step 3: Create `server/src/routes/pantry.ts`**

```typescript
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
  const id = parseInt(req.params.id);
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
  const id = parseInt(req.params.id);
  await prisma.pantryItem.delete({ where: { id } });
  res.status(204).send();
});

export default router;
```

- [ ] **Step 4: Run tests — expect all to pass**

```bash
cd server && bunx vitest run src/routes/pantry.test.ts
```

Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add server/src/routes/pantry.ts server/src/routes/pantry.test.ts
git commit -m "feat: add pantry CRUD routes"
```

---

## Task 4: Meal plan POST route

**Files:**
- Create: `server/src/routes/mealPlan.ts`
- Create: `server/src/routes/mealPlan.test.ts`

- [ ] **Step 1: Write failing test for POST /api/meal-plan**

Create `server/src/routes/mealPlan.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';

vi.mock('../lib/prisma', () => ({
  default: {
    mealPlan: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    recipe: {
      upsert: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

import prisma from '../lib/prisma';

const app = createApp();

const validBody = {
  budget: 200,
  weeks: 2,
  stores: ['coles', 'woolworths'],
  pantryItems: ['rice', 'oil'],
  plan: {
    groceryList: [
      { item: 'Chicken breast 1kg', store: 'coles', estimatedPrice: 14.0 },
    ],
    days: [
      {
        day: 1,
        lunch: { recipeName: 'Chicken Rice Bowl', recipeId: null },
        dinner: { recipeName: 'Tuna Pasta', recipeId: null },
      },
    ],
    recipes: [
      {
        name: 'Chicken Rice Bowl',
        prepTime: 20,
        instructions: '1. Cook rice. 2. Pan-fry chicken.',
        ingredients: [{ name: 'Chicken breast', quantity: 200, unit: 'g' }],
        protein: 46,
        fiber: 8,
        carbs: 60,
        calories: 650,
        tags: ['high-protein', 'quick'],
      },
      {
        name: 'Tuna Pasta',
        prepTime: 15,
        instructions: '1. Boil pasta. 2. Mix tuna.',
        ingredients: [{ name: 'Pasta', quantity: 100, unit: 'g' }],
        protein: 30,
        fiber: 4,
        carbs: 55,
        calories: 500,
        tags: ['quick'],
      },
    ],
  },
};

describe('POST /api/meal-plan', () => {
  beforeEach(() => {
    vi.mocked(prisma.$transaction).mockImplementation(async (fn: any) => fn(prisma));
    vi.mocked(prisma.recipe.upsert).mockImplementation(async ({ create }: any) => ({
      id: Math.floor(Math.random() * 1000),
      ...create,
    }));
    vi.mocked(prisma.mealPlan.create).mockResolvedValue({
      id: 1,
      budget: 200,
      weeks: 2,
      stores: 'coles,woolworths',
      createdAt: new Date(),
      days: [],
      groceries: [],
    } as any);
  });

  it('returns planId, recipesCreated, daysCreated on valid input', async () => {
    const res = await request(app).post('/api/meal-plan').send(validBody);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      planId: 1,
      recipesCreated: 2,
      daysCreated: 1,
    });
  });

  it('returns 400 when plan is missing', async () => {
    const res = await request(app).post('/api/meal-plan').send({ budget: 200, weeks: 2 });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/meal-plans', () => {
  it('returns list of plans', async () => {
    vi.mocked(prisma.mealPlan.findMany).mockResolvedValue([
      { id: 1, budget: 200, weeks: 2, stores: 'coles', createdAt: new Date() } as any,
    ]);
    const res = await request(app).get('/api/meal-plans');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });
});

describe('GET /api/meal-plans/:id', () => {
  it('returns 404 for unknown plan', async () => {
    vi.mocked(prisma.mealPlan.findUnique).mockResolvedValue(null);
    const res = await request(app).get('/api/meal-plans/999');
    expect(res.status).toBe(404);
  });
});
```

- [ ] **Step 2: Run tests — expect to fail**

```bash
cd server && bunx vitest run src/routes/mealPlan.test.ts
```

Expected: FAIL — `Cannot find module '../routes/mealPlan'`

- [ ] **Step 3: Create `server/src/routes/mealPlan.ts`**

```typescript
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
    // 1. Upsert all recipes and build name→id map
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

    // 2. Create MealPlan with grocery items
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

    // 3. Create days with meals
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
  const id = parseInt(req.params.id);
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
```

- [ ] **Step 4: Run tests — expect all to pass**

```bash
cd server && bunx vitest run src/routes/mealPlan.test.ts
```

Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add server/src/routes/mealPlan.ts server/src/routes/mealPlan.test.ts
git commit -m "feat: add meal plan routes (POST/GET)"
```

---

## Task 5: Recipes routes

**Files:**
- Create: `server/src/routes/recipes.ts`
- Create: `server/src/routes/recipes.test.ts`

- [ ] **Step 1: Write failing tests**

Create `server/src/routes/recipes.test.ts`:

```typescript
import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';

vi.mock('../lib/prisma', () => ({
  default: {
    recipe: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
  },
}));

import prisma from '../lib/prisma';

const app = createApp();

const mockRecipe = {
  id: 1,
  name: 'Chicken Rice Bowl',
  prepTime: 20,
  instructions: '1. Cook rice.',
  protein: 46,
  fiber: 8,
  carbs: 60,
  calories: 650,
  tags: 'high-protein,quick',
  ingredients: [{ id: 1, recipeId: 1, name: 'Chicken breast', quantity: 200, unit: 'g' }],
};

describe('GET /api/recipes', () => {
  it('returns all recipes without ingredients', async () => {
    vi.mocked(prisma.recipe.findMany).mockResolvedValue([{ ...mockRecipe }] as any);
    const res = await request(app).get('/api/recipes');
    expect(res.status).toBe(200);
    expect(res.body[0].name).toBe('Chicken Rice Bowl');
  });
});

describe('GET /api/recipes/:id', () => {
  it('returns recipe with ingredients', async () => {
    vi.mocked(prisma.recipe.findUnique).mockResolvedValue(mockRecipe as any);
    const res = await request(app).get('/api/recipes/1');
    expect(res.status).toBe(200);
    expect(res.body.ingredients).toHaveLength(1);
  });

  it('returns 404 for unknown recipe', async () => {
    vi.mocked(prisma.recipe.findUnique).mockResolvedValue(null);
    const res = await request(app).get('/api/recipes/999');
    expect(res.status).toBe(404);
  });
});
```

- [ ] **Step 2: Run tests — expect to fail**

```bash
cd server && bunx vitest run src/routes/recipes.test.ts
```

Expected: FAIL

- [ ] **Step 3: Create `server/src/routes/recipes.ts`**

```typescript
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
  const id = parseInt(req.params.id);
  const recipe = await prisma.recipe.findUnique({
    where: { id },
    include: { ingredients: true },
  });
  if (!recipe) {
    res.status(404).json({ error: 'Recipe not found' });
    return;
  }
  res.json(recipe);
});

export default router;
```

- [ ] **Step 4: Run all server tests**

```bash
cd server && bunx vitest run
```

Expected: PASS (all tests across all route files)

- [ ] **Step 5: Smoke test the running server**

```bash
bun --watch server/src/index.ts &
sleep 3
curl -s http://localhost:3001/api/pantry | jq .
curl -s http://localhost:3001/api/meal-plans | jq .
curl -s http://localhost:3001/api/recipes | jq .
```

Expected: each returns `[]` (empty arrays), no errors.

- [ ] **Step 6: Commit**

```bash
git add server/src/routes/recipes.ts server/src/routes/recipes.test.ts
git commit -m "feat: add recipes routes"
```

---

## Task 6: Scaffold the MCP server package

**Files:**
- Create: `mcp-server/package.json`
- Create: `mcp-server/tsconfig.json`

- [ ] **Step 1: Create `mcp-server/package.json`**

```json
{
  "name": "meal-prep-mcp-server",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "tsc",
    "dev": "tsc --watch",
    "start": "node dist/index.js",
    "test": "vitest run"
  },
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.0.0"
  },
  "devDependencies": {
    "@types/node": "^20.17.0",
    "typescript": "^5.6.0",
    "vitest": "^2.1.0"
  }
}
```

- [ ] **Step 2: Create `mcp-server/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "lib": ["ES2022"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["src"],
  "exclude": ["node_modules", "dist"]
}
```

- [ ] **Step 3: Install dependencies**

```bash
bun install --cwd mcp-server
```

Expected: packages install, `@modelcontextprotocol/sdk` present.

- [ ] **Step 4: Commit**

```bash
git add mcp-server/
git commit -m "feat: scaffold mcp-server package"
```

---

## Task 7: Implement MCP tools

**Files:**
- Create: `mcp-server/src/index.ts`

- [ ] **Step 1: Create `mcp-server/src/index.ts`**

```typescript
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

const APP_BASE_URL = 'http://localhost:3001';

const server = new Server(
  { name: 'meal-prep', version: '1.0.0' },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'get_pantry_items',
      description:
        'Fetch all current pantry items so they can be excluded from the grocery list.',
      inputSchema: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
    {
      name: 'push_meal_plan',
      description: 'Push a generated meal plan into the Meal Prep app.',
      inputSchema: {
        type: 'object',
        properties: {
          budget: { type: 'number', description: 'Total grocery budget in AUD' },
          weeks: { type: 'integer', description: 'Number of weeks (1–4)' },
          stores: {
            type: 'array',
            items: { type: 'string', enum: ['coles', 'woolworths'] },
            description: 'Stores included in the plan',
          },
          pantryItems: {
            type: 'array',
            items: { type: 'string' },
            description: 'Pantry items excluded from the grocery list',
          },
          plan: {
            type: 'object',
            properties: {
              groceryList: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    item: { type: 'string' },
                    store: { type: 'string' },
                    estimatedPrice: { type: 'number' },
                  },
                  required: ['item', 'store', 'estimatedPrice'],
                },
              },
              days: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    day: { type: 'integer' },
                    lunch: {
                      type: 'object',
                      properties: {
                        recipeName: { type: 'string' },
                        recipeId: { type: ['integer', 'null'] },
                      },
                      required: ['recipeName', 'recipeId'],
                    },
                    dinner: {
                      type: 'object',
                      properties: {
                        recipeName: { type: 'string' },
                        recipeId: { type: ['integer', 'null'] },
                      },
                      required: ['recipeName', 'recipeId'],
                    },
                  },
                  required: ['day', 'lunch', 'dinner'],
                },
              },
              recipes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    prepTime: { type: 'integer' },
                    instructions: { type: 'string' },
                    ingredients: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          name: { type: 'string' },
                          quantity: { type: 'number' },
                          unit: { type: 'string' },
                        },
                        required: ['name', 'quantity', 'unit'],
                      },
                    },
                    protein: { type: 'number' },
                    fiber: { type: 'number' },
                    carbs: { type: 'number' },
                    calories: { type: 'number' },
                    tags: { type: 'array', items: { type: 'string' } },
                  },
                  required: [
                    'name', 'prepTime', 'instructions', 'ingredients',
                    'protein', 'fiber', 'carbs', 'calories', 'tags',
                  ],
                },
              },
            },
            required: ['groceryList', 'days', 'recipes'],
          },
        },
        required: ['budget', 'weeks', 'stores', 'pantryItems', 'plan'],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (name === 'get_pantry_items') {
    const response = await fetch(`${APP_BASE_URL}/api/pantry`);
    if (!response.ok) {
      throw new Error(`Failed to fetch pantry: ${response.statusText}`);
    }
    const items = await response.json();
    return {
      content: [{ type: 'text', text: JSON.stringify(items, null, 2) }],
    };
  }

  if (name === 'push_meal_plan') {
    const response = await fetch(`${APP_BASE_URL}/api/meal-plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to push meal plan: ${error}`);
    }
    const result = await response.json();
    return {
      content: [
        {
          type: 'text',
          text: `Plan pushed successfully. planId=${result.planId}, recipesCreated=${result.recipesCreated}, daysCreated=${result.daysCreated}`,
        },
      ],
    };
  }

  throw new Error(`Unknown tool: ${name}`);
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch(console.error);
```

- [ ] **Step 2: Build the MCP server**

```bash
cd mcp-server && bun run build
```

Expected: `mcp-server/dist/index.js` generated, no TypeScript errors.

- [ ] **Step 3: Verify MCP server starts without crashing**

```bash
echo '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}' | node mcp-server/dist/index.js
```

Expected: JSON response listing `get_pantry_items` and `push_meal_plan` tools.

- [ ] **Step 4: Commit**

```bash
git add mcp-server/src/ mcp-server/tsconfig.json
git commit -m "feat: implement MCP connector with get_pantry_items and push_meal_plan tools"
```

---

## Task 8: Scaffold the client package

**Files:**
- Create: `client/package.json`
- Create: `client/tsconfig.json`
- Create: `client/vite.config.ts`
- Create: `client/tailwind.config.js`
- Create: `client/postcss.config.js`
- Create: `client/index.html`
- Create: `client/src/index.css`
- Create: `client/src/main.tsx`

- [ ] **Step 1: Create `client/package.json`**

```json
{
  "name": "meal-prep-client",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview",
    "test": "vitest run"
  },
  "dependencies": {
    "react": "^18.3.0",
    "react-dom": "^18.3.0",
    "react-router-dom": "^6.27.0"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6.6.0",
    "@testing-library/react": "^16.0.0",
    "@types/react": "^18.3.0",
    "@types/react-dom": "^18.3.0",
    "@vitejs/plugin-react": "^4.3.0",
    "autoprefixer": "^10.4.0",
    "jsdom": "^25.0.0",
    "postcss": "^8.4.0",
    "tailwindcss": "^3.4.0",
    "typescript": "^5.6.0",
    "vite": "^5.4.0",
    "vitest": "^2.1.0"
  }
}
```

- [ ] **Step 2: Create `client/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "useDefaults": false,
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "resolveJsonModule": true
  },
  "include": ["src"]
}
```

- [ ] **Step 3: Create `client/vite.config.ts`**

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 3000 },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
  },
});
```

- [ ] **Step 4: Create `client/src/test-setup.ts`**

```typescript
import '@testing-library/jest-dom';
```

- [ ] **Step 5: Create `client/tailwind.config.js`**

```javascript
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        apple: {
          blue: '#0071e3',
          'blue-hover': '#0077ed',
          bg: '#f5f5f7',
          card: '#ffffff',
          'text-primary': '#1d1d1f',
          'text-secondary': '#86868b',
          border: '#e5e5ea',
        },
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', 'sans-serif'],
      },
      borderRadius: {
        card: '12px',
        btn: '8px',
        pill: '20px',
      },
      boxShadow: {
        card: '0 2px 20px rgba(0,0,0,0.08)',
      },
    },
  },
  plugins: [],
};
```

- [ ] **Step 6: Create `client/postcss.config.js`**

```javascript
export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
```

- [ ] **Step 7: Create `client/index.html`**

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Meal Prep</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 8: Create `client/src/index.css`**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  body {
    background-color: #f5f5f7;
    color: #1d1d1f;
    font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif;
    -webkit-font-smoothing: antialiased;
  }
}
```

- [ ] **Step 9: Create `client/src/main.tsx`**

```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
```

- [ ] **Step 10: Install dependencies**

```bash
bun install --cwd client
```

- [ ] **Step 11: Commit**

```bash
git add client/
git commit -m "feat: scaffold client package (Vite + React + Tailwind)"
```

---

## Task 9: API client and App shell

**Files:**
- Create: `client/src/api/client.ts`
- Create: `client/src/components/Sidebar.tsx`
- Create: `client/src/App.tsx`

- [ ] **Step 1: Create `client/src/api/client.ts`**

```typescript
const BASE = 'http://localhost:3001/api';

export interface PantryItem {
  id: number;
  name: string;
  category: string;
  quantity: number | null;
  unit: string | null;
  alwaysStocked: boolean;
  expiryDate: string | null;
  updatedAt: string;
}

export interface GroceryItem {
  id: number;
  name: string;
  store: string;
  estimatedPrice: number;
}

export interface Meal {
  id: number;
  name: string;
  recipeId: number | null;
  recipe: Recipe | null;
}

export interface Day {
  id: number;
  dayNumber: number;
  lunch: Meal | null;
  dinner: Meal | null;
}

export interface MealPlan {
  id: number;
  budget: number;
  weeks: number;
  stores: string;
  createdAt: string;
  days: Day[];
  groceries: GroceryItem[];
}

export interface MealPlanSummary {
  id: number;
  budget: number;
  weeks: number;
  stores: string;
  createdAt: string;
}

export interface Recipe {
  id: number;
  name: string;
  prepTime: number;
  instructions: string;
  protein: number;
  fiber: number;
  carbs: number;
  calories: number;
  tags: string;
  ingredients: RecipeIngredient[];
}

export interface RecipeIngredient {
  id: number;
  name: string;
  quantity: number;
  unit: string;
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`GET ${path} failed: ${res.status}`);
  return res.json();
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`POST ${path} failed: ${res.status}`);
  return res.json();
}

async function put<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`PUT ${path} failed: ${res.status}`);
  return res.json();
}

async function del(path: string): Promise<void> {
  const res = await fetch(`${BASE}${path}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(`DELETE ${path} failed: ${res.status}`);
}

export const api = {
  mealPlans: {
    list: () => get<MealPlanSummary[]>('/meal-plans'),
    get: (id: number) => get<MealPlan>(`/meal-plans/${id}`),
  },
  pantry: {
    list: () => get<PantryItem[]>('/pantry'),
    create: (data: Omit<PantryItem, 'id' | 'updatedAt'>) => post<PantryItem>('/pantry', data),
    update: (id: number, data: Partial<PantryItem>) => put<PantryItem>(`/pantry/${id}`, data),
    delete: (id: number) => del(`/pantry/${id}`),
  },
  recipes: {
    list: () => get<Recipe[]>('/recipes'),
    get: (id: number) => get<Recipe>(`/recipes/${id}`),
  },
};
```

- [ ] **Step 2: Create `client/src/components/Sidebar.tsx`**

```tsx
import { NavLink } from 'react-router-dom';

const CalendarIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

const BasketIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
    <line x1="3" y1="6" x2="21" y2="6" />
    <path d="M16 10a4 4 0 01-8 0" />
  </svg>
);

const BookIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 19.5A2.5 2.5 0 016.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" />
  </svg>
);

const AppLogoIcon = () => (
  <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
    <rect width="28" height="28" rx="8" fill="#0071e3" />
    <path d="M8 14c0-3.3 2.7-6 6-6s6 2.7 6 6" stroke="white" strokeWidth="2" strokeLinecap="round" />
    <circle cx="14" cy="17" r="3" fill="white" />
  </svg>
);

const navItems = [
  { to: '/', icon: <CalendarIcon />, label: 'Meal Plan' },
  { to: '/pantry', icon: <BasketIcon />, label: 'Pantry' },
  { to: '/recipes', icon: <BookIcon />, label: 'Recipes' },
];

export function Sidebar() {
  return (
    <nav className="fixed left-0 top-0 h-full w-14 bg-white border-r border-apple-border flex flex-col items-center py-4 gap-2 z-10">
      <div className="mb-4">
        <AppLogoIcon />
      </div>
      {navItems.map(({ to, icon, label }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          title={label}
          className={({ isActive }) =>
            `w-10 h-10 flex items-center justify-center rounded-lg transition-colors ${
              isActive
                ? 'bg-apple-blue text-white'
                : 'text-apple-text-secondary hover:bg-apple-bg hover:text-apple-text-primary'
            }`
          }
        >
          {icon}
        </NavLink>
      ))}
    </nav>
  );
}
```

- [ ] **Step 3: Create `client/src/App.tsx`**

```tsx
import { createBrowserRouter, RouterProvider, Outlet } from 'react-router-dom';
import { Sidebar } from './components/Sidebar';
import { MealPlan } from './pages/MealPlan';
import { Pantry } from './pages/Pantry';
import { Recipes } from './pages/Recipes';

function Layout() {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="ml-14 flex-1 flex flex-col min-h-screen">
        <Outlet />
      </main>
    </div>
  );
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <MealPlan /> },
      { path: 'pantry', element: <Pantry /> },
      { path: 'recipes', element: <Recipes /> },
      { path: 'recipes/:id', element: <Recipes /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
```

- [ ] **Step 4: Create placeholder pages so the app compiles**

Create `client/src/pages/MealPlan.tsx`:
```tsx
export function MealPlan() {
  return <div className="p-8 text-apple-text-primary">Meal Plan — coming soon</div>;
}
```

Create `client/src/pages/Pantry.tsx`:
```tsx
export function Pantry() {
  return <div className="p-8 text-apple-text-primary">Pantry — coming soon</div>;
}
```

Create `client/src/pages/Recipes.tsx`:
```tsx
export function Recipes() {
  return <div className="p-8 text-apple-text-primary">Recipes — coming soon</div>;
}
```

- [ ] **Step 5: Verify the app compiles and sidebar renders**

```bash
cd client && bun run dev
```

Open http://localhost:3000 — expect to see the icon sidebar on the left and placeholder text. Navigate between routes by clicking the sidebar icons.

- [ ] **Step 6: Commit**

```bash
git add client/src/
git commit -m "feat: add app shell with icon sidebar and routing"
```

---

## Task 10: Screen 1 — Meal Plan page

**Files:**
- Modify: `client/src/pages/MealPlan.tsx`
- Create: `client/src/components/GroceryPanel.tsx`
- Create: `client/src/components/MealTablePanel.tsx`

- [ ] **Step 1: Create `client/src/components/GroceryPanel.tsx`**

```tsx
import { GroceryItem, MealPlan } from '../api/client';

interface Props {
  plan: MealPlan;
}

function formatPrice(n: number) {
  return `$${n.toFixed(2)}`;
}

export function GroceryPanel({ plan }: Props) {
  const total = plan.groceries.reduce((sum, g) => sum + g.estimatedPrice, 0);
  const byStore = plan.groceries.reduce<Record<string, GroceryItem[]>>((acc, g) => {
    const key = g.store.charAt(0).toUpperCase() + g.store.slice(1);
    if (!acc[key]) acc[key] = [];
    acc[key].push(g);
    return acc;
  }, {});

  const storeOrder = ['Coles', 'Woolworths'];
  const stores = [
    ...storeOrder.filter((s) => byStore[s]),
    ...Object.keys(byStore).filter((s) => !storeOrder.includes(s)),
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Panel header */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-apple-border bg-white sticky top-0">
        <h2 className="text-[15px] font-semibold text-apple-text-primary tracking-tight">
          Grocery List
        </h2>
        <span className="text-xs font-medium px-3 py-1 rounded-pill bg-[#e8f4e8] text-[#2d7a2d]">
          {formatPrice(total)} / {formatPrice(plan.budget)}
        </span>
      </div>

      {/* Scrollable list */}
      <div className="flex-1 overflow-y-auto">
        {stores.map((store) => (
          <div key={store}>
            <div className="sticky top-0 px-5 py-2 bg-apple-bg border-b border-apple-border">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-apple-blue">
                {store}
              </span>
            </div>
            {byStore[store].map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between px-5 py-2.5 border-b border-apple-border last:border-b-0 hover:bg-apple-bg transition-colors"
              >
                <span className="text-[13px] text-apple-text-primary">{item.name}</span>
                <span className="text-[13px] text-apple-text-secondary">
                  {formatPrice(item.estimatedPrice)}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create `client/src/components/MealTablePanel.tsx`**

```tsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MealPlan } from '../api/client';

interface Props {
  plan: MealPlan;
}

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function ChevronLeft() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  );
}

function ChevronRight() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

export function MealTablePanel({ plan }: Props) {
  const [week, setWeek] = useState(1);
  const navigate = useNavigate();

  const daysInWeek = plan.days.filter(
    (d) => d.dayNumber > (week - 1) * 7 && d.dayNumber <= week * 7
  );

  function handleMealClick(recipeId: number | null | undefined) {
    if (recipeId) navigate(`/recipes/${recipeId}`);
  }

  return (
    <div className="flex flex-col h-full">
      {/* Panel header */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-apple-border bg-white sticky top-0">
        <h2 className="text-[15px] font-semibold text-apple-text-primary tracking-tight">
          Week {week} of {plan.weeks}
        </h2>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setWeek((w) => Math.max(1, w - 1))}
            disabled={week === 1}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-apple-text-secondary hover:bg-apple-bg disabled:opacity-30 transition-colors"
          >
            <ChevronLeft />
          </button>
          <button
            onClick={() => setWeek((w) => Math.min(plan.weeks, w + 1))}
            disabled={week === plan.weeks}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-apple-text-secondary hover:bg-apple-bg disabled:opacity-30 transition-colors"
          >
            <ChevronRight />
          </button>
        </div>
      </div>

      {/* Scrollable table */}
      <div className="flex-1 overflow-y-auto">
        {/* Table header */}
        <div className="grid grid-cols-[100px_1fr_1fr] border-b border-apple-border bg-apple-bg sticky top-0">
          <div className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Day</div>
          <div className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Lunch</div>
          <div className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Dinner</div>
        </div>

        {daysInWeek.map((day) => {
          const dayName = DAY_NAMES[(day.dayNumber - 1) % 7];
          return (
            <div
              key={day.id}
              className="grid grid-cols-[100px_1fr_1fr] border-b border-apple-border last:border-b-0 hover:bg-apple-bg transition-colors"
            >
              <div className="px-4 py-3 text-[13px] font-medium text-apple-text-secondary self-center">
                {dayName}
              </div>
              <div className="px-4 py-3">
                {day.lunch ? (
                  <button
                    onClick={() => handleMealClick(day.lunch?.recipeId)}
                    className={`text-[13px] text-left ${day.lunch.recipeId ? 'text-apple-blue underline underline-offset-2 hover:text-apple-blue-hover cursor-pointer' : 'text-apple-text-primary cursor-default'}`}
                  >
                    {day.lunch.name}
                  </button>
                ) : (
                  <span className="text-[13px] text-apple-text-secondary">—</span>
                )}
              </div>
              <div className="px-4 py-3">
                {day.dinner ? (
                  <button
                    onClick={() => handleMealClick(day.dinner?.recipeId)}
                    className={`text-[13px] text-left ${day.dinner.recipeId ? 'text-apple-blue underline underline-offset-2 hover:text-apple-blue-hover cursor-pointer' : 'text-apple-text-primary cursor-default'}`}
                  >
                    {day.dinner.name}
                  </button>
                ) : (
                  <span className="text-[13px] text-apple-text-secondary">—</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Replace `client/src/pages/MealPlan.tsx`**

```tsx
import { useEffect, useRef, useState } from 'react';
import { api, MealPlan as MealPlanType, MealPlanSummary } from '../api/client';
import { GroceryPanel } from '../components/GroceryPanel';
import { MealTablePanel } from '../components/MealTablePanel';

function SpinnerIcon() {
  return (
    <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0" strokeOpacity="0.25" />
      <path d="M21 12a9 9 0 00-9-9" />
    </svg>
  );
}

export function MealPlan() {
  const [summaries, setSummaries] = useState<MealPlanSummary[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [plan, setPlan] = useState<MealPlanType | null>(null);
  const [loading, setLoading] = useState(false);
  const latestPlanIdRef = useRef<number | null>(null);

  // Load plan summaries and auto-select latest; poll for new plans
  useEffect(() => {
    async function loadSummaries() {
      try {
        const data = await api.mealPlans.list();
        setSummaries(data);
        if (data.length > 0) {
          const latestId = data[0].id;
          if (latestPlanIdRef.current !== null && latestId !== latestPlanIdRef.current) {
            // New plan arrived — auto-select it
            setSelectedId(latestId);
          } else if (latestPlanIdRef.current === null) {
            setSelectedId((prev) => prev ?? latestId);
          }
          latestPlanIdRef.current = latestId;
        }
      } catch {
        // server may not be running yet
      }
    }

    loadSummaries();
    const interval = setInterval(loadSummaries, 5000);
    return () => clearInterval(interval);
  }, []);

  // Load full plan when selection changes
  useEffect(() => {
    if (!selectedId) return;
    setLoading(true);
    api.mealPlans.get(selectedId)
      .then(setPlan)
      .finally(() => setLoading(false));
  }, [selectedId]);

  return (
    <div className="flex flex-col h-screen">
      {/* Top bar */}
      <div className="flex items-center gap-3 px-6 py-3 bg-white border-b border-apple-border">
        <select
          value={selectedId ?? ''}
          onChange={(e) => setSelectedId(Number(e.target.value))}
          className="text-[13px] text-apple-text-primary bg-apple-bg border border-apple-border rounded-btn px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-apple-blue"
        >
          {summaries.length === 0 && (
            <option value="" disabled>No plans yet</option>
          )}
          {summaries.map((s) => (
            <option key={s.id} value={s.id}>
              {new Date(s.createdAt).toLocaleDateString('en-AU', {
                day: 'numeric', month: 'short', year: 'numeric',
              })} — {s.weeks}w · ${s.budget}
            </option>
          ))}
        </select>
        {loading && (
          <div className="flex items-center gap-2 text-[12px] text-apple-text-secondary">
            <SpinnerIcon />
            Receiving plan…
          </div>
        )}
      </div>

      {/* Split panels */}
      {plan ? (
        <div className="flex flex-1 min-h-0">
          <div className="w-[340px] flex-shrink-0 border-r border-apple-border overflow-hidden flex flex-col">
            <GroceryPanel plan={plan} />
          </div>
          <div className="flex-1 overflow-hidden flex flex-col">
            <MealTablePanel plan={plan} />
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-apple-bg flex items-center justify-center">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#86868b" strokeWidth="1.5">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            </div>
            <p className="text-[15px] font-medium text-apple-text-primary mb-1">No plan yet</p>
            <p className="text-[13px] text-apple-text-secondary">
              Use Claude Desktop to generate and push a meal plan.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Verify Screen 1 in browser**

Ensure the server is running (`cd server && npm run dev`), then open http://localhost:3000. Expect:
- Top bar with a "No plans yet" dropdown
- Empty state with calendar icon and helper text
- No console errors

- [ ] **Step 5: Commit**

```bash
git add client/src/
git commit -m "feat: implement Screen 1 - Meal Plan with split panels and polling"
```

---

## Task 11: Screen 2 — Pantry Manager

**Files:**
- Create: `client/src/components/PantryTable.tsx`
- Create: `client/src/components/PantryModal.tsx`
- Modify: `client/src/pages/Pantry.tsx`

- [ ] **Step 1: Create `client/src/components/PantryModal.tsx`**

```tsx
import { useEffect, useState } from 'react';
import { PantryItem } from '../api/client';

const CATEGORIES = ['Staples', 'Spices', 'Proteins', 'Vegetables', 'Dairy', 'Canned goods', 'Other'];

interface Props {
  item?: PantryItem | null;
  onSave: (data: Omit<PantryItem, 'id' | 'updatedAt'>) => void;
  onClose: () => void;
}

export function PantryModal({ item, onSave, onClose }: Props) {
  const [name, setName] = useState(item?.name ?? '');
  const [category, setCategory] = useState(item?.category ?? 'Staples');
  const [quantity, setQuantity] = useState(item?.quantity?.toString() ?? '');
  const [unit, setUnit] = useState(item?.unit ?? '');
  const [alwaysStocked, setAlwaysStocked] = useState(item?.alwaysStocked ?? false);
  const [expiryDate, setExpiryDate] = useState(
    item?.expiryDate ? item.expiryDate.split('T')[0] : ''
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSave({
      name,
      category,
      quantity: quantity ? parseFloat(quantity) : null,
      unit: unit || null,
      alwaysStocked,
      expiryDate: expiryDate || null,
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30" onClick={onClose}>
      <div
        className="bg-white rounded-card shadow-card w-full max-w-md mx-4 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-[17px] font-semibold text-apple-text-primary mb-5">
          {item ? 'Edit Item' : 'Add Item'}
        </h3>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="block text-[12px] font-medium text-apple-text-secondary uppercase tracking-wider mb-1">Name *</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full border border-apple-border rounded-btn px-3 py-2 text-[14px] focus:outline-none focus:ring-2 focus:ring-apple-blue"
              placeholder="e.g. Brown rice"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-apple-text-secondary uppercase tracking-wider mb-1">Category *</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full border border-apple-border rounded-btn px-3 py-2 text-[14px] focus:outline-none focus:ring-2 focus:ring-apple-blue bg-white"
            >
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-apple-text-secondary uppercase tracking-wider mb-1">Quantity</label>
              <input
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                min="0"
                step="any"
                className="w-full border border-apple-border rounded-btn px-3 py-2 text-[14px] focus:outline-none focus:ring-2 focus:ring-apple-blue"
                placeholder="e.g. 2"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-apple-text-secondary uppercase tracking-wider mb-1">Unit</label>
              <input
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full border border-apple-border rounded-btn px-3 py-2 text-[14px] focus:outline-none focus:ring-2 focus:ring-apple-blue"
                placeholder="e.g. kg"
              />
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-apple-text-secondary uppercase tracking-wider mb-1">Expiry Date</label>
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full border border-apple-border rounded-btn px-3 py-2 text-[14px] focus:outline-none focus:ring-2 focus:ring-apple-blue"
            />
          </div>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={alwaysStocked}
              onChange={(e) => setAlwaysStocked(e.target.checked)}
              className="w-4 h-4 accent-apple-blue"
            />
            <span className="text-[14px] text-apple-text-primary">Always stocked</span>
          </label>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 rounded-btn border border-apple-border text-[14px] text-apple-text-secondary hover:bg-apple-bg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name}
              className="flex-1 py-2 rounded-btn bg-apple-blue text-white text-[14px] font-medium hover:bg-apple-blue-hover transition-colors disabled:opacity-40"
            >
              {item ? 'Save Changes' : 'Add Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create `client/src/components/PantryTable.tsx`**

```tsx
import { PantryItem } from '../api/client';

interface Props {
  items: PantryItem[];
  onEdit: (item: PantryItem) => void;
  onDelete: (id: number) => void;
}

function EditIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2" />
    </svg>
  );
}

export function PantryTable({ items, onEdit, onDelete }: Props) {
  if (items.length === 0) {
    return (
      <div className="flex items-center justify-center h-40 text-[14px] text-apple-text-secondary">
        No items found.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-apple-border bg-apple-bg">
            <th className="text-left px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Name</th>
            <th className="text-left px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Category</th>
            <th className="text-left px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Qty</th>
            <th className="text-left px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Always Stocked</th>
            <th className="text-left px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-apple-text-secondary">Expiry</th>
            <th className="px-5 py-3" />
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr
              key={item.id}
              className={`border-b border-apple-border last:border-b-0 hover:bg-apple-bg transition-colors ${
                item.alwaysStocked ? 'bg-blue-50/60' : ''
              }`}
            >
              <td className="px-5 py-3 text-[13px] font-medium text-apple-text-primary">{item.name}</td>
              <td className="px-5 py-3 text-[13px] text-apple-text-secondary">{item.category}</td>
              <td className="px-5 py-3 text-[13px] text-apple-text-secondary">
                {item.quantity != null ? `${item.quantity} ${item.unit ?? ''}`.trim() : '—'}
              </td>
              <td className="px-5 py-3">
                {item.alwaysStocked && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-apple-blue bg-blue-50 px-2 py-0.5 rounded-pill">
                    ✓ Always
                  </span>
                )}
              </td>
              <td className="px-5 py-3 text-[13px] text-apple-text-secondary">
                {item.expiryDate
                  ? new Date(item.expiryDate).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })
                  : '—'}
              </td>
              <td className="px-5 py-3">
                <div className="flex items-center gap-1 justify-end">
                  <button
                    onClick={() => onEdit(item)}
                    className="w-7 h-7 flex items-center justify-center rounded-lg text-apple-text-secondary hover:bg-apple-border hover:text-apple-text-primary transition-colors"
                  >
                    <EditIcon />
                  </button>
                  <button
                    onClick={() => onDelete(item.id)}
                    className="w-7 h-7 flex items-center justify-center rounded-lg text-apple-text-secondary hover:bg-red-50 hover:text-red-500 transition-colors"
                  >
                    <TrashIcon />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

- [ ] **Step 3: Replace `client/src/pages/Pantry.tsx`**

```tsx
import { useEffect, useMemo, useState } from 'react';
import { api, PantryItem } from '../api/client';
import { PantryTable } from '../components/PantryTable';
import { PantryModal } from '../components/PantryModal';

const CATEGORIES = ['All', 'Staples', 'Spices', 'Proteins', 'Vegetables', 'Dairy', 'Canned goods', 'Other'];

export function Pantry() {
  const [items, setItems] = useState<PantryItem[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [modalItem, setModalItem] = useState<PantryItem | null | undefined>(undefined);

  useEffect(() => {
    api.pantry.list().then(setItems).catch(console.error);
  }, []);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = category === 'All' || item.category === category;
      return matchesSearch && matchesCategory;
    });
  }, [items, search, category]);

  async function handleSave(data: Omit<PantryItem, 'id' | 'updatedAt'>) {
    if (modalItem) {
      const updated = await api.pantry.update(modalItem.id, data);
      setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
    } else {
      const created = await api.pantry.create(data);
      setItems((prev) => [...prev, created]);
    }
    setModalItem(undefined);
  }

  async function handleDelete(id: number) {
    if (!confirm('Delete this item?')) return;
    await api.pantry.delete(id);
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  return (
    <div className="flex flex-col h-screen">
      {/* Top bar */}
      <div className="flex items-center gap-3 px-6 py-4 bg-white border-b border-apple-border">
        <input
          type="search"
          placeholder="Search pantry…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="text-[13px] border border-apple-border rounded-btn px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-apple-blue w-48"
        />
        <div className="flex items-center gap-1.5 flex-wrap">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`text-[12px] px-3 py-1 rounded-pill border transition-colors ${
                category === c
                  ? 'bg-apple-blue text-white border-apple-blue'
                  : 'border-apple-border text-apple-text-secondary hover:border-apple-blue hover:text-apple-blue'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <button
          onClick={() => setModalItem(null)}
          className="ml-auto px-4 py-1.5 bg-apple-blue text-white text-[13px] font-medium rounded-btn hover:bg-apple-blue-hover transition-colors"
        >
          + Add Item
        </button>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-y-auto bg-white">
        <PantryTable
          items={filtered}
          onEdit={(item) => setModalItem(item)}
          onDelete={handleDelete}
        />
      </div>

      {/* Modal */}
      {modalItem !== undefined && (
        <PantryModal
          item={modalItem}
          onSave={handleSave}
          onClose={() => setModalItem(undefined)}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 4: Verify Screen 2 in browser**

Open http://localhost:3000/pantry. Expect:
- Search input + category filter chips + "Add Item" button
- Empty table with "No items found"
- Click "+ Add Item" → modal opens; fill name + category → submit → item appears in table
- Click edit icon → modal pre-filled; update → row updates
- Click trash icon → confirm dialog → row removed

- [ ] **Step 5: Commit**

```bash
git add client/src/
git commit -m "feat: implement Screen 2 - Pantry Manager with CRUD and filtering"
```

---

## Task 12: Screen 3 — Recipes

**Files:**
- Create: `client/src/components/RecipeCard.tsx`
- Create: `client/src/components/RecipeDetail.tsx`
- Modify: `client/src/pages/Recipes.tsx`

- [ ] **Step 1: Create `client/src/components/RecipeCard.tsx`**

```tsx
import { Recipe } from '../api/client';

interface Props {
  recipe: Recipe;
  onClick: () => void;
}

const tagColors: Record<string, string> = {
  'high-protein': 'bg-blue-50 text-blue-600',
  'high-fiber': 'bg-green-50 text-green-600',
  'quick': 'bg-yellow-50 text-yellow-600',
  'budget': 'bg-orange-50 text-orange-600',
};

function defaultTagColor() {
  return 'bg-apple-bg text-apple-text-secondary';
}

export function RecipeCard({ recipe, onClick }: Props) {
  const tags = recipe.tags ? recipe.tags.split(',').map((t) => t.trim()).filter(Boolean) : [];

  return (
    <button
      onClick={onClick}
      className="bg-white rounded-card shadow-card p-5 text-left hover:shadow-[0_4px_30px_rgba(0,0,0,0.12)] transition-shadow group w-full"
    >
      <h3 className="text-[15px] font-semibold text-apple-text-primary mb-3 tracking-tight group-hover:text-apple-blue transition-colors">
        {recipe.name}
      </h3>
      <div className="flex gap-1.5 flex-wrap mb-4">
        {tags.map((tag) => (
          <span
            key={tag}
            className={`text-[11px] font-medium px-2.5 py-0.5 rounded-pill ${tagColors[tag] ?? defaultTagColor()}`}
          >
            {tag}
          </span>
        ))}
      </div>
      <div className="flex items-center gap-4 text-[12px] text-apple-text-secondary">
        <span title="Protein"><strong className="text-apple-text-primary">{recipe.protein}g</strong> protein</span>
        <span title="Fiber"><strong className="text-apple-text-primary">{recipe.fiber}g</strong> fiber</span>
        <span title="Prep time"><strong className="text-apple-text-primary">{recipe.prepTime}</strong> min</span>
      </div>
    </button>
  );
}
```

- [ ] **Step 2: Create `client/src/components/RecipeDetail.tsx`**

```tsx
import { Recipe } from '../api/client';

interface Props {
  recipe: Recipe;
  onBack: () => void;
}

const tagColors: Record<string, string> = {
  'high-protein': 'bg-blue-50 text-blue-600',
  'high-fiber': 'bg-green-50 text-green-600',
  'quick': 'bg-yellow-50 text-yellow-600',
  'budget': 'bg-orange-50 text-orange-600',
};

export function RecipeDetail({ recipe, onBack }: Props) {
  const tags = recipe.tags ? recipe.tags.split(',').map((t) => t.trim()).filter(Boolean) : [];
  const steps = recipe.instructions.split(/\n|\d+\./).map((s) => s.trim()).filter(Boolean);

  return (
    <div className="max-w-2xl mx-auto px-6 py-8">
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 text-[13px] text-apple-text-secondary hover:text-apple-text-primary transition-colors mb-6"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="15 18 9 12 15 6" />
        </svg>
        Back to Recipes
      </button>

      <h1 className="text-[26px] font-semibold text-apple-text-primary tracking-tight mb-3">
        {recipe.name}
      </h1>

      <div className="flex gap-2 flex-wrap mb-5">
        {tags.map((tag) => (
          <span
            key={tag}
            className={`text-[12px] font-medium px-3 py-1 rounded-pill ${tagColors[tag] ?? 'bg-apple-bg text-apple-text-secondary'}`}
          >
            {tag}
          </span>
        ))}
      </div>

      {/* Nutrition row */}
      <div className="grid grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Protein', value: `${recipe.protein}g` },
          { label: 'Fiber', value: `${recipe.fiber}g` },
          { label: 'Carbs', value: `${recipe.carbs}g` },
          { label: 'Calories', value: `${recipe.calories}` },
        ].map(({ label, value }) => (
          <div key={label} className="bg-white rounded-card p-3 shadow-card text-center">
            <div className="text-[18px] font-semibold text-apple-text-primary">{value}</div>
            <div className="text-[11px] text-apple-text-secondary uppercase tracking-wider mt-0.5">{label}</div>
          </div>
        ))}
      </div>

      <div className="text-[12px] text-apple-text-secondary mb-6">
        ⏱ {recipe.prepTime} min prep
      </div>

      {/* Ingredients */}
      <section className="mb-6">
        <h2 className="text-[13px] font-semibold uppercase tracking-wider text-apple-text-secondary mb-3">
          Ingredients
        </h2>
        <div className="bg-white rounded-card shadow-card divide-y divide-apple-border">
          {recipe.ingredients.map((ing) => (
            <div key={ing.id} className="flex items-center justify-between px-4 py-2.5">
              <span className="text-[14px] text-apple-text-primary">{ing.name}</span>
              <span className="text-[13px] text-apple-text-secondary">
                {ing.quantity} {ing.unit}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Instructions */}
      <section>
        <h2 className="text-[13px] font-semibold uppercase tracking-wider text-apple-text-secondary mb-3">
          Instructions
        </h2>
        <ol className="flex flex-col gap-3">
          {steps.map((step, i) => (
            <li key={i} className="flex gap-3">
              <span className="w-6 h-6 flex-shrink-0 flex items-center justify-center rounded-full bg-apple-blue text-white text-[11px] font-semibold mt-0.5">
                {i + 1}
              </span>
              <p className="text-[14px] text-apple-text-primary leading-relaxed">{step}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
```

- [ ] **Step 3: Replace `client/src/pages/Recipes.tsx`**

```tsx
import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api, Recipe } from '../api/client';
import { RecipeCard } from '../components/RecipeCard';
import { RecipeDetail } from '../components/RecipeDetail';

export function Recipes() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [detail, setDetail] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.recipes.list().then(setRecipes).catch(console.error);
  }, []);

  useEffect(() => {
    if (!id) {
      setDetail(null);
      return;
    }
    setLoading(true);
    api.recipes.get(parseInt(id))
      .then(setDetail)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-[13px] text-apple-text-secondary">Loading recipe…</div>
      </div>
    );
  }

  if (detail) {
    return (
      <div className="flex-1 overflow-y-auto bg-apple-bg">
        <RecipeDetail recipe={detail} onBack={() => navigate('/recipes')} />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen">
      <div className="px-6 py-4 bg-white border-b border-apple-border">
        <h1 className="text-[17px] font-semibold text-apple-text-primary tracking-tight">
          Recipes
        </h1>
      </div>
      <div className="flex-1 overflow-y-auto p-6">
        {recipes.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-40">
            <p className="text-[14px] text-apple-text-secondary">
              No recipes yet. Push a meal plan to get started.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">
            {recipes.map((r) => (
              <RecipeCard
                key={r.id}
                recipe={r}
                onClick={() => navigate(`/recipes/${r.id}`)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Verify Screen 3 in browser**

Open http://localhost:3000/recipes. Expect:
- "No recipes yet" message if no plan has been pushed
- After pushing a plan via MCP, recipes appear as cards in a 2–3 column grid
- Click a card → detail view with nutrition, ingredients, numbered steps
- Click "← Back to Recipes" → returns to grid
- Click a meal name on Screen 1 → navigates to correct recipe detail

- [ ] **Step 5: Run the full client build (type check)**

```bash
cd client && bun run build
```

Expected: no TypeScript errors, build succeeds.

- [ ] **Step 6: Commit**

```bash
git add client/src/
git commit -m "feat: implement Screen 3 - Recipes grid and detail view"
```

---

## Task 13: End-to-end smoke test and README

**Files:**
- Create: `README.md`

- [ ] **Step 1: Start all three services**

In three separate terminals:

```bash
# Terminal 1
cd server && npm run dev

# Terminal 2
cd client && bun run dev
```

- [ ] **Step 2: Build the MCP server**

```bash
cd mcp-server && bun run build
```

- [ ] **Step 3: Test the MCP push end-to-end**

With the server running on port 3001, send a test plan directly via curl:

```bash
curl -s -X POST http://localhost:3001/api/meal-plan \
  -H "Content-Type: application/json" \
  -d '{
    "budget": 150,
    "weeks": 1,
    "stores": ["coles"],
    "pantryItems": [],
    "plan": {
      "groceryList": [
        { "item": "Chicken breast 1kg", "store": "coles", "estimatedPrice": 14.00 },
        { "item": "Brown rice 2kg", "store": "coles", "estimatedPrice": 5.50 }
      ],
      "days": [
        {
          "day": 1,
          "lunch": { "recipeName": "Chicken Rice Bowl", "recipeId": null },
          "dinner": { "recipeName": "Tuna Pasta", "recipeId": null }
        },
        {
          "day": 2,
          "lunch": { "recipeName": "Tuna Pasta", "recipeId": null },
          "dinner": { "recipeName": "Chicken Rice Bowl", "recipeId": null }
        }
      ],
      "recipes": [
        {
          "name": "Chicken Rice Bowl",
          "prepTime": 20,
          "instructions": "1. Cook brown rice.\n2. Pan-fry chicken breast with olive oil.\n3. Serve chicken over rice with soy sauce.",
          "ingredients": [
            { "name": "Chicken breast", "quantity": 200, "unit": "g" },
            { "name": "Brown rice", "quantity": 150, "unit": "g" }
          ],
          "protein": 46, "fiber": 4, "carbs": 55, "calories": 620,
          "tags": ["high-protein", "quick"]
        },
        {
          "name": "Tuna Pasta",
          "prepTime": 15,
          "instructions": "1. Boil pasta until al dente.\n2. Drain and mix with tinned tuna.\n3. Add olive oil and lemon juice.",
          "ingredients": [
            { "name": "Pasta", "quantity": 100, "unit": "g" },
            { "name": "Tinned tuna", "quantity": 185, "unit": "g" }
          ],
          "protein": 32, "fiber": 3, "carbs": 58, "calories": 510,
          "tags": ["quick", "budget"]
        }
      ]
    }
  }' | jq .
```

Expected output:
```json
{
  "planId": 1,
  "recipesCreated": 2,
  "daysCreated": 2
}
```

- [ ] **Step 4: Verify in the browser**

Open http://localhost:3000 — the plan should appear automatically within 5 seconds (polling). Verify:
- History dropdown shows the plan
- Grocery list shows "Chicken breast" and "Brown rice" under Coles
- Meal table shows Monday/Tuesday with correct lunches and dinners
- Meal name links navigate to recipe detail
- http://localhost:3000/recipes shows both recipe cards
- Click "Chicken Rice Bowl" card → detail view with ingredients and steps

- [ ] **Step 5: Create `README.md`**

```markdown
# Meal Prep App

Local meal prep planner. Claude Desktop generates weekly plans and pushes them in via MCP.

## Setup

### 1. Install dependencies

```bash
bun install --cwd server
bun install --cwd client
bun install --cwd mcp-server
```

### 2. Set up the database

```bash
cd server && bunx prisma migrate dev
```

### 3. Build the MCP server

```bash
cd mcp-server && bun run build
```

### 4. Start the app

```bash
# Terminal 1 — backend
cd server && bun run dev

# Terminal 2 — frontend
cd client && bun run dev
```

Open http://localhost:3000

## Claude Desktop Setup

Add to your Claude Desktop `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "meal-prep": {
      "command": "bun",
      "args": ["/absolute/path/to/meal-prep/mcp-server/src/index.ts"]
    }
  }
}
```

Restart Claude Desktop. You can now ask Claude to:
- "Check my pantry" → calls `get_pantry_items`
- "Generate a 2-week meal plan for $180 and push it to the app" → calls `push_meal_plan`
```

- [ ] **Step 6: Final commit**

```bash
git add README.md
git commit -m "docs: add README with setup and Claude Desktop instructions"
```

---

## Self-Review

**Spec coverage check:**
- ✅ Screen 1: history dropdown, push progress indicator (polling-based spinner), side-by-side split panels with independent scroll, grocery list grouped by store with sticky headers, meal table with week navigation and clickable meal links
- ✅ Screen 2: search + category filter + add/edit/delete pantry items, always-stocked tint, modal
- ✅ Screen 3: card grid (2–3 cols), recipe detail with nutrition + ingredients + numbered steps, back link, navigation from Screen 1 meal links
- ✅ MCP server: `get_pantry_items` + `push_meal_plan` tools with full input schemas, stdio transport
- ✅ REST API: all 9 endpoints implemented
- ✅ Prisma schema: all 6 models, cascade deletes, correct Day-Meal FK pattern
- ✅ CORS, port 3000/3001, SQLite, local-only

**Placeholder scan:** No TBDs or incomplete steps. All code blocks contain complete, runnable code.

**Type consistency:** `api/client.ts` types (`MealPlan`, `Recipe`, `PantryItem`, etc.) are defined in Task 9 and imported consistently in Tasks 10–12. Prisma model field names (`lunchId`, `dinnerId`, `tags` as comma-string) match usage in route handlers.
