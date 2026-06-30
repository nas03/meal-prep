# Meal Prep — UI Overhaul ("Today" direction)

- **Date:** 2026-06-30
- **Status:** Approved (design); ready for implementation plan
- **Target app:** `meal-prep/client` — React + TypeScript + Vite + Tailwind + react-router
- **Source of truth:** `design_handoff_meal_prep_overhaul/README.md` (authoritative) + `Meal Prep — Today.dc.html` prototype (exact spacing/states) + `screenshots/*.png`. This spec restates only what's needed to drive implementation; defer to the README/prototype for exact pixel values.

## Goal

A full visual + navigation overhaul that keeps every existing feature but reorganizes the app around a focus-first **"Today"** home, splits the meal plan into **Today** + **Week**, promotes the grocery list to its own **Shop** view, and replaces the cold Apple-glass styling with a warm editorial **cookbook** aesthetic (paper background, Newsreader serif headings, Hanken Grotesk UI, herb-green primary, terracotta accent).

Six views — Today, Week, Shop, Recipes, Recipe detail, Insights — plus a labelled left rail (desktop) that collapses to a bottom tab bar (mobile, <760px).

## Confirmed decisions

1. **Pantry disposition — keep route + link from Settings.** The 5-tab nav has no Pantry tab. Keep `/pantry` as a working route (restyle to new tokens), reachable from the Settings modal and via small "Pantry" links on Today/Shop. Preserves all Pantry features (search, categories, expiry, batch delete, move-to-grocery).
2. **Insights — prototype cards + keep actualSpend.** Build the 3 prototype cards (Spend-vs-budget mini-chart, Protein-target donut, Most-cooked recipes) as the primary layout, and preserve the editable `actualSpend` inside the Spend-vs-budget card so no tracked data/feature is lost.
3. **Today vs Week — two routes + shared Plan context.** `/` = Today, `/week` = Week. Lift existing `MealPlan.tsx` plan state into a `PlanProvider` context shared by Today/Week/Shop. Plan-selector chrome lives in the Week header; Today is selector-free (manage plans in Week).

## Architecture & routing

```
<TimezoneProvider>
  <RouterProvider>
    <Layout>                            // Nav shell + <Outlet/> + scroll-to-top-on-route-change
      <Route element={<PlanLayout/>}>   // <PlanProvider><Outlet/></PlanProvider>  (shared plan state; scoped 5s poll)
        <index>   → <Today/>            // "/"
        /week     → <Week/>
        /shop     → <Shop/>
      </Route>
      /recipes      → <Recipes/>
      /recipes/:id  → <Recipes/>        // detail view; rail stays highlighted on "Recipes"
      /insights     → <Insights/>
      /pantry       → <Pantry/>         // kept; reachable via Settings + links
    </Layout>
```

### `PlanContext` (new — `src/contexts/PlanContext.tsx`)
Lifts the entirety of today's `MealPlan.tsx` state and handlers, unchanged in behavior:

- **State:** `tab` (`active` | `history`), `summaries`, `historySummaries`, `selectedId`, `plan`, `loading`, `editingDate`, `latestPlanIdRef`, `tabRef`.
- **Lifecycle:** `loadSummaries()` (polls every 5s via `api.mealPlans.list` + `listHistory`; auto-advances selection on Active tab only — never hijacks while browsing History), `useEffect([selectedId])` → `api.mealPlans.get`.
- **Handlers (verbatim logic):** `switchTab`, `refreshPlan`, `handleStartDateChange`, `handleArchive`, `handleRestore`, `handleDeleteHistory`, `handleExportICS` (.ics builder).
- **Exposed via `usePlan()` hook.** Wrapped by `PlanLayout` so only plan-consuming routes mount it (polling scoped to Today/Week/Shop); Recipes/Insights/Pantry fetch independently and stay outside.

### `Layout` (`src/App.tsx`)
Renders the Nav shell + `<Outlet/>`. `<main>` uses `nav:ml-[92px]` to clear the desktop rail and mobile bottom-padding to clear the bottom bar. A `useEffect` on `location.pathname` scrolls to top on every navigation (prototype behavior).

## Design tokens

### `tailwind.config.js` — `theme.extend`
Replace the `apple.*` palette entirely. New colors (exact hex from README):

| Token | Value(s) |
|---|---|
| `paper` | `#F4F0E7` |
| `surface` | `#FFFFFF` |
| `surfaceWarm` | `#FBF8F1` (rail, table header) |
| `surfaceWarmLight` | `#FFFDF8` (modal) |
| `ink` | `#221F1A` |
| `ink2` | `#33302A` (secondary-strong; alt `#4A453B`) |
| `muted` | `#8C8579` |
| `faint` | `#A39B89` (alt `#B6AE9C`) |
| `hairline` / `hairlineControl` / `hairlineRow` | `#EDE6D7` / `#E7E0D2` / `#F1EBDD` |
| `herb.DEFAULT` | `#2E6B4A` (primary actions, active nav, links, progress) |
| `herb.ink` | `#245C3E` |
| `herb.soft` | `#E8F0E8` (active nav bg) |
| `herb.deep` | `#27432F` (dark panels: Today's plate, budget) |
| `herb.light` | `#7FBF8E` (met-target bars, ring fill, checks) |
| `herb.lighter` | `#9FE0AE` (ring fill) |
| `terra` | `#C5632F` (Cook CTA, kickers, "Today" badge) |
| `star` | `#E0A52E` (rating stars) |
| `coles` | `#C53A2B` |
| `woolies` | `#2E7D32` |
| Note colors | `noteBg #F8EFE0`, `noteBorder #ECD9BE`, `noteText #7A5A1E` |
| Tag colors | high-protein `#E7EEF6`/`#3A6BA8`; high-fiber `#E6F0E6`/`#2E7D43`; quick `#F8EFD8`/`#A9821F`; budget `#F6E7DC`/`#B4582A`; default `#F1EBDD`/`#8C8579` |

- `fontFamily.display = ['Newsreader', 'Georgia', 'serif']`; `fontFamily.sans = ['Hanken Grotesk', 'system-ui', 'sans-serif']`.
- `boxShadow`: `card` = `0 1px 2px rgba(34,31,26,.04), 0 22px 40px -28px rgba(34,31,26,.28)`; `btn` = `0 6px 14px -7px rgba(<accent>,.8)` (green/terra variants); `modal` = `0 30px 70px -20px rgba(34,31,26,.5)`.
- `borderRadius`: cards 18–22, controls/buttons 10–11, inputs 10, pills 20, full circle for avatars/checks.
- Custom screen **`nav: '760px'`** → desktop rail uses `nav:`, mobile bar uses `max-nav:`. No JS width checks.

### `index.css` + `index.html`
- `index.html`: `<link rel="preconnect">` + the Google Fonts link (confirmed: `Newsreader:opsz,wght@6..72,400;6..72,500;6..72,600&family=Hanken Grotesk:wght@400;500;600;700&display=swap`).
- `index.css`: `body { background: paper; color: ink; font-family: sans; }`; remove the old `#f5f5f7`/`-apple-system` base. Keep `@tailwind` directives.

## Nav shell (`Sidebar.tsx` → labelled rail + mobile bars)

- **Desktop (`nav:`):** fixed 92px `surfaceWarm` column, right hairline. Green rounded (13px) 40px logo. Five buttons (icon + 10.5px label, 60×58): **Today** (sun) · **Week** (calendar) · **Shop** (basket) · **Recipes** (book) · **Insights** (chart). Active = `herb.soft` bg + `herb` icon/label; inactive = `muted`. Settings gear + user avatar pinned bottom (`mt-auto`).
- **Mobile (`max-nav:`):** rail hidden; compact top bar (logo + "Mise" wordmark + avatar) + fixed bottom tab bar (`grid-cols-5`); active `herb`, inactive `faint`.
- Recipes detail keeps "Recipes" highlighted (NavLink `end` handling on `/recipes`).

## Views

### 1. Today — `pages/Today.tsx` (new), route `/`
Purpose: "what do I cook now?" Reads `usePlan()` → `plan`; derives `todayDayNumber` via `lib/date.getTodayDayNumber(plan.startDate, timezone)` + `useTimezone()`.

- **Header:** terracotta kicker ("Week {n} · plan starts {date}"), Newsreader H1 (44px) = **day name**, muted subtitle (date + the two meal names), "View full week" button → `/week`.
- **Hero grid** (`nav:grid-cols-[1.15fr_0.85fr]`, 1 col mobile):
  - **Meals card** (surface, r22): two stacked rows (Lunch / Dinner) separated by hairline. Each = 104px square photo (`recipe.imageUrl`, graceful empty state) + green slot label (11px/700 tracked) + prep mins + meal name (Newsreader 23px, links to recipe) + macros line ("{kcal} kcal · {protein}g protein · {fiber}g fiber") + **Cook** (terra, leaf icon) and **Recipe** (paper-fill) buttons.
  - **Today's plate card** (`herb.deep`, r22): **CalorieRing** (104px conic-gradient `herb.lighter` fill vs translucent track; center shows total kcal Newsreader + "/ target KCAL") + three horizontal **macro bars** (Protein/Fiber/Carbs, "value / target g", fill `herb.light` when met else `#C9E0CE`), hairline divider, then **Today's habits** chips (toggle; done = `herb.light` solid + check, undone = translucent outline).
- **Coming up** (below hero): "COMING UP THIS WEEK" label + vertical timeline (2px left rule `#E2DAC9`, dots) listing the next 3 days — day-of-month (Newsreader) + weekday + lunch/dinner names + day kcal.
- **Cook** action: `api.recipes.get(recipeId)` → `api.pantry.consume(ingredients)` → toast "Cooked {name} — pantry stock updated". Disabled affordance if no `recipeId`.
- **Empty states:** no plan → friendly empty (link to Week / generate via Claude Desktop). Plan exists but no start-date / today out of range → prompt to set a start date in Week (or fall back gracefully).
- Habits reuse the existing localStorage map keyed by `meal-prep-habits-{YYYY-MM-DD}` (via `formatTodayYMD(timezone)`).

### 2. Week — `pages/Week.tsx` (new) + `components/MealTablePanel.tsx` (restyle), route `/week`
The existing meal board, restyled. **Two-row header:**
- Row 1 (prototype-clean): kicker ("The plan · {weeks} weeks · ${budget}"), H1 "Week {n}" (Newsreader), subtitle (start date), week stepper (‹ "Wk {n}/{total}" ›; arrows disable at bounds).
- Row 2 (plan management, from today's `MealPlan.tsx` top bar): Active/History tabs, plan dropdown, editable start-date; Restore/Delete on history. Reads/writes via `usePlan()`. (Export .ics + Archive live in the footer, per the prototype — no duplication.)
- **Board** (surface card, r20): header row `grid-cols-[120px_1fr_1fr_78px]` → DAY/LUNCH/DINNER/KCAL on `surfaceWarm`; today's row tinted `#F3F7F1` with 3px inset `herb` left border + terra **TODAY** pill; each meal cell = 6-dot drag grip + green-underline meal link (→ recipe) + cook (leaf) icon button; day kcal right-aligned, `herb` on today.
- **Drag-to-reschedule:** HTML5 drag; drop swaps two slots via `api.mealPlans.swapMeals({fromDayId, fromSlot, toDayId, toSlot})`, then refresh. (Desktop only — mobile parity same as today.)
- **Daily average · this week:** 4 macro cards (Calories/Protein/Fiber/Carbs) — "avg / target unit" (Newsreader, `herb` when ≥ target) + progress bar (`herb.light` when met). Reuses `NutritionSummary` (restyle).
- Footer: **Export to calendar** (.ics) and **Archive plan**.

### 3. Shop — `pages/Shop.tsx` (new) + `components/GroceryPanel.tsx` (restyle), route `/shop`
The grocery list promoted to its own view. Reads `usePlan()` → `plan` + `refreshPlan`.
- **Header:** kicker ("Week {n} shop"), H1 "Grocery list", actions **Check all/Uncheck all**, **Print** (icon), **Add** (herb green).
- **Budget panel** (`herb.deep`, r18): big "$spend" (Newsreader) + "/ $budget budget" (**inline-editable** → `api.mealPlans.update({budget})`), "{checked} of {total} bought", progress bar (green gradient, spend/budget). Spend/totals via `lib/pricing` (`lineTotal`, `sumTotals`).
- **Store groups** (surface cards r18, fixed order **Coles → Woolworths → other**): brand-tinted header (Coles `#FBEDEB`/`coles`, Woolworths `#EBF5EC`/`woolies`) — colored dot + name + "checked/count" badge + subtotal. Each row: checkbox (checked = `herb` + white tick, unchecked = outline), name (line-through + muted when checked), optional "× qty" pill, price (tabular), edit + delete icons.
- **Check/uncheck:** mirrors today's app — checking creates a pantry item (`api.pantry.create`) and sets `pantryItemId` (`api.mealPlans.updateGrocery`); unchecking deletes it and clears `pantryItemId`. "Checked" = `pantryItemId !== null`. Per-store and total counts update live.
- **Add/Edit modal** (restyle `GroceryItemModal`): Name, Qty/size, Unit price, and a **store segmented control** (Coles red / Woolworths green / other). Validation: name required + price a valid number ≥ 0 (else toast). Save → `addGrocery`/`updateGrocery`; delete (row trash) → `deleteGrocery`. **Print** opens a clean printable list grouped by store in a new window (preserve `handlePrint`).
- `togglingIds`/`deletingIds`/`bulkBusy`/budget-edit state preserved.

### 4. Recipes — `pages/Recipes.tsx` + `components/RecipeCard.tsx` (restyle), route `/recipes`
- **Header:** kicker ("Your kitchen"), H1 "Recipes", **New recipe** (herb green).
- **Filter chips:** All (active, dark) / Quick / High-protein / High-fiber — wired to real tag filtering (`recipe.tags`).
- **Grid:** `repeat(auto-fill, minmax(230px,1fr))`, gap 16, 1 col mobile. Card (surface, r18): 132px top image, then name (Newsreader 18/600) + rating (amber star + number), tag pills (tag-color pairs), stats row ("{kcal} kcal · {protein}g protein · {prep} min", numbers bold). Whole card → detail. Edit/Delete affordances preserved.
- New/edit via existing `RecipeModal` (restyle). Tag color map moves to a shared constant.

### 5. Recipe detail — `components/RecipeDetail.tsx` (restyle), route `/recipes/:id`
- Top bar "‹ All recipes" back link + **Edit** / **Delete**. 260px hero image (r20). H1 (Newsreader 34/500). Interactive **star rating** (1–5; click the current rating again → clear → `rating = null`, via `api.recipes.update({rating})`). Tag pills. **Nutrition grid** (4 cards: Protein/Fiber/Carbs/Calories, Newsreader numbers). "⏱ {prep} min prep · per serving". Amber **Note** callout (`noteBg`/`noteBorder`/`noteText`). **Ingredients** with **servings stepper** (−/+, min 1) rescaling every quantity by `servings / baseServings` (round 2dp, drop trailing zeros — existing logic). **Method** = numbered steps (green circular index + text; `parseSteps` from `lib/recipe`).

### 6. Insights — `pages/Insights.tsx` (rebuild), route `/insights`
`auto-fit minmax(240px,1fr)` cards, aggregated from history plans:
- **Spend vs budget** — 3-bar mini chart (current month green); preserves **editable `actualSpend`** (inline edit → `api.mealPlans.update({actualSpend})`).
- **Protein target met** — donut + copy (aggregate protein vs targets across recent plans).
- **Most-cooked recipes** — ranked list (full-width), aggregated from plan days' recipes.
Prototype values illustrative; wire to real aggregates (`api.mealPlans.list` + `listHistory` + `get`, `api.recipes.*`).

## Settings & Pantry

- **`SettingsModal.tsx` (restyle):** keep all 4 tabs — **Timezone**, **Dietary** (Calories/Protein/Fiber/Carbs → `api.profile.update`; these targets drive Today's rings + Week averages), **Data** (export/import snapshot), **Phone** (LAN QR). Add an **"Open Pantry"** entry (navigates `/pantry`, closes modal).
- **`Pantry.tsx` / `PantryTable.tsx` / `PantryModal.tsx` (restyle):** preserve every feature (search, categories, expiry tracking, batch delete, move-to-grocery). Reachable via Settings + small "Pantry" links on Today/Shop. Restyle required because removing `apple.*` would otherwise break these files.

## Shared utilities

- **`lib/date.ts`:** add `getTodayDayNumber(startDate, timezone): number | null` (hoist the existing implementation from `MealTablePanel`); reuse `formatTodayYMD`. Add tests.
- **`components/icons.tsx` (new):** inline 1.8–2px round-cap strokes — sun (Today), leaf/steam logo mark, calendar, basket, book, chart, gear, leaf=cook, star, check, drag-grip, chevrons, pencil, trash, printer. Reuse existing SVGs where present.
- **`CalorieRing`** (inline in Today or small component): 104px conic-gradient ring.
- **Tag color map:** single shared constant (used by RecipeCard + RecipeDetail).
- **Toasts:** keep per-view local toasts, restyled to the bottom-center dark pill (`rgba(ink,.9)`, ~3.2s auto-dismiss, 12px rise). No new global plumbing.

## Preserved-features mapping (existing → new location)

| Existing feature | New location |
|---|---|
| Plan selector, Active/History tabs, restore/delete | Week header row 2 (via `PlanContext`) |
| Editable start-date | Week header row 2 |
| 5s polling (`list`/`listHistory`/`get`) | `PlanContext` |
| Cook → pantry consume | Today meals rows + Week cook icons |
| Grocery check → pantry (`create`/`pantryItemId`) | Shop item checkboxes |
| Budget inline edit | Shop budget panel |
| Print grocery list | Shop Print action |
| Export .ics | Week footer |
| Drag-to-reschedule swap | Week board cells |
| Ratings (click-filled-to-clear) | Recipe detail |
| Servings scaler | Recipe detail |
| Habits (localStorage by date) | Today's plate card (Week drops the habit row — Today is their per-day home) |
| NutritionSummary (daily averages) | Week |
| Settings: timezone/diet/data/phone | Settings modal (all 4 tabs) |
| Pantry management | `/pantry` route (restyle) + links |
| Insights actualSpend editing | Insights Spend-vs-budget card |
| `lib/pricing`, `lib/date`, `lib/recipe`, `TimezoneContext` | Reused as-is |

## Data mapping (prototype mock → real API)

| Prototype | Real source |
|---|---|
| `recipes[]`, `days[]` plan, macros | `api.mealPlans.get(id)` → `plan.days[].lunch/dinner.recipe`, `api.recipes.*` |
| grocery items by store, prices | `plan.groceries[]` (`store`, `quantity`, `estimatedPrice`, `pantryItemId`); totals via `lib/pricing` |
| dietary targets | `api.profile.get/update` (`dailyCalories/Protein/Fiber/Carbs`) |
| ratings | `recipe.rating` via `api.recipes.update` |
| Insights numbers | aggregate from history plans |

## File change list

**New:**
- `src/contexts/PlanContext.tsx`
- `src/pages/Today.tsx`
- `src/pages/Week.tsx`
- `src/pages/Shop.tsx`
- `src/components/icons.tsx`
- `CalorieRing` (component or inline in Today)

**Modified:**
- `tailwind.config.js` (tokens, fonts, shadows, radii, `nav` screen)
- `src/index.css` (paper bg, fonts, base)
- `index.html` (Google Fonts + preconnect)
- `src/App.tsx` (routes + `Layout` + `PlanLayout` + scroll-to-top)
- `src/components/Sidebar.tsx` (→ labelled rail + mobile bars)
- `src/components/MealTablePanel.tsx` (Week board restyle; use `lib/date.getTodayDayNumber`)
- `src/components/GroceryPanel.tsx` (Shop view + modal restyle)
- `src/components/RecipeCard.tsx`, `RecipeDetail.tsx` (restyle + shared tag colors)
- `src/pages/Recipes.tsx` (restyle + filter chips + grid)
- `src/pages/Insights.tsx` (rebuild: 3 cards + actualSpend)
- `src/components/SettingsModal.tsx` (restyle + Pantry link)
- `src/pages/Pantry.tsx`, `PantryTable.tsx`, `PantryModal.tsx` (restyle, preserve)
- `src/lib/date.ts` (add `getTodayDayNumber`)
- `src/lib/date.test.ts` (tests for `getTodayDayNumber`)

**Removed:**
- `src/pages/MealPlan.tsx` (state → `PlanContext`; UI → Today + Week)

**Untouched:** `src/api/client.ts`, `src/lib/pricing.ts`, `src/lib/recipe.ts`, `src/contexts/TimezoneContext.tsx`, service worker / PWA / LAN-token logic.

## Out of scope / risks

- **No data-shape or API-contract changes.** All new logic is client-side (today derivation, insights aggregation, servings rescale already local).
- **Mobile drag parity:** HTML5 drag is desktop-only; same limitation as today — not expanding.
- **Exact spacing:** mine the prototype's `<style>` during implementation (README is the source of truth for values).
- **`apple.*` removal is breaking:** every file using `apple-*` classes must be migrated in the same pass (Sidebar, MealPlan, all panels, Recipes, Insights, Settings, Pantry) — no half-states.
- Implementation order (from user's suggested approach): tokens/fonts → nav shell → Week/Shop/Recipes (close to existing components) → Today + Insights + Settings/Pantry polish.

## Verification

- `npm run build` (tsc + vite) in `client/` — must compile clean.
- `npm test` (vitest) in `client/` — existing `pricing`/`recipe` tests stay green; new `getTodayDayNumber` tests pass.
- Manual click-through: cook (pantry consume + toast), grocery check/uncheck (pantryItemId), check/uncheck-all, budget edit, print window, .ics export, drag-swap, rating (set + clear), servings rescale, plan selector + Active/History + start-date + archive/restore, Today calorie ring/macro bars/habits/timeline, responsive rail↔bottom-bar at 760px.

## Open questions

None remaining — all three design decisions confirmed.
