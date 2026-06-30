# Meal Prep — Architecture

A local, single-user meal-prep planner. Claude Desktop generates weekly plans
(natural language → grocery list, recipes, daily schedule) and pushes them into
the app over an MCP bridge. The app itself is a viewer + editor: manage the
active plan and history, shop the grocery list, track the pantry, browse/edit
recipes, and review cost insights.

> **Status of this doc:** reflects the code as of 2026-06-27. The original design
> spec (`docs/superpowers/specs/2026-06-26-meal-prep-app-design.md`) described a
> smaller app (2 MCP tools, no AI generation, no history/insights); the code has
> since grown well beyond it. This document supersedes the spec's architecture
> section. `REQUIREMENTS.md` remains the authoritative feature list.
>
> **Roadmap (2026-07-01):** a hosted **multi-user SaaS migration** is planned —
> see
> [`docs/superpowers/specs/2026-07-01-multi-user-saas-migration-design.md`](docs/superpowers/specs/2026-07-01-multi-user-saas-migration-design.md).
> The local-first architecture below remains accurate for the present code.

---

## 1. System overview

Four independent pieces, three of them Node/TypeScript packages plus a macOS
launcher:

```
┌──────────────────────────────────────────────────────────────┐
│  Claude Desktop  (the orchestrating agent)                    │
│  • web-searches Coles/Woolworths specials                     │
│  • calls meal-prep MCP tools in natural language              │
└───────────────┬──────────────────────────────────────────────┘
                │ stdio (JSON-RPC over MCP)
┌───────────────▼──────────────────────────────────────────────┐
│  mcp-server/   Node + TypeScript, stdio transport              │
│  • 10 `mealprep_*` tools (pantry/recipes/profile reads,      │
│    plan push/generate, recipe gen/edit, expiring-use ideas,  │
│    natural-language plan edits)                              │
│  • generation tools call the Anthropic API (@anthropic-ai/sdk)│
│  • thin HTTP bridge to the REST API on :3001                  │
└───────────────┬──────────────────────────────────────────────┘
                │ HTTP  (localhost:3001/api/*)
┌───────────────▼──────────────────────────────────────────────┐
│  server/   Express + TypeScript + Prisma  →  SQLite (dev.db)   │
│  • REST API (plans, groceries, pantry, recipes, profile)      │
│  • also serves the built client in "app mode"                 │
└───────────────┬──────────────────────────────────────────────┘
                │ HTTP  (localhost:3001 in app mode, :3000 in dev)
┌───────────────▼──────────────────────────────────────────────┐
│  client/   React 18 + TypeScript + Vite + Tailwind             │
│  • 4 screens (Meal Plan, Pantry, Recipes, Insights) + Settings│
└──────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────┐
│  bin/   `meal-prep` launcher (Node) + macOS .app bundle maker │
│  • single-command boot: deps → migrate → build → serve        │
└──────────────────────────────────────────────────────────────┘
```

**Two run modes:**

| Mode | Start | Client served from | Hot reload |
|---|---|---|---|
| **App** (everyday) | `meal-prep` (or the `.app`) | server on **:3001** | no |
| **Dev** (two terminals) | `cd server && npm run dev` + `cd client && npm run dev` | Vite on **:3000** → proxies to :3001 | yes |

The server conditionally serves `client/dist` only if the build exists
(`server/src/app.ts:33`), so the same binary works in both modes.

---

## 2. Package-by-package

### 2.1 `server/` — Express + Prisma (~830 LOC)

```
server/src/
├── index.ts          # boots Express on PORT (default 3001); process-level guards
├── app.ts            # createApp(): middleware, routers, static client, error handler
├── lib/
│   ├── prisma.ts     # singleton PrismaClient (cached on globalThis in dev)
│   └── http.ts       # asyncHandler, HttpError, parseId
└── routes/
    ├── mealPlan.ts   # plans, archive/restore, swap-meals, groceries, .ics-free CRUD
    ├── pantry.ts     # pantry CRUD + /consume (cook → decrement stock)
    ├── recipes.ts    # recipe CRUD (ingredients as full replacement on PUT)
    └── profile.ts    # single-row dietary profile (upsert)
```

**Request lifecycle.** Every route handler is wrapped in `asyncHandler`
(`lib/http.ts:8`) so a rejected promise forwards to the centralized error
middleware instead of hanging the request (Express 4 does not propagate async
rejections on its own). The error middleware (`app.ts:46`) maps:

| Source | → HTTP |
|---|---|
| `HttpError(status, msg)` | that status + message |
| Prisma `P2025` (record not found) | 404 |
| Prisma `P2002` (unique violation) | 409 |
| Prisma `P2003` (FK failure) | 400 |
| anything else | 500 (logged) |

**Resilience pattern.** `index.ts` installs `unhandledRejection` /
`uncaughtException` handlers that log-and-continue, so a stray async error can
never kill the server (which would blank the UI for every connected client).
Combined with **idempotent deletes** (`deleteMany`, used for pantry, recipes,
groceries) and a **10 MB JSON body limit** (`app.ts:24`), the server degrades
gracefully under malformed/missing data.

**Transactions.** Multi-step writes run in `prisma.$transaction`:
plan creation (recipes → plan → meals → days, `mealPlan.ts:54`), meal swap
(clear-then-reassign to dodge the unique constraint on `lunchId`/`dinnerId`,
`mealPlan.ts:148`), recipe ingredient replacement (`recipes.ts:62`), and
pantry `/consume` (`pantry.ts:31`).

### 2.2 `client/` — React + Vite (~3,300 LOC)

```
client/src/
├── main.tsx · App.tsx        # entry; router + TimezoneProvider + Sidebar layout
├── api/client.ts             # typed fetch wrapper + all endpoint methods
├── contexts/TimezoneContext  # IP-detected, user-overridable, localStorage-persisted TZ
├── pages/
│   ├── MealPlan.tsx          # active/history tabs, plan selector, polling, .ics export
│   ├── Pantry.tsx            # search/filter, batch select+delete, expiring-soon, →grocery
│   ├── Recipes.tsx           # grid ↔ detail (route /recipes/:id), CRUD modal
│   └── Insights.tsx          # budget vs estimated vs actual across all plans
└── components/
    ├── GroceryPanel.tsx      # store-grouped list, check→pantry, print, budget edit
    ├── MealTablePanel.tsx    # weekly table, drag-swap, Cook, nutrition summary, habits
    ├── PantryTable.tsx · PantryModal.tsx
    ├── RecipeCard.tsx · RecipeDetail.tsx · RecipeModal.tsx
    ├── SettingsModal.tsx · Sidebar.tsx
```

**State management.** No external store — local `useState` per page, with two
cross-cutting pieces in context (`TimezoneContext`). Data is fetched via the
typed `api` object (`api/client.ts:137`); there is no global cache, so pages
re-fetch on mount. The Meal Plan page **polls** `GET /meal-plans` (+ history)
every 5 s (`MealPlan.tsx:67`) so a freshly pushed plan appears without a manual
refresh; selection auto-advances only on the Active tab (a ref mirrors `tab`
into the polling closure to avoid stale captures).

**Design system.** Tailwind with a custom `apple.*` palette, radius tokens
(`card`/`btn`/`pill`), and "liquid glass" shadow/backdrop tokens
(`client/tailwind.config.js`). The look is translucent white surfaces over a
soft gradient, SF-system typography, Apple-blue accents.

### 2.3 `mcp-server/` — MCP bridge + AI generation (638 LOC, single file)

Stdio MCP server built on the modern SDK (`McpServer` + `registerTool`). It has
two roles:

1. **Bridge** — `appFetch()` (`index.ts:28`) proxies to the REST API with a
   30 s timeout and turns HTTP failures into actionable in-band messages.
2. **Generator** — for `mealprep_plan_week` / `mealprep_generate_meal_plan` /
   `mealprep_generate_recipe`, it calls the Anthropic API (`claude-sonnet-4-6`),
   parses the JSON response, and pushes the result.

**Tool catalog** (all service-prefixed `mealprep_`, Zod-validated, annotated
with `readOnlyHint`/`destructiveHint`/`idempotentHint`):

| Tool | Kind | Notes |
|---|---|---|
| `mealprep_get_pantry_items` | read | structuredContent + outputSchema |
| `mealprep_get_recipes` | read | structuredContent |
| `mealprep_get_profile` | read | |
| `mealprep_push_meal_plan` | write | caller supplies the whole plan |
| `mealprep_generate_meal_plan` | write+AI | caller supplies pantry names |
| `mealprep_plan_week` ⭐ | write+AI | one-shot: reads kitchen, generates, pushes, archives |
| `mealprep_generate_recipe` | write+AI | one recipe from a description |
| `mealprep_edit_recipe` | write | partial update, idempotent |
| `mealprep_suggest_for_expiring` | read+AI | recipe ideas for soon-to-expire / leftover pantry items |
| `mealprep_adjust_plan` | write+AI | natural-language plan edit → structured meal-slot swaps, applied in place |

**Generation pipeline** (`generateAndPushPlan`, `index.ts:165`) — order matters
for safety:

1. Read pantry + leftovers + active-plan snapshot + dietary profile.
2. Generate the plan via Claude (folding in `currentDeals` if provided).
3. **Push** the new plan (creates a new active plan).
4. **Archive** the previously-active plans — *only after* a successful push, so
   a generation/push failure never loses the current active plan.

Generation requires `ANTHROPIC_API_KEY` in the MCP server's env (checked up
front by `requireAnthropicKey`).

### 2.4 `bin/` — launcher & macOS bundle

- **`meal-prep.mjs`** — the `meal-prep` command. On first run: install deps,
  `prisma generate` + `migrate deploy`, build client + server, then `node` the
  server in `production` mode and open the browser. Subsequent runs skip work
  that's already done and start in ~1 s. If already running, it just opens the
  browser. Flags: `--rebuild`, `--no-open`.
- **`make-macos-app.sh`** — generates a `Meal Prep.app` bundle whose executable
  re-exports `PATH` (so `node`/`npx` resolve under Finder's minimal PATH) and
  `exec`s the launcher. Bakes in absolute paths to the repo and `node`, so it
  must be rebuilt after moving the repo or changing Node versions.

---

## 3. Data model (Prisma → SQLite)

```
MealPlan 1───* Day            Day.lunch/dinner → Meal (1:1, @unique FKs)
        └───* GroceryItem     GroceryItem.pantryItemId → PantryItem (loose link)

Meal *──? Recipe 1───* RecipeIngredient
                         (onDelete: Cascade)

PantryItem   (independent — no FKs)
Profile       (single row, id = 1)
```

Key shapes and intent:

- **`MealPlan`** — `stores` and `tags` are stored as comma-joined strings
  (SQLite has no native array). `isHistory` toggles active vs archived.
- **`Day`** — `lunchId`/`dinnerId` are `@unique`, so each `Meal` row is
  referenced by at most one slot. The swap handler clears both slots before
  reassigning to avoid mid-swap collisions.
- **`GroceryItem.pantryItemId`** — the persisted link that powers
  check→add-to-pantry / uncheck→remove. Survives reloads, tab switches, restarts.
- **`Recipe.servings`** — base servings; the detail view scales ingredient
  quantities live by `servings / baseServings`.
- **`Profile`** — single row (`id = 1`, `@default(1)`), upserted; read by the
  MCP generator and used to score the weekly nutrition summary.

Migrations live in `server/prisma/migrations/` (7 to date). The DB file is
`server/prisma/dev.db` (gitignored).

---

## 4. Key data flows

### 4.1 Plan generation (the headline flow)
Claude Desktop → `mealprep_plan_week` → reads kitchen + profile → Anthropic API
builds JSON plan → `POST /api/meal-plan` (transaction: upsert recipes, create
plan + groceries, create meals + days) → archive prior active plans → return
`structuredContent` (planId, counts, estimatedTotal, withinBudget, …) → client
polls within 5 s and renders the new active plan.

### 4.2 Grocery ↔ Pantry linking
Check a grocery item → `POST /api/pantry` (creates a PantryItem) → `PUT
/api/meal-plans/:id/groceries/:itemId { pantryItemId }` (stores the link).
Uncheck reverses both (idempotent pantry delete). "Check all" fans these out in
parallel; the checked state is derived purely from `pantryItemId !== null`, so
it's always consistent with the DB.

### 4.3 "Cook" → auto-decrement pantry
Per-meal Cook → fetch recipe → `POST /api/pantry/consume` with its ingredients →
server matches each ingredient to a pantry row by **bidirectional
case-insensitive substring**, decrements `quantity` when units align, otherwise
records usage in `leftover`. Always-stocked items are never reduced.

### 4.4 Drag-and-drop reschedule
Drag a meal onto another lunch/dinner slot → `POST /api/meal-plans/:id/swap-meals`
→ transaction clears both slots, then reassigns (sidestepping the unique
constraint) → client refreshes.

### 4.5 Restore-as-active (single active invariant)
The client (`MealPlan.tsx:110`) archives every currently-active plan then calls
restore; the `POST /api/meal-plans/:id/restore` endpoint **re-enforces** it
server-side (archives all active plans in a transaction before promoting the
target), so the invariant holds even for direct API callers.

---

## 5. API surface (server)

| Resource | Methods |
|---|---|
| Meal plans | `POST /api/meal-plan`, `GET /api/meal-plans[?history=]`, `GET/PATCH/DELETE /api/meal-plans/:id`, `…/archive`, `…/restore`, `…/swap-meals`, `…/groceries[/:itemId]`, `PATCH …/day/:day/slot/:slot` |
| Pantry | `GET/POST /api/pantry`, `PUT/DELETE /api/pantry/:id`, `POST /api/pantry/consume` |
| Recipes | `GET/POST /api/recipes`, `GET/PUT/DELETE /api/recipes/:id` |
| Profile | `GET/PUT /api/profile` |
| Data | `GET /api/export`, `POST /api/import[?replace=true]` (backup / restore) |
| System | `GET /api/_lan` (loopback-only: LAN IPs + access token) |

### Mobile / PWA

The app is **localhost-only by default**. Opt into phone access with
`MEAL_PREP_LAN=1` (binds `0.0.0.0`); non-loopback requests then require the
random access token surfaced by `GET /api/_lan`. The desktop renders a QR code
(Settings → Phone) for `http://<lan-ip>/?token=…`. A web manifest + service
worker make the app installable and keep the last plan viewable offline; the
client captures `?token` into `localStorage` and sends `x-mealprep-token` on
every request. **Note:** the API stays same-origin (client served from `:3001`),
so no CORS change was needed for the LAN case.

SPA fallback (`app.ts:37`) serves `index.html` for any non-`/api` GET so deep
links like `/recipes/:id` work on refresh.

---

## 6. Conventions worth preserving

- **Validation at the edge:** `parseId` rejects non-positive-int ids with 400;
  `parseDate` rejects bad dates with 400. Route bodies are checked before any
  DB call.
- **Idempotent deletes** everywhere a record may already be gone.
- **Transaction-per-multi-step-write** — never partial state.
- **Typed end-to-end:** server `strict` TS, shared-ish types re-declared in
  `client/src/api/client.ts` (no shared package — see §7).
- **MCP tools are self-describing:** rich `description`s tell the orchestrating
  Claude *when* to call them (e.g., "web-search Coles/Woolworths *before*
  calling, paste into `currentDeals`").
- **Logs to stderr only** in the MCP server (stdout carries the protocol).

---

## 7. Testing, config & known limitations

**Testing.** `server/` uses Vitest + supertest with a mocked Prisma — 17 tests
covering happy paths + the error-mapping matrix (P2002→409, P2025→404, bad
id→400). `client/` has the Vitest/RTL/jsdom infra wired up but **no component
tests yet**. `mcp-server/` has no tests.

**Config.** `server/.env` (`DATABASE_URL="file:./dev.db"`) is committed on
purpose (`.gitignore` re-includes it). `dev.db` is gitignored. Ports: backend
3001, client dev 3000. CORS allows `http://localhost:*` only.

**Known limitations / non-goals** (intentional for a local single-user app):
- **No auth, no multi-user** — by design. The backend binds to `127.0.0.1` so it
  is never exposed on the LAN.
- **No shared types package** — client and server each declare their own
  interfaces; they can drift. The pricing math is therefore mirrored across the
  client (`src/lib/pricing.ts`) and the MCP server (`src/generate.ts`).
- **Single-active-plan invariant** is enforced server-side in the restore
  transaction (every other active plan is archived first).
- **AI generation** uses forced tool-use (Anthropic `tool_choice`) for structured
  output — robust against markdown/truncated-JSON — but has no automatic retry on
  a transient API failure.
- **Timezone scope:** the meal "today" highlight and the per-day habit checklist
  both follow the user-selected timezone (Settings).

---

## 8. Where to look first

| If you're changing… | Start in |
|---|---|
| Plan push/archive/restore/swap | `server/src/routes/mealPlan.ts` |
| Pantry consume logic | `server/src/routes/pantry.ts` (`/consume`) |
| Recipe ingredient scaling | `client/src/components/RecipeDetail.tsx` |
| MCP tools / AI prompts | `mcp-server/src/index.ts` |
| Grocery total / pricing | `client/src/lib/pricing.ts` (source of truth) — mirrored in `mcp-server/src/generate.ts`; used by GroceryPanel, Insights, and the MCP `estimatedTotal` |
| Theming / glass tokens | `client/tailwind.config.js` |
| Schema / migrations | `server/prisma/schema.prisma` + `server/prisma/migrations/` |
