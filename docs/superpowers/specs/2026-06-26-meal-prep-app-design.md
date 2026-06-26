# Meal Prep App — Design Spec

**Date:** 2026-06-26
**Status:** Approved

---

## Overview

A local, single-user web app for managing weekly meal prep plans. Claude Desktop generates plans externally and pushes them into the app via an MCP connector. Users browse recipes, manage their pantry, and navigate from any meal to its recipe.

---

## Design Decisions

| Decision | Choice | Rationale |
|---|---|---|
| UI aesthetic | Minimal Light (Apple style) | White surfaces, blue accents, SF Pro-style typography |
| Navigation | Icon sidebar (narrow, left rail) | Maximises content space, Figma/Linear-style |
| Meal Plan layout | Side-by-side split with independent scroll | Grocery list and meal table visible simultaneously |
| AI integration | MCP server as separate package | Claude Desktop connects via stdio; thin bridge to REST API |

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│  Claude Desktop                                      │
│  (generates meal plan via natural language)          │
│            │                                         │
│   MCP Tools: get_pantry_items, push_meal_plan        │
└────────────┬────────────────────────────────────────┘
             │ stdio (MCP protocol)
┌────────────▼────────────────────────────────────────┐
│  mcp-server/  (Node.js + TypeScript)                 │
│  Thin bridge — calls REST API internally             │
└────────────┬────────────────────────────────────────┘
             │ HTTP (localhost:3001)
┌────────────▼────────────────────────────────────────┐
│  server/  (Express + TypeScript + Prisma)            │
│  REST API — persists to SQLite (dev.db)              │
└────────────┬────────────────────────────────────────┘
             │ HTTP (localhost:3001)
┌────────────▼────────────────────────────────────────┐
│  client/  (React + TypeScript + Vite)               │
│  Served on localhost:3000                            │
└─────────────────────────────────────────────────────┘
```

---

## UI Design System

**Palette:**
- Background: `#f5f5f7` (page), `#ffffff` (cards/panels)
- Text primary: `#1d1d1f`
- Text secondary: `#86868b`
- Accent: `#0071e3` (links, active states, buttons)
- Border: `#e5e5ea`
- Success tint: `#e8f4e8` / `#2d7a2d`

**Typography:** System font stack (`-apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif`)

**Radius:** 12px for cards/panels, 8px for inputs/buttons, 20px for badge pills

**Shadows:** `0 2px 20px rgba(0,0,0,0.08)` for cards

---

## Navigation — Icon Sidebar

A narrow (~56px) fixed left sidebar:
- App logo icon at top
- Three icon buttons: Meal Plan, Pantry, Recipes
- Active icon gets a filled blue background tile
- Icons are 24px, touch target is 40×40px
- No text labels — rely on tooltips on hover

---

## Screen 1 — Meal Plan Generator

> Plans are generated entirely by Claude Desktop (which collects budget, weeks, and looks up Coles/Woolworths online). The app is a viewer — it receives the finished plan via the MCP `push_meal_plan` tool.

### Top bar (minimal)
Slim horizontal strip across the content area with only two elements:
- **Plan history dropdown** — select a previously generated plan to reload it; defaults to the most recent plan on load
- **Push progress indicator** — a spinner + "Receiving plan…" label that appears while `push_meal_plan` is in progress (the MCP server can signal the app via a short-poll or the push response itself); hidden when idle

### Content area — side-by-side split panels
Two panels rendered side by side, each independently scrollable (`overflow-y: auto`), filling the remaining viewport height below the input bar.

**Left panel — Grocery List**
- Header: "Grocery List" + total cost badge (`$186 / $200`)
- Grouped by store (Coles section, then Woolworths section), each with a coloured store label
- Each row: item name (left) + estimated price (right, muted)
- Sticky section headers within the scrollable panel

**Right panel — Meal Plan**
- Header: "Week 1 of 3" with prev/next week navigation arrows
- Table: rows = days (Day 1–7 for the visible week), columns = Lunch / Dinner
- Each cell shows the meal name as a blue underline link → navigates to Recipe detail (Screen 3)
- Day labels show actual day names (Monday, Tuesday…) derived from plan creation date

---

## Screen 2 — Pantry Manager

**Layout:** Full-width content area, no split.

**Top controls:**
- Search input (left)
- Category filter chips (All, Staples, Spices, Proteins, Vegetables, Dairy, Canned goods, Other)
- "Add Item" button (right, blue)

**Item list:** Table with columns: Name, Category, Quantity + Unit, Always Stocked (toggle), Expiry, Actions (Edit / Delete icons)

**Add/Edit item:** Inline slide-down form or modal (to be decided during implementation — modal preferred for simplicity).

**Always Stocked items** are visually distinguished (soft blue row tint) and sorted to the top.

---

## Screen 3 — Recipes

**List view:** Card grid (3 columns on wide screens, 2 on medium).
Each card:
- Recipe name (heading)
- Tag pills (high-protein, quick, etc.)
- Three stat badges: protein g, fiber g, prep time min
- Click → Recipe detail view

**Detail view:** Replaces the grid (or slides in as a panel):
- Recipe name + tags
- Nutritional summary row: Protein / Fiber / Carbs / Calories
- Prep time
- Ingredients list (name, quantity, unit)
- Step-by-step instructions (numbered list)
- "← Back to Recipes" link

Navigation to detail is also triggered when clicking a meal link in Screen 1.

---

## MCP Server — Connector

**Package:** `mcp-server/` — standalone Node.js + TypeScript package, stdio transport.

**Tools exposed:**

### `get_pantry_items`
- Description: "Fetch all current pantry items so they can be excluded from the grocery list."
- No input parameters
- Returns: array of `{ name, category, quantity, unit, alwaysStocked }`
- Internally: `GET http://localhost:3001/api/pantry`

### `push_meal_plan`
- Description: "Push a generated meal plan into the app."
- Input: full plan object (budget, weeks, stores, pantryItems, plan.groceryList, plan.days, plan.recipes)
- Returns: `{ planId, recipesCreated, daysCreated }`
- Internally: `POST http://localhost:3001/api/meal-plan`

**Claude Desktop config** (to be documented in README):
```json
{
  "mcpServers": {
    "meal-prep": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-server/dist/index.js"]
    }
  }
}
```

---

## Data Models

See REQUIREMENTS.md for the full Prisma schema. No changes from spec.

Key relationships:
- `MealPlan` → many `Day` + many `GroceryItem`
- `Day` → `Meal` (lunch) + `Meal` (dinner)
- `Meal` → optional `Recipe`
- `Recipe` → many `RecipeIngredient`
- `PantryItem` — independent (no foreign keys)

---

## REST API Endpoints

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/meal-plan` | Receive plan from MCP connector |
| GET | `/api/meal-plans` | List all plans (for history dropdown) |
| GET | `/api/meal-plans/:id` | Get a specific plan with days + grocery list |
| GET | `/api/pantry` | List all pantry items |
| POST | `/api/pantry` | Add a pantry item |
| PUT | `/api/pantry/:id` | Update a pantry item |
| DELETE | `/api/pantry/:id` | Delete a pantry item |
| GET | `/api/recipes` | List all recipes |
| GET | `/api/recipes/:id` | Get recipe detail with ingredients |

---

## Non-Functional

- Local only — no auth, no cloud
- Frontend: `localhost:3000`, Backend: `localhost:3001`
- CORS enabled for local dev
- Single SQLite file: `server/prisma/dev.db`
- MCP server communicates only with localhost — no external network calls
