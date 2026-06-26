# Meal Prep Plan — Requirements

## Overview

A local, single-user web app for generating and managing weekly meal prep plans. The user inputs a grocery budget and number of weeks; an AI agent (Claude) generates a grocery list and daily meal plan, which is pushed into the app via HTTP. Users can browse recipes, track their pantry, and navigate from any meal directly to its recipe.

---

## Tech Stack

| Layer | Choice |
|---|---|
| Frontend | React + TypeScript (Vite) |
| Backend | Node.js + Express + TypeScript |
| Database | SQLite (via Prisma ORM) |
| MCP Connector | Node.js + TypeScript (stdio MCP server for Claude Desktop) |
| Styling | Tailwind CSS |

---

## Screens

### Screen 1 — Meal Plan Generator

**Purpose:** Entry point. User inputs budget and number of weeks, then views the generated grocery list and daily meal plan.

> Plans are generated entirely by Claude Desktop, which collects budget and weeks from the user, looks up Coles/Woolworths online, and pushes the finished plan via the MCP `push_meal_plan` tool. The app has no input fields for budget or weeks.

**Top bar (app-side):**
- Plan history dropdown — reload a previously generated plan; defaults to the most recent on load
- Push progress indicator — spinner + "Receiving plan…" shown while `push_meal_plan` is in progress; hidden when idle

**Outputs (displayed after plan is received):**
- **Grocery list** — itemised list of ingredients, grouped by store (Coles / Woolworths), with estimated price per item and total cost
- **Daily meal plan table** — rows = days (Day 1 to Day N×7), columns = Lunch / Dinner
- Each meal in the table is a **clickable link** that navigates to Screen 3 (recipe detail)

**Behaviour:**
- Plan arrives via MCP push (`POST /api/meal-plan`), is saved to the database, and renders immediately
- Previously generated plans are stored and selectable from the history dropdown

---

### Screen 2 — Pantry Manager

**Purpose:** Track what groceries, spices, condiments, and staples the user already has on hand. This data is passed to Claude at generation time so it isn't included in the grocery list.

**Features:**
- Add / edit / delete pantry items (name, category, quantity, unit, expiry date optional)
- Categories: Staples (rice, oil, etc.), Spices, Proteins, Vegetables, Dairy, Canned goods, Other
- Search and filter by category
- Items marked as "always stocked" are permanently excluded from grocery lists

**Data model:**
```
PantryItem {
  id, name, category, quantity, unit, alwaysStocked, expiryDate, updatedAt
}
```

---

### Screen 3 — Recipes

**Purpose:** Browse all recipes linked to the current meal plan, and view individual recipe detail.

**Features:**
- Recipe list view: card grid with recipe name, protein estimate, fiber estimate, prep time, and tags
- Recipe detail view (navigated to when clicking a meal in Screen 1):
  - Ingredients with quantities
  - Step-by-step instructions
  - Nutritional summary (protein, fiber, carbs, calories — approximate)
  - Prep time
  - Tags (e.g. high-protein, high-fiber, budget, quick)

**Data model:**
```
Recipe {
  id, name, prepTime, instructions, tags, protein, fiber, carbs, calories
}
RecipeIngredient {
  id, recipeId, name, quantity, unit
}
```

---

## AI Integration (Claude Desktop → App via MCP Connector)

Claude Desktop generates the meal plan and pushes it into the app using a dedicated MCP server (`mcp-server/`). The MCP server acts as a bridge: it exposes named tools to Claude Desktop and calls the app's local REST API internally. The app itself has no knowledge of MCP.

### MCP Server (`mcp-server/`)

- Runs as a stdio MCP process
- Claude Desktop connects to it via its `mcpServers` config (pointing to the built JS entry point)
- Exposes two tools:

#### Tool: `get_pantry_items`
Fetches the current pantry so Claude can exclude already-owned items from the grocery list.
- Internally calls `GET http://localhost:3001/api/pantry`
- Returns the full list of pantry items as structured JSON

#### Tool: `push_meal_plan`
Pushes the generated meal plan into the app.
- Internally calls `POST http://localhost:3001/api/meal-plan`
- Input schema mirrors the POST body below
- Returns `{ planId, recipesCreated, daysCreated }`

### Endpoint: `POST /api/meal-plan`

**Request body:**
```json
{
  "budget": 200,
  "weeks": 3,
  "stores": ["coles", "woolworths"],
  "pantryItems": ["rice", "oil", "cumin", "paprika"],
  "plan": {
    "groceryList": [
      { "item": "Chicken breast 1.25kg", "store": "coles", "estimatedPrice": 17.50 }
    ],
    "days": [
      {
        "day": 1,
        "lunch": { "recipeName": "Chicken Rice Bowl", "recipeId": null },
        "dinner": { "recipeName": "Tuna Pasta", "recipeId": null }
      }
    ],
    "recipes": [
      {
        "name": "Chicken Rice Bowl",
        "prepTime": 20,
        "instructions": "1. Cook rice. 2. Pan-fry chicken...",
        "ingredients": [
          { "name": "Chicken breast", "quantity": 200, "unit": "g" }
        ],
        "protein": 46,
        "fiber": 8,
        "carbs": 60,
        "calories": 650,
        "tags": ["high-protein", "quick"]
      }
    ]
  }
}
```

**Response:**
```json
{ "planId": 1, "recipesCreated": 9, "daysCreated": 21 }
```

### Endpoint: `GET /api/pantry`

Returns all pantry items. Called by the MCP server's `get_pantry_items` tool before Claude generates a plan.

---

## Data Models (Prisma Schema)

```prisma
model MealPlan {
  id          Int      @id @default(autoincrement())
  budget      Float
  weeks       Int
  createdAt   DateTime @default(now())
  days        Day[]
  groceries   GroceryItem[]
}

model Day {
  id        Int     @id @default(autoincrement())
  planId    Int
  dayNumber Int
  plan      MealPlan @relation(fields: [planId], references: [id])
  lunch     Meal?   @relation("lunch")
  dinner    Meal?   @relation("dinner")
}

model Meal {
  id        Int     @id @default(autoincrement())
  name      String
  recipeId  Int?
  recipe    Recipe? @relation(fields: [recipeId], references: [id])
}

model Recipe {
  id           Int                @id @default(autoincrement())
  name         String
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
  recipe   Recipe @relation(fields: [recipeId], references: [id])
}

model GroceryItem {
  id             Int      @id @default(autoincrement())
  planId         Int
  name           String
  store          String
  estimatedPrice Float
  plan           MealPlan @relation(fields: [planId], references: [id])
}

model PantryItem {
  id            Int      @id @default(autoincrement())
  name          String
  category      String
  quantity      Float?
  unit          String?
  alwaysStocked Boolean  @default(false)
  expiryDate    DateTime?
  updatedAt     DateTime @updatedAt
}
```

---

## Project Structure

```
meal-prep-app/
├── client/                  # React + TypeScript (Vite)
│   ├── src/
│   │   ├── pages/
│   │   │   ├── MealPlan.tsx       # Screen 1
│   │   │   ├── Pantry.tsx         # Screen 2
│   │   │   └── Recipes.tsx        # Screen 3
│   │   ├── components/
│   │   └── App.tsx
├── server/                  # Node.js + Express + TypeScript
│   ├── src/
│   │   ├── routes/
│   │   │   ├── mealPlan.ts
│   │   │   ├── pantry.ts
│   │   │   └── recipes.ts
│   │   ├── prisma/
│   │   │   └── schema.prisma
│   │   └── index.ts
├── mcp-server/              # MCP connector for Claude Desktop (stdio transport)
│   ├── src/
│   │   └── index.ts         # Exposes get_pantry_items + push_meal_plan tools
│   ├── package.json
│   └── tsconfig.json
├── REQUIREMENTS.md
└── README.md
```

---

## Non-Functional Requirements

- **Local only** — no authentication, no cloud deployment
- **Port:** Frontend on `3000`, backend on `3001`
- **CORS** enabled for local development
- **Single user** — no multi-tenancy
- All data persists in a local SQLite file (`dev.db`)