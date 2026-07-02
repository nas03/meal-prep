# Handoff: Meal Prep — UI Overhaul ("Today" direction)

## Overview
A full visual + navigation overhaul of the **Meal Prep** app (the local meal-prep planner that Claude Desktop pushes weekly plans into). The redesign keeps **every existing feature** but re-thinks the layout and navigation around a calm, focus-first **"Today"** model and replaces the cold Apple-glass styling with a warm, editorial **cookbook** aesthetic.

The big moves vs. the current app:
- **Navigation** changes from a thin icon-only left rail to a **labelled left rail on desktop** that collapses to a **bottom tab bar on mobile** (Today · Week · Shop · Recipes · Insights).
- The meal plan is split into two focused views: a new **Today** home (what do I cook *now*) and a **Week** board (the existing meal table). The grocery list becomes its own **Shop** view instead of a permanent left split-panel.
- A new visual system: paper background, **Newsreader** serif headings + **Hanken Grotesque** UI, herb-green primary, terracotta "cook" accent.

## About the Design Files
The files in this bundle are **design references created in HTML** — an interactive prototype showing the intended look and behavior. **They are not production code to copy directly.** The task is to **recreate these designs inside the existing Meal Prep React app** (`meal-prep/client`, which is **React + TypeScript + Vite + Tailwind + react-router**), reusing its established patterns: the `api` client in `src/api/client.ts`, the existing data types, react-router routes, and Tailwind config.

> The prototype is a single "Design Component" HTML file. `support.js` is just the prototype runtime and `image-slot.js` is a drag-to-fill image placeholder used for recipe photos — **neither is part of the deliverable**; ignore both when implementing. Recreate the UI with normal React components.

**Open the prototype:** open `Meal Prep — Today.dc.html` in a browser. Resize the window below 760px to see the responsive/mobile layout. `UI Overhaul Wireframes (all 4 directions).dc.html` is the earlier exploration (directions A–D); "C · Today" is the one that was chosen and built — included for context only.

## Screenshots
Rendered reference for each view (in `screenshots/`). The interactive prototype is the source of truth for exact spacing/states; these are quick visual targets.

| File | View |
|---|---|
| `screenshots/01-today.png` | Today — hero meals, calorie ring + macro bars, habits, coming-up timeline |
| `screenshots/02-week.png` | Week — meal board with today highlight, drag grips, cook icons, kcal |
| `screenshots/03-shop.png` | Shop — budget panel + grocery list grouped by store |
| `screenshots/04-shop-add-modal.png` | Add-item modal (store segmented control) |
| `screenshots/05-recipes.png` | Recipes grid |
| `screenshots/06-recipe-detail.png` | Recipe detail — rating, nutrition grid, ingredients/method |
| `screenshots/07-insights.png` | Insights |

Mobile layout isn't screenshotted — resize the prototype window below 760px to see the bottom-tab-bar / single-column behavior described under **Layout shell**.

## Fidelity
**High-fidelity.** Final colors, typography, spacing, radii, and interactions are all specified below and present in the prototype. Recreate the UI pixel-closely, but use the codebase's existing libraries (react-router, the `api` client, Tailwind). Where the prototype uses seed/mock data, wire the real `api` calls instead (mapping table in **State Management → Data**).

---

## Design Tokens

### Color
| Token | Hex | Use |
|---|---|---|
| Paper | `#F4F0E7` | App background |
| Surface | `#FFFFFF` | Cards |
| Surface warm | `#FBF8F1` / `#FFFDF8` | Rail, table header, modal |
| Ink | `#221F1A` | Primary text |
| Ink-2 | `#33302A` / `#4A453B` | Secondary-strong text |
| Muted | `#8C8579` | Secondary text, labels |
| Faint | `#A39B89` / `#B6AE9C` | Tertiary text, placeholders |
| Hairline | `#EDE6D7` / `#E7E0D2` / `#F1EBDD` | Borders / dividers (card / control / row) |
| **Green (primary)** | `#2E6B4A` | Primary actions, active nav, links, progress |
| Green ink | `#245C3E` | Green text on light |
| Green soft | `#E8F0E8` | Active nav background |
| Green deep | `#27432F` | Dark "Today's plate" / budget panels |
| Green light | `#7FBF8E` / `#9FE0AE` | Met-target bars, ring fill, checks |
| **Terracotta (accent)** | `#C5632F` | Cook CTA, kickers, "Today" badge |
| Star amber | `#E0A52E` | Recipe rating stars |
| Coles red | `#C53A2B` | Coles store accent |
| Woolworths green | `#2E7D32` | Woolworths store accent |
| Note amber bg / border / text | `#F8EFE0` / `#ECD9BE` / `#7A5A1E` | Recipe note callout |

Tag colors (recipe tags): high-protein `#E7EEF6`/`#3A6BA8`, high-fiber `#E6F0E6`/`#2E7D43`, quick `#F8EFD8`/`#A9821F`, budget `#F6E7DC`/`#B4582A`, default `#F1EBDD`/`#8C8579`.

> Suggest adding these to `tailwind.config.js` under `theme.extend.colors` (e.g. `paper`, `ink`, `muted`, `herb`/green scale, `terra`) — replacing the current `apple.*` palette.

### Typography
- **Display / headings:** `'Newsreader', Georgia, serif` — weights 400/500/600. Used for page titles, meal names, big numbers. (Google Fonts: `Newsreader:opsz,wght@6..72,400;500;600`.)
- **UI / body / numbers:** `'Hanken Grotesque', system-ui, sans-serif` — weights 400/500/600/700.
- Type scale used: page H1 38px/500 (44px on Today); section kicker 12px/600 uppercase letter-spacing .14em color terracotta; card/meal title 18–23px Newsreader/500–600; body 13.5–14.5px; labels 10.5–12px/700 uppercase letter-spacing .06–.12em muted; data/numbers tabular-nums.

### Spacing / radius / shadow
- Page gutters: 40px desktop (`max-width` per view: Today 980, Week 1080, Shop 760, Recipes 1080, Detail 680, Insights 880), top padding 30–38px.
- Radii: cards **18–22px**, controls/buttons **10–11px**, inputs **10px**, pills/badges **20px**, full circle for avatars/checks.
- Card shadow: `0 1px 2px rgba(34,31,26,.04), 0 22px 40px -28px rgba(34,31,26,.28)`. Buttons (green/terra): `0 6px 14px -7px rgba(<accent>,.8)`. Modal: `0 30px 70px -20px rgba(34,31,26,.5)`.
- Standard 1px hairline borders in the hairline tokens above.

---

## Layout shell (all screens)

```
┌────┬─────────────────────────────────────────┐
│    │  <main> scroll area                      │
│rail│   centered, max-width per view           │
│ 92 │                                          │
│ px │                                          │
│    │                                          │
│⚙ 👤│                                          │
└────┴─────────────────────────────────────────┘
```
- **Desktop rail** (`>=760px`): fixed 92px column, `#FBF8F1`, right hairline. Logo mark (40px, green `#2E6B4A`, rounded 13px) on top. Five nav buttons (icon + 10.5px label), each 60×58px; **active** = green-soft `#E8F0E8` bg + green `#2E6B4A` icon/label, inactive = muted. Settings gear + user avatar pinned to bottom (`margin-top:auto`).
- **Mobile** (`<760px`): rail hidden. A compact **top bar** (logo + "Mise" wordmark + avatar) and a fixed **bottom tab bar** (`grid-cols-5`) appear instead; same five destinations; active = green, inactive = `#A39B89`. Content single-columns and stacks.
- Breakpoint **760px** drives this. In the prototype it's a `window.innerWidth` check storing `isNarrow`; in React use a CSS/Tailwind responsive split (`lg:` rail vs. mobile bar) — don't reimplement with JS unless needed.

Active nav also stays highlighted on "Recipes" while the Recipe **detail** view is open.

---

## Screens / Views

### 1. Today  (route: `/` — new home)
**Purpose:** answer "what do I cook now?" at a glance.
**Layout:** centered max-width 980. Header row: terracotta kicker ("Week 1 · plan starts Mon 3 Jun"), big Newsreader H1 = **day name** (e.g. "Monday"), muted subtitle (date + the two meal names), and a "View full week" button (→ Week). Below, a **hero grid**: 2 columns on desktop (`1.15fr .85fr`), 1 column on mobile.
- **Meals card** (left): white, radius 22. Two stacked rows (Lunch, then a hairline, then Dinner). Each row = 104px square recipe photo + slot label (green 11px/700 tracked) + prep mins + **meal name** (Newsreader 23px, links to recipe) + macros line ("560 kcal · 34g protein · 9g fiber") + two buttons: **Cook** (terracotta, leaf icon) and **Recipe** (paper-fill).
- **Today's plate card** (right): dark green `#27432F`, radius 22. A **calorie ring** (104px conic-gradient `#9FE0AE` fill vs. translucent track; center shows total kcal in Newsreader + "/ target KCAL") and three horizontal **macro bars** (Protein / Fiber / Carbs, "value / target g", fill `#7FBF8E` when met else `#C9E0CE`). Hairline divider, then **Today's habits**: chips that toggle (done = `#7FBF8E` solid + check, undone = translucent outline).
- **Coming up** (below hero): "COMING UP THIS WEEK" label, a vertical timeline (2px left rule `#E2DAC9`, dots) listing the next 3 days — each row: day-of-month (Newsreader) + weekday + lunch/dinner names + day kcal.

"Today" = the plan day whose date is today (here day 1 / Monday). All values derive from that day's lunch+dinner recipes vs. the user's dietary targets.

### 2. Week  (route: `/` table — the existing meal table, restyled)
**Purpose:** see and edit the whole week. This is today's `MealTablePanel`, restyled.
**Layout:** centered max-width 1080. Header: kicker ("The plan · 2 weeks · $180"), H1 "Week {n}", subtitle (start date), and a **week stepper** (‹ "Wk 1/2" ›; arrows disable at bounds).
- **Board:** white card radius 20. Header row `grid-cols-[120px_1fr_1fr_78px]` → DAY / LUNCH / DINNER / KCAL (10.5px/700 tracked, on `#FBF8F1`). One row per day; **today's row** tinted `#F3F7F1` with a 3px inset green left border and a terracotta **TODAY** pill under the day name. Each meal cell: 6-dot **drag grip** + meal name (green underline link → recipe) + a **cook** (leaf) icon button at the right. Day kcal right-aligned, green on today.
- **Drag to reschedule:** meal cells are draggable; dropping one meal on another **swaps** the two slots (maps to `api.mealPlans.swapMeals`).
- **Daily average · this week:** 4 macro cards (`grid-cols-4`) — label, "avg / target unit" (Newsreader number, green when ≥ target), and a progress bar (green; `#7FBF8E` when met).
- Footer buttons: **Export to calendar** (.ics) and **Archive plan**.

### 3. Shop  (route: e.g. `/shop` — the existing GroceryPanel, promoted to its own view)
**Purpose:** shop the week's groceries. This is today's `GroceryPanel`.
**Layout:** centered max-width 760. Header: kicker ("Week 1 shop"), H1 "Grocery list", and actions: **Check all/Uncheck all**, **Print** (icon), **Add** (green).
- **Budget panel:** dark green `#27432F`, radius 18 — big "$spend" (Newsreader) + "/ $budget budget", "{checked} of {total} bought", and a progress bar (green gradient, spend/budget).
- **Store groups:** one white card (radius 18) per store, in fixed order **Coles → Woolworths → other**. Store header tinted by brand (Coles `#FBEDEB`/red, Woolworths `#EBF5EC`/green): colored dot + store name + "checked/count" badge + store subtotal. Each item row: **checkbox** (checked = green `#2E6B4A` + white tick, unchecked = outline), name (line-through + muted when checked), optional "× qty" pill, price (tabular), and **edit** + **delete** icon buttons.
- **Add / Edit modal** (see Interactions): Name, Qty/size, Unit price, and a **store segmented control** (Coles red / Woolworths green).

### 4. Recipes  (route: `/recipes`)
**Purpose:** browse the recipe book. This is today's `Recipes` grid.
**Layout:** centered max-width 1080. Header: kicker ("Your kitchen"), H1 "Recipes", **New recipe** button (green). Filter chips row: All (dark, active) / Quick / High-protein / High-fiber (these are visual in the prototype — wire to real tag filtering).
- **Grid:** `repeat(auto-fill, minmax(230px, 1fr))`, gap 16 (1 col on mobile). Each **card** (white, radius 18): top image (132px), then padding — meal name (Newsreader 18/600) + rating (amber star + number) on the right, tag pills, and a stats row ("{kcal} kcal · {protein}g protein · {prep} min", numbers bold). Whole card opens the detail view.

### 5. Recipe detail  (route: `/recipes/:id`)
**Purpose:** read & rate a recipe, scale servings. This is today's `RecipeDetail`.
**Layout:** centered max-width 680. Top bar: "‹ All recipes" back link + **Edit** / **Delete**. Then a 260px hero image (radius 20). H1 (Newsreader 34/500). **Interactive star rating** (1–5; click a filled star again to clear → `rating = null`). Tag pills. **Nutrition grid** (4 cards: Protein / Fiber / Carbs / Calories, Newsreader numbers). "⏱ {prep} min prep · per serving". Amber **Note** callout. **Ingredients** section with a **servings stepper** (−/+, min 1) that rescales every ingredient quantity by `servings / baseServings` (round to 2 dp, drop trailing zeros). **Method** = numbered steps (green circular index + step text).

### 6. Insights  (route: `/insights`)
**Purpose:** trends across recent plans. Restyle of today's `Insights`.
**Layout:** centered max-width 880, `auto-fit minmax(240px,1fr)` cards: **Spend vs budget** (3-bar mini chart, current month green), **Protein target met** (donut + copy), **Most-cooked recipes** (ranked list, full-width). Prototype values are illustrative — wire to real aggregates.

---

## Interactions & Behavior
- **Navigation:** rail/bar buttons switch the active view; `main` scrolls to top on switch. Recipe card / meal-name link → detail view; "‹ All recipes" → grid.
- **Cook** (Today + Week): calls `api.recipes.get(recipeId)` → `api.pantry.consume(ingredients)` to decrement pantry, then shows a toast (`Cooked {name} — pantry stock updated`). Disabled affordance if no `recipeId`.
- **Drag-to-reschedule** (Week): HTML5 drag; on drop, swap the two slots via `api.mealPlans.swapMeals({fromDayId, fromSlot, toDayId, toSlot})` then refetch.
- **Grocery check** (Shop): toggling a checkbox mirrors the current app — checking creates a pantry item (`api.pantry.create`) and sets `pantryItemId` on the grocery (`api.mealPlans.updateGrocery`); unchecking deletes it and clears `pantryItemId`. "Checked" = `pantryItemId !== null`. Check-all / uncheck-all act on every item. Per-store and total counts update live.
- **Add / Edit grocery** (Shop): modal with Name, Qty/size, Unit price, Store segmented control. Validation: name required + price a valid number ≥ 0 (else toast). Save → `api.mealPlans.addGrocery` or `updateGrocery`. Delete (row trash) → `deleteGrocery`.
- **Budget** (Shop): in the current app the budget pill is click-to-edit (`api.mealPlans.update({budget})`); keep that — make the "/ $budget" editable inline.
- **Settings (dietary targets):** gear opens a modal with Calories / Protein / Fiber / Carbs; Save → `api.profile.update`. These targets drive Today's rings and the Week averages (met/under coloring).
- **Rating** (detail): click star n → set rating; click the current rating again → clear (`api.recipes.update({rating})`).
- **Servings stepper** (detail): rescales ingredient quantities live (client-only).
- **Export .ics** (Week): builds an all-day VEVENT per meal anchored on `plan.startDate` and downloads `meal-plan-{id}.ics` (preserve current `handleExportICS` logic). Requires a start date.
- **Print** (Shop): opens a clean printable grocery list grouped by store in a new window (preserve current `handlePrint`).
- **Plan selector + Active/History + start-date:** keep the current app's top-bar controls (plan dropdown, Active/History tabs, restore/delete, editable start date) — surface them in the Week (and/or Today) header. The prototype shows a single active plan for clarity; don't drop these.
- **Toast:** bottom-center dark pill, auto-dismiss ~3.2s.
- **Modals:** centered card over a `rgba(34,31,26,.4)` blurred scrim; click scrim or Cancel to close; Esc/Enter handling as in current modals.
- **Transitions:** nav/hover ~150ms; toast rises 12px/250ms. Keep subtle.

## State Management
Mirror the current app's state; the redesign doesn't add data requirements beyond a top-level **active view** and **modal** state.
- **Routing/view:** `today | week | shop | recipes | detail | insights` (prefer real routes: `/`, `/recipes`, `/recipes/:id`, plus new `/shop`, `/insights`; "today" vs "week" can be two routes or a tab within the plan route).
- **Plan:** `summaries`, `historySummaries`, `selectedId`, `plan`, `tab(active|history)`, `editingDate`, polling every 5s (`api.mealPlans.list` / `listHistory` / `get`) — unchanged from current `MealPlan.tsx`.
- **Today derive:** `todayDayNumber` from `plan.startDate` + timezone (reuse `getTodayDayNumber` / `TimezoneContext`); pick that day's meals; compute totals vs `profile` targets.
- **Week:** `week` index, `daysInWeek` filter, drag source, nutrition averages.
- **Shop:** grocery `togglingIds`/`deletingIds`, `bulkBusy`, budget edit, **modal** `{ kind:'grocery'|'settings', item }` + controlled `form`.
- **Detail:** `servings`, `rating` (hover/value).
- **Habits:** per-day localStorage map keyed by date (`meal-prep-habits-{YYYY-MM-DD}`) — unchanged.

### Data (prototype mock → real API)
| Prototype | Real source |
|---|---|
| `recipes[]`, `days[]` plan, macros | `api.mealPlans.get(id)` → `plan.days[].lunch/dinner.recipe`, `api.recipes.*` |
| grocery items by store, prices | `plan.groceries[]` (`store`, `quantity`, `estimatedPrice`, `pantryItemId`); totals via existing `lib/pricing` (`lineTotal`, `sumTotals`) |
| dietary targets | `api.profile.get/update` (`dailyCalories/Protein/Fiber/Carbs`) |
| ratings | `recipe.rating` via `api.recipes.update` |
| Insights numbers | aggregate from history plans (illustrative in prototype) |

## Assets
- **Icons:** inline strokes (1.8–2px, round caps), reused from the current app where possible (calendar, basket, book, chart, gear, leaf=cook, star, check, drag-grip, chevrons, pencil, trash, printer). A new **sun** icon for "Today" and a **leaf/steam** logo mark.
- **Fonts:** Newsreader + Hanken Grotesque (Google Fonts) — replace the current `-apple-system` stack.
- **Recipe photos:** the prototype uses drop-in placeholders (`image-slot.js`). In the app, use `recipe.imageUrl` with a graceful empty state; **do not** ship `image-slot.js`.
- **Logo:** simple green rounded-square mark; keep or restyle the existing app logo.

## Files
- `Meal Prep — Today.dc.html` — the high-fidelity interactive prototype (all six views + modals + interactions). **Primary reference.**
- `UI Overhaul Wireframes (all 4 directions).dc.html` — earlier lo-fi exploration (A Kitchen Counter / B Mission Control / **C Today** ✓ chosen / D Studio). Context only.
- `support.js`, `image-slot.js` — prototype runtime + placeholder component. **Not part of the deliverable; do not port.**

### Target codebase (the app to implement into)
`meal-prep/client` — React + TS + Vite + Tailwind + react-router. Key files to update/replace:
- `src/components/Sidebar.tsx` → labelled rail + mobile bottom bar.
- `src/pages/MealPlan.tsx` → split into **Today** + **Week**; move grocery split-panel out to a **Shop** route.
- `src/components/MealTablePanel.tsx` → Week board restyle (keep swap/cook/nutrition/habits).
- `src/components/GroceryPanel.tsx` → Shop view + Add/Edit modal restyle (keep check/print/budget).
- `src/components/RecipeCard.tsx`, `RecipeDetail.tsx`, `pages/Recipes.tsx`, `pages/Insights.tsx` → restyle.
- `src/components/SettingsModal.tsx` → dietary-targets modal restyle.
- `tailwind.config.js` + `src/index.css` → new tokens, fonts, paper background.
- Reuse: `src/api/client.ts`, `lib/pricing`, `lib/date`, `contexts/TimezoneContext`.
