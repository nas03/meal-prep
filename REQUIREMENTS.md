# Meal Prep Plan — Requirements

## Overview

A local, single-user web app for generating and managing weekly meal prep plans. The user gives Claude Desktop a grocery budget and number of weeks; Claude (via an MCP connector) generates a grocery list, recipes, and a daily meal plan and pushes them into the app. Users can also build and edit everything manually in the UI: browse and CRUD recipes, track their pantry, manage the grocery list, archive/restore past plans, and navigate from any meal directly to its recipe.

---

## Tech Stack

| Layer | Choice |
|---|---|
| Frontend | React + TypeScript (Vite) |
| Backend | Node.js + Express + TypeScript |
| Database | SQLite (via Prisma ORM) |
| MCP Connector | Node.js + TypeScript (stdio MCP server for Claude Desktop) |
| AI generation | `@anthropic-ai/sdk` (model `claude-sonnet-4-6`), used inside the MCP server |
| Styling | Tailwind CSS — Apple "Liquid Glass" design language (backdrop blur/saturate, glass shadow tokens) |

---

## Screens

### Screen 1 — Meal Plan

**Purpose:** View and manage the active meal plan — its grocery list and daily meal table — plus browse archived plans.

**Top bar:**
- **Active / History tabs** — switch between the active plan and archived plans. Switching tabs moves the selection to a plan belonging to that tab.
- **Plan selector dropdown** — pick any plan within the current tab (labelled by date, weeks, budget).
- **Start date** (active plans) — set the plan's start date; drives the "today" highlight and auto-navigates to the current week on load.
- **Export (.ics)** (active plans) — download the plan's meals as an all-day calendar feed anchored on the start date.
- **Archive** (active plans) — move the plan to history.
- **Restore as active** (history plans) — make a history plan active; the currently-active plan is swapped back to history (only one active plan at a time). The single-active invariant is enforced server-side (`POST /api/meal-plans/:id/restore` archives every other active plan in a transaction).
- **Delete** (history plans) — permanently delete an archived plan.
- **Push progress indicator** — spinner shown while a plan is loading.

**Grocery list panel:**
- Items grouped by store (Coles / Woolworths / Other), each with name, **quantity badge** (auto-prefixed with `×`), estimated price, and a running total vs the editable budget. The `estimatedPrice` is a **unit price**; a line's total is `unit price × quantity` when the quantity is a count (`2`, `3 cans`) — size descriptors (`500g`, `1.5kg`) count as one unit. This same rule is applied in the Insights totals and the MCP `withinBudget`/`estimatedTotal`, so all three agree.
- **Checkbox per item** — checking an item adds it to the pantry and persists the link in SQLite (`pantryItemId`); unchecking removes it from the pantry. State survives reloads, tab switches, and server restarts.
- **Check all / Uncheck all** — bulk add/remove every item to/from the pantry.
- **Add / edit / delete** grocery items inline.
- **Print** — opens a clean, printable grocery list (grouped by store, with checkboxes and totals) in a new window.

**Daily meal plan table:**
- Rows = days (Day 1 … Day N×7), columns = **Lunch / Dinner / kcal**.
- **kcal column** shows the day's total calories (lunch + dinner).
- **Today's row is highlighted** (timezone-aware) with a "Today" badge, when the plan's start date is set.
- Each meal is a **clickable link** to its recipe (Screen 3).
- **Drag-and-drop reschedule** — drag a meal onto any other lunch/dinner slot to swap the two (persisted server-side).
- **Cook** — a per-meal action that decrements matching pantry stock by the recipe's ingredients (auto-decrement); reports how many items were updated.
- **Weekly nutrition summary** — a footer showing the week's daily-average calories, protein, fiber, and carbs against the dietary-profile targets, each with a progress bar (green when the target is met).
- **Today's habit checklist** — a per-day strip (water, oats, protein) toggled and persisted in `localStorage` keyed by date.

---

### Screen 2 — Pantry Manager

**Purpose:** Track what groceries, spices, condiments, and staples the user already has. This data is passed to Claude at generation time so it isn't re-bought.

**Features:**
- Add / edit / delete pantry items (name, category, quantity, unit, **leftover**, expiry date — all optional except name/category).
- **Leftover field** — free-text remaining amount (e.g. "0.5kg", "half a can") for partially-used items; shown as a badge in the table.
- Categories: Staples, Spices, Proteins, Vegetables, Dairy, Canned goods, Other.
- Search and filter by category.
- Items marked "always stocked" are permanently excluded from grocery lists.
- **Move to grocery list** — push a pantry item back onto the active plan's grocery list (cart icon).
- **Batch select + delete** — select-all / per-row checkboxes and a "Delete N selected" action.
- **Expiry alerts** — items expiring within 5 days show an orange "In Nd" badge; expired items show a red "Expired Nd ago" / "Expires today" badge. An "Expiring soon (N)" filter pill (shown only when relevant) narrows to those items, sorted soonest-first.

**Data model:**
```
PantryItem {
  id, name, category, quantity, unit, leftover, alwaysStocked, expiryDate, updatedAt
}
```

---

### Screen 3 — Recipes

**Purpose:** Browse, view, and fully manage recipes.

**Features:**
- **Card grid** — recipe name, calories, protein, prep time, tags, optional **photo** thumbnail, and a **rating** badge.
- **Detail view** (also reached by clicking a meal in Screen 1):
  - Optional **photo** header
  - **Interactive star rating** (click to set, click again to clear; persisted)
  - **Servings scaler** — a stepper that scales all ingredient quantities live off the recipe's base servings
  - Ingredients with quantities
  - Step-by-step instructions
  - Nutritional summary (protein, fiber, carbs, calories — approximate)
  - **Personal notes** callout
  - Prep time and tags (e.g. high-protein, high-fiber, budget, quick)
- **Full CRUD** — create, edit, and delete recipes manually via a recipe modal (name, prep time, servings, macros, tags, image URL, notes, instructions, dynamic ingredient list). Deleting a recipe unlinks it from any meals first.

**Data model:**
```
Recipe { id, name, prepTime, instructions, tags, protein, fiber, carbs, calories,
         servings, rating, notes, imageUrl }
RecipeIngredient { id, recipeId, name, quantity, unit }
```

---

### Screen 4 — Insights

**Purpose:** Cost analytics across all plans (active + history).

**Features:**
- **Summary cards** — plans tracked, average estimated spend per plan, average actual spend per plan.
- **Per-plan breakdown** — Budget vs Estimated (sum of grocery prices) vs Actual, shown as comparison bars. Estimated turns orange when it exceeds budget.
- **Editable actual spend** — click to enter what was actually spent on each plan (persisted via `PATCH /api/meal-plans/:id`).

---

### Settings

A modal (gear icon) with two tabs:
- **Timezone** — IP-detected default (via `ipapi.co`), user-overridable, persisted to `localStorage`. Used for the "today" highlight on the meal table.
- **Dietary Profile** — daily targets (calories, protein, fiber, carbs) plus free-text preferences and allergies, persisted to the database (single-row `Profile`). Used by Claude when generating plans/recipes and to score the weekly nutrition summary.

---

## AI Integration (Claude Desktop → App via MCP Connector)

Claude Desktop talks to a dedicated stdio MCP server (`mcp-server/`) that bridges to the app's local REST API. Some tools also call the Anthropic API directly to generate content. The app itself has no knowledge of MCP.

### MCP Tools

Built with the modern MCP TypeScript SDK (`McpServer` + `registerTool`): Zod-validated inputs, tool annotations (`readOnlyHint`/`destructiveHint`/`idempotentHint`/`openWorldHint`), `structuredContent` + `outputSchema` on read tools, and actionable in-band error messages. Tools are service-prefixed (`mealprep_`) to avoid collisions with other MCP servers.

| Tool | Purpose |
|---|---|
| `mealprep_plan_week` | **One-shot workflow** — reads the kitchen, shops a Coles/Woolworths grocery list within budget for N weeks, builds recipes + the daily schedule, and pushes everything; archives the previous active plan. Folds in the dietary profile and uses up leftovers first. Returns rich `structuredContent` (planId, counts, estimatedTotal vs budget, withinBudget, excluded pantry items, used-up leftovers). *(archives the active plan — destructive hint)* |
| `mealprep_get_pantry_items` | Fetch all pantry items with full details (id, name, category, quantity, unit, leftover, alwaysStocked, expiryDate). Call this **before** generating a plan so stocked items are excluded. *(read-only)* |
| `mealprep_get_recipes` | List all saved recipes with full details. *(read-only)* |
| `mealprep_get_profile` | Fetch the dietary profile (daily targets + preferences + allergies) to tailor generated content. *(read-only)* |
| `mealprep_push_meal_plan` | Push a fully-formed meal plan JSON (grocery list + recipes + days) into the app. Does **not** archive the current plan. |
| `mealprep_generate_meal_plan` | Lower-level variant of `mealprep_plan_week` where the caller supplies `pantryItems` explicitly (instead of the tool reading the kitchen). Same generate-and-push pipeline. *(archives the active plan — destructive hint)* |
| `mealprep_generate_recipe` | AI-generate a single recipe from a natural-language description and save it. |
| `mealprep_edit_recipe` | Edit an existing recipe by id — partial fields including servings, rating, notes, and imageUrl; ingredients are a full replacement when provided. |
| `mealprep_suggest_for_expiring` | Read the pantry, pick items expiring soon or partially-used leftovers, and ask Claude for recipe ideas that use them up before they spoil. *(read-only)* |
| `mealprep_adjust_plan` | Apply a natural-language change to an existing plan ("make Wednesday dinner vegetarian", "add more protein this week") — Claude returns structured meal-slot swaps, applied in place. |

### Key Endpoints

| Method & path | Description |
|---|---|
| `POST /api/meal-plan` | Create a plan from a full plan payload (used by `mealprep_push_meal_plan` / `mealprep_generate_meal_plan`). |
| `GET /api/meal-plans?history=<bool>` | List active or archived plans. |
| `GET /api/meal-plans/:id` | Full plan with days + groceries. |
| `PATCH /api/meal-plans/:id` | Update budget / weeks / stores / startDate / actualSpend. |
| `POST /api/meal-plans/:id/archive` · `/restore` | Move a plan to / from history. |
| `POST /api/meal-plans/:id/swap-meals` | Swap two meal slots (drag-and-drop reschedule). |
| `DELETE /api/meal-plans/:id` | Permanently delete a plan. |
| `POST·PUT·DELETE /api/meal-plans/:id/groceries[/:itemId]` | Grocery item CRUD (incl. `quantity`, `pantryItemId`). |
| `GET·POST·PUT·DELETE /api/pantry[/:id]` | Pantry CRUD (idempotent delete). |
| `POST /api/pantry/consume` | Decrement pantry stock by a list of ingredients (used by "Cook"). |
| `GET·POST·PUT·DELETE /api/recipes[/:id]` | Recipe CRUD. |
| `GET·PUT /api/profile` | Read / upsert the single dietary profile. |
| `PATCH /api/meal-plans/:id/day/:dayNumber/slot/:slot` | Set a meal slot to a recipe (find-or-create by name); used by `mealprep_adjust_plan`. |
| `GET /api/export` · `POST /api/import[?replace=true]` | Full JSON backup / additive (or `replace`) restore. |
| `GET /api/_lan` | Loopback-only: LAN IPs + access token (for the phone-access QR code). |

**`POST /api/meal-plan` request body (abridged):**
```json
{
  "budget": 200,
  "weeks": 3,
  "stores": ["coles", "woolworths"],
  "pantryItems": ["rice", "oil"],
  "plan": {
    "groceryList": [{ "item": "Chicken breast 1.25kg", "store": "coles", "quantity": "2", "estimatedPrice": 17.50 }],
    "days": [{ "day": 1, "lunch": { "recipeName": "Chicken Rice Bowl", "recipeId": null }, "dinner": { "recipeName": "Tuna Pasta", "recipeId": null } }],
    "recipes": [{ "name": "Chicken Rice Bowl", "prepTime": 20, "instructions": "…", "ingredients": [{ "name": "Chicken breast", "quantity": 200, "unit": "g" }], "protein": 46, "fiber": 8, "carbs": 60, "calories": 650, "tags": ["high-protein", "quick"] }]
  }
}
```

---

## Data Models (Prisma Schema)

```prisma
model MealPlan {
  id          Int           @id @default(autoincrement())
  budget      Float
  weeks       Int
  stores      String
  startDate   DateTime?
  isHistory   Boolean       @default(false)
  actualSpend Float?        // user-entered actual spend, for cost analytics
  createdAt   DateTime      @default(now())
  days        Day[]
  groceries   GroceryItem[]
}

model Day {
  id        Int   @id @default(autoincrement())
  planId    Int
  dayNumber Int
  lunchId   Int?  @unique
  dinnerId  Int?  @unique
}

model Meal { id Int @id @default(autoincrement()); name String; recipeId Int? }

model Recipe {
  id Int @id @default(autoincrement())
  name String @unique
  prepTime Int; instructions String
  protein Float; fiber Float; carbs Float; calories Float
  tags String
  servings Int @default(1)   // base servings for the ingredient scaler
  rating Int?                // 1–5 stars
  notes String?              // personal notes
  imageUrl String?           // optional photo
  ingredients RecipeIngredient[]
}

model RecipeIngredient { id Int @id @default(autoincrement()); recipeId Int; name String; quantity Float; unit String }

model GroceryItem {
  id Int @id @default(autoincrement())
  planId Int; name String; store String
  quantity String?           // free-text qty/size, displayed as "× <value>"
  estimatedPrice Float
  pantryItemId Int?          // links a checked grocery item to its pantry entry
}

model PantryItem {
  id Int @id @default(autoincrement())
  name String; category String
  quantity Float?; unit String?
  leftover String?           // remaining amount, e.g. "0.5kg"
  alwaysStocked Boolean @default(false)
  expiryDate DateTime?; updatedAt DateTime @updatedAt
}

model Profile {                // single row, id always = 1
  id Int @id @default(1)
  dailyCalories Float?; dailyProtein Float?; dailyFiber Float?; dailyCarbs Float?
  preferences String?; allergies String?
  updatedAt DateTime @updatedAt
}
```

---

## Non-Functional Requirements

- **Local only** — no authentication, no cloud deployment, single user. The backend binds to `127.0.0.1` only (overridable via `HOST`), so it is never exposed on the LAN.
- **Ports:** frontend `3000`, backend `3001`; CORS enabled for local dev.
- **Persistence:** all data in a local SQLite file (`dev.db`); schema changes via Prisma migrations.
- **Resilience:** a global Express error handler plus process-level `unhandledRejection` / `uncaughtException` guards ensure a single failed query can't crash the server (which would empty the UI). Idempotent deletes where records may already be gone.
- **Request integrity:** `:id` route params are validated (`parseId`); meal-swap and grocery-item routes verify the resource belongs to the plan in the URL; the single-active-plan invariant is enforced in the restore transaction.

### Hardening (2026-06-27)

- Grocery totals (grocery panel, Insights, and the MCP `estimatedTotal`/`withinBudget`) now share one `unit price × quantity` rule.
- AI generation (plan + recipe) now uses **forced tool-use** for structured output instead of prompt-and-parse JSON, eliminating markdown-fence / truncated-JSON parse failures.
- The generation prompt no longer instructs the (offline) generation model to "fetch live prices"; real prices are supplied by the orchestrating Claude via `currentDeals`.
- Pantry "Cook" matching picks the tightest name match (`rice` decrements `Rice`, not `Rice flour`).
- Server tests cover plan/grocery ownership, the single-active restore, and consume matching (26 tests); the client and MCP server gained unit tests for the shared pricing, recipe-step, date, and generation helpers.

---

## Mobile access & data (2026-06-28)

- **Phone access (opt-in LAN + token).** The app is localhost-only by default. Start it with `MEAL_PREP_LAN=1` (e.g. `MEAL_PREP_LAN=1 meal-prep`, or `MEAL_PREP_LAN=1 npm run dev`) to bind `0.0.0.0`; non-loopback requests then require a random access token. Settings → **Phone** shows a QR code (`http://<lan-ip>/?token=…`) to open the app on your phone. A `HOST` env var overrides the bind address for advanced setups.
- **Installable PWA.** A web manifest + service worker (using the app icon) let you "Add to Home Screen"; the worker caches the app shell and the last-loaded plan so the grocery list is still **viewable offline** at the supermarket. (Offline check/uncheck queuing is a known follow-up.)
- **Responsive UI.** The meal-plan split panels stack on narrow screens with larger touch targets — a de-facto "shopping mode".
- **Backup / restore.** Settings → **Data** exports a full JSON snapshot (recipes, pantry, plans, profile) and restores it — additive by default, or *replace* mode to wipe first.
- **AI resilience.** Generation tools now **retry transient** Anthropic/network errors with backoff (forced structured output remains), so a momentary hiccup no longer kills a plan-week.

---

## Feature History

All recommended features have been implemented.

### ✅ High value, low effort
- ~~Expiring-soon alerts~~ — pantry expiry badges, "Expiring soon" filter, soonest-first sort.
- ~~Persistent dietary profile~~ — DB-backed targets/preferences/allergies, used by `mealprep_generate_meal_plan`.
- ~~Printable / shareable grocery list~~ — clean print view grouped by store.
- ~~Weekly nutrition summary~~ — daily-average macros vs targets with progress bars.

### ✅ High value, medium effort
- ~~Leftover-aware generation~~ — `mealprep_generate_meal_plan` surfaces partially-used pantry items and instructs Claude to use them up first.
- ~~Cook & auto-decrement pantry~~ — per-meal "Cook" action decrements matching pantry stock via `POST /api/pantry/consume`.
- ~~Cost analytics~~ — the Insights screen: budget vs estimated vs (editable) actual spend, with averages.
- ~~Drag-and-drop meal rescheduling~~ — drag meals between slots; swap persisted via `POST /api/meal-plans/:id/swap-meals`.

### ✅ Nice-to-have / polish
- ~~Recipe servings & scaling~~ — live ingredient scaler on the recipe detail view.
- ~~Recipe ratings & notes~~ — interactive star rating and a personal-notes field.
- ~~Calendar export (.ics)~~ — "Export" downloads the plan's meals as all-day calendar events.
- ~~Recipe photos~~ — optional `imageUrl` shown on cards and detail.
- ~~Hydration / habit checklist~~ — per-day habit strip persisted in `localStorage`.

### Possible next steps (not yet built)
- **Auto-tag high-protein / high-fiber recipes** from macros instead of manual tags.
- **Per-item price history** charts (the Insights screen currently tracks plan-level spend).
- **Recipe import** from a URL or photo via Claude.
- **Multi-week shopping** — split the grocery list by week to shop incrementally.
