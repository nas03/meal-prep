# Meal Prep — UI Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Re-skin and re-navigate the Meal Prep client into a calm "Today"-first cookbook UI — six views (Today, Week, Shop, Recipes, Recipe detail, Insights), a labelled desktop rail that collapses to a mobile bottom tab bar, and a warm paper/Newsreader/Hanken-Grotesque/herb-green/terracotta design system — while preserving every existing feature.

**Architecture:** Lift today's `MealPlan.tsx` plan state into a `PlanProvider` context shared by three new routes (`/` Today, `/week` Week, `/shop` Shop). Keep `Recipes`/`Insights`/`Pantry` as standalone routes. Replace the `apple.*` Tailwind palette with new tokens; restructure `Sidebar.tsx` into a responsive rail + bottom bar. All new logic is pure client-side functions in `lib/` (TDD); components are restyled against the prototype.

**Tech Stack:** React 18, TypeScript 5, Vite 5, Tailwind 3.4, react-router-dom 6, vitest 2. Fonts: Newsreader + Hanken Grotesk (Google Fonts).

**Spec:** `docs/superpowers/specs/2026-06-30-meal-prep-ui-overhaul-design.md`
**Visual source of truth:** `design_handoff_meal_prep_overhaul/Meal Prep — Today.dc.html` (mine its `<style>` for exact spacing/states) + `screenshots/*.png`.

## Global Constraints

- **No data-shape or API-contract changes.** `src/api/client.ts` is read-only here. All new logic is client-side.
- **Reuse unchanged:** `src/api/client.ts`, `src/lib/pricing.ts`, `src/lib/recipe.ts` (`parseSteps`), `src/contexts/TimezoneContext.tsx`, service worker / PWA / LAN-token logic.
- **Replace `apple.*` entirely in one pass** — every `apple-*` class reference must migrate or it breaks. No half-states.
- **Fonts:** add via `index.html` `<link>` — `https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,400;6..72,500;6..72,600&family=Hanken+Grotesque:wght@400;500;600;700&display=swap` (confirmed in the prototype).
- **Responsive breakpoint is 760px**, implemented as a Tailwind custom screen `nav` → desktop uses `nav:`, mobile uses `max-nav:`. No JS width checks.
- **Preserve every existing feature.** Mapping table in the spec; each view task lists what it preserves.
- **Build gate:** `npm run build` (`tsc && vite build`) must pass in `client/`. **Test gate:** `npm test` (`vitest run`) must pass in `client/`.

## Conventions (referenced by every restyle task)

### Token migration map (find → replace across restyled files)
| Old (`apple.*` / glass) | New token / class |
|---|---|
| `apple-text-primary` | `ink` |
| `apple-text-secondary` | `muted` (labels/body) or `ink2` (strong secondary) |
| `apple-blue` | `herb` (DEFAULT `#2E6B4A`) |
| `apple-blue-hover` | `herb-ink` |
| `apple-bg` | `paper` |
| `apple-card` | `surface` |
| `apple-border` | `hairline` |
| `bg-white/60 … backdrop-blur-xl backdrop-saturate-[…]` (glass surfaces) | `bg-surface` or `bg-surfaceWarm` (no blur) |
| `shadow-glass*` | `shadow-card` |
| `rounded-card` | `rounded-[20px]` (cards 18–22) |
| `rounded-btn` | `rounded-[10px]` (controls/buttons/inputs 10–11) |
| `rounded-pill` | `rounded-[20px]` (pills/badges) |
| `green-500` / `text-green-600` | `herb-light` / `herb` |
| `red-500` / `red-50` (destructive) | `danger` / `danger-soft` |
| `amber-50/200/900` (recipe note) | `noteBg` / `noteBorder` / `noteText` |
| `#f5a623` (old star) | `star` (`#E0A52E`) |
| heading text | add `font-display` (Newsreader) + `tracking-tight` |

### Typography recipe
- Page H1: `font-display font-medium tracking-tight` — Today 44px, others 34–38px.
- Section kicker: `text-[12px] font-semibold uppercase tracking-[.14em] text-terra`.
- Card/meal title: `font-display font-[500]` 18–23px.
- Labels: `text-[11px] font-bold uppercase tracking-[.06em] text-muted`.
- Numbers: `tabular-nums`.

### Prototype reference rule
For each restyle task, open `Meal Prep — Today.dc.html`, find the matching view's markup, and copy exact paddings, gaps, radii, and color usage from its `<style>`. The screenshots confirm layout; the HTML confirms exact values.

### Standard commit trailer
Every commit ends with:
```
Co-Authored-By: Claude <noreply@anthropic.com>
```

---

## Task 1: Design tokens — Tailwind, base CSS, fonts

**Files:**
- Modify: `client/tailwind.config.js`
- Modify: `client/src/index.css`
- Modify: `client/index.html`

**Interfaces:**
- Produces: the `paper`, `surface`, `surfaceWarm`, `surfaceWarmLight`, `ink`, `ink2`, `muted`, `faint`, `hairline*`, `herb` scale, `terra`, `star`, `coles`, `woolies`, `danger`, `dangerSoft`, `noteBg/Border/Text` color tokens; `font-display` / `font-sans`; `shadow-card`/`shadow-btn`/`shadow-modal`; the `nav` (760px) screen. All later tasks consume these.

- [ ] **Step 1: Replace `client/tailwind.config.js`**

```js
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F4F0E7',
        surface: '#FFFFFF',
        surfaceWarm: '#FBF8F1',
        surfaceWarmLight: '#FFFDF8',
        ink: '#221F1A',
        ink2: '#33302A',
        muted: '#8C8579',
        faint: '#A39B89',
        hairline: '#EDE6D7',
        hairlineControl: '#E7E0D2',
        hairlineRow: '#F1EBDD',
        herb: {
          DEFAULT: '#2E6B4A',
          ink: '#245C3E',
          soft: '#E8F0E8',
          deep: '#27432F',
          light: '#7FBF8E',
          lighter: '#9FE0AE',
        },
        terra: '#C5632F',
        star: '#E0A52E',
        coles: '#C53A2B',
        woolies: '#2E7D32',
        danger: '#C53A2B',
        dangerSoft: '#FBEDEB',
        noteBg: '#F8EFE0',
        noteBorder: '#ECD9BE',
        noteText: '#7A5A1E',
      },
      fontFamily: {
        sans: ['"Hanken Grotesque"', 'system-ui', 'sans-serif'],
        display: ['"Newsreader"', 'Georgia', 'serif'],
      },
      screens: {
        nav: '760px',
      },
      borderRadius: {
        card: '20px',
        control: '10px',
        pill: '20px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(34,31,26,.04), 0 22px 40px -28px rgba(34,31,26,.28)',
        btn: '0 6px 14px -7px rgba(46,107,74,.8)',
        'btn-terra': '0 6px 14px -7px rgba(197,99,47,.8)',
        modal: '0 30px 70px -20px rgba(34,31,26,.5)',
      },
    },
  },
  plugins: [],
};
```

- [ ] **Step 2: Replace `client/src/index.css`**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  body {
    background-color: #F4F0E7;
    color: #221F1A;
    font-family: 'Hanken Grotesk', system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
}
```

- [ ] **Step 3: Add fonts + fix theme-color in `client/index.html`**

In `<head>`, add before `<title>`:
```html
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,400;6..72,500;6..72,600&family=Hanken+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet" />
```
Change `<meta name="theme-color" content="#0071e3" />` → `content="#F4F0E7"`.

- [ ] **Step 4: Verify build still compiles** (existing `apple-*` usages will now be *unknown utilities* — Tailwind treats unknown classes as no-ops, so the build still passes; they get cleaned up per-file in later tasks).

Run: `cd client && npm run build`
Expected: build succeeds (unknown `apple-*` classes are silently ignored by Tailwind; TS still compiles).

- [ ] **Step 5: Commit**

```bash
git add client/tailwind.config.js client/src/index.css client/index.html
git commit -m "feat(ui): add cookbook design tokens, fonts, paper background" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 2: Shared icons, tag colors, UI primitives

**Files:**
- Create: `client/src/components/icons.tsx`
- Create: `client/src/lib/tags.ts`

**Interfaces:**
- Produces: `icons.tsx` exporting `SunIcon, LeafLogo, CalendarIcon, BasketIcon, BookIcon, ChartIcon, GearIcon, CookIcon, StarIcon, CheckIcon, GripIcon, ChevronLeftIcon, ChevronRightIcon, PencilIcon, TrashIcon, PrinterIcon, PlusIcon, MinusIcon` (each `(props: { className?: string; size?: number })`, default `size=22`, 1.8–2px round caps, `stroke="currentColor"`).
- Produces: `lib/tags.ts` exporting `TAG_COLORS: Record<string, { bg: string; text: string }>` (high-protein/high-fiber/quick/budget/default per spec) and `tagList(tags: string): string[]`.

- [ ] **Step 1: Create `client/src/lib/tags.ts`**

```ts
/** Recipe-tag color pairs and parsing, shared by RecipeCard + RecipeDetail. */
export const TAG_COLORS: Record<string, { bg: string; text: string }> = {
  'high-protein': { bg: '#E7EEF6', text: '#3A6BA8' },
  'high-fiber': { bg: '#E6F0E6', text: '#2E7D43' },
  quick: { bg: '#F8EFD8', text: '#A9821F' },
  budget: { bg: '#F6E7DC', text: '#B4582A' },
};
export const DEFAULT_TAG = { bg: '#F1EBDD', text: '#8C8579' };

export function tagStyle(tag: string): { bg: string; text: string } {
  return TAG_COLORS[tag] ?? DEFAULT_TAG;
}

/** Parse a comma-separated tag string into a trimmed, de-duplicated list. */
export function tagList(tags: string | null | undefined): string[] {
  if (!tags) return [];
  return tags
    .split(',')
    .map((t) => t.trim())
    .filter((t, i, arr) => t && arr.indexOf(t) === i);
}
```

- [ ] **Step 2: Create `client/src/components/icons.tsx`** — inline stroke icons (1.8px, round caps). Full file:

```tsx
type IconProps = { className?: string; size?: number };

const base = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
});

export const SunIcon = ({ className, size = 22 }: IconProps) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);

export const CalendarIcon = ({ className, size = 22 }: IconProps) => (
  <svg {...base(size, className)}>
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

export const BasketIcon = ({ className, size = 22 }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
    <line x1="3" y1="6" x2="21" y2="6" />
    <path d="M16 10a4 4 0 01-8 0" />
  </svg>
);

export const BookIcon = ({ className, size = 22 }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M4 19.5A2.5 2.5 0 016.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" />
  </svg>
);

export const ChartIcon = ({ className, size = 22 }: IconProps) => (
  <svg {...base(size, className)}>
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </svg>
);

export const HistoryIcon = ({ className, size = 14 }: IconProps) => (
  <svg {...base(size, className)}>
    <polyline points="1 4 1 10 7 10" />
    <path d="M3.51 15a9 9 0 102.13-9.36L1 10" />
  </svg>
);

export const GearIcon = ({ className, size = 20 }: IconProps) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z" />
  </svg>
);

export const CookIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M11 2a3 3 0 00-3 3 3 3 0 00-3 3 3 3 0 00-1 5.8V20a1 1 0 001 1h12a1 1 0 001-1v-6.2A3 3 0 0017 8a3 3 0 00-3-3 3 3 0 00-3-3z" />
  </svg>
);

export const StarIcon = ({ className, size = 18, filled = false }: IconProps & { filled?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? '#E0A52E' : 'none'} stroke={filled ? '#E0A52E' : '#B6AE9C'} strokeWidth={1.5} className={className}>
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);

export const CheckIcon = ({ className, size = 12 }: IconProps) => (
  <svg {...base(size, className)} strokeWidth={3}>
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export const GripIcon = ({ className, size = 12 }: IconProps) => (
  <svg {...base(size, className)}>
    <circle cx="9" cy="6" r="1" /><circle cx="9" cy="12" r="1" /><circle cx="9" cy="18" r="1" />
    <circle cx="15" cy="6" r="1" /><circle cx="15" cy="12" r="1" /><circle cx="15" cy="18" r="1" />
  </svg>
);

export const ChevronLeftIcon = ({ className, size = 16 }: IconProps) => (
  <svg {...base(size, className)}><polyline points="15 18 9 12 15 6" /></svg>
);
export const ChevronRightIcon = ({ className, size = 16 }: IconProps) => (
  <svg {...base(size, className)}><polyline points="9 18 15 12 9 6" /></svg>
);

export const PencilIcon = ({ className, size = 14 }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
);
export const TrashIcon = ({ className, size = 14 }: IconProps) => (
  <svg {...base(size, className)}>
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
    <path d="M10 11v6M14 11v6" />
  </svg>
);
export const PrinterIcon = ({ className, size = 16 }: IconProps) => (
  <svg {...base(size, className)}>
    <polyline points="6 9 6 2 18 2 18 9" />
    <path d="M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2" />
    <rect x="6" y="14" width="12" height="8" />
  </svg>
);
export const PlusIcon = ({ className, size = 16 }: IconProps) => (
  <svg {...base(size, className)}><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
);
export const MinusIcon = ({ className, size = 16 }: IconProps) => (
  <svg {...base(size, className)}><line x1="5" y1="12" x2="19" y2="12" /></svg>
);

/** Green rounded-square leaf/steam logo mark. */
export const LeafLogo = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
    <rect width="40" height="40" rx="13" fill="#2E6B4A" />
    <path d="M13 27c0-7 5-12 14-12 0 9-5 13-11 13-2 0-3-1-3-1z" fill="#9FE0AE" />
    <path d="M14 26c3-4 7-6 11-7" stroke="#27432F" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);
```

- [ ] **Step 3: Verify build**

Run: `cd client && npm run build`
Expected: succeeds.

- [ ] **Step 4: Commit**

```bash
git add client/src/components/icons.tsx client/src/lib/tags.ts
git commit -m "feat(ui): add shared icons + tag-color helpers" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 3: `getTodayDayNumber` in lib/date (TDD)

**Files:**
- Modify: `client/src/lib/date.ts`
- Modify: `client/src/lib/date.test.ts`

**Interfaces:**
- Produces: `getTodayDayNumber(startDate: string | null, timezone: string): number | null` — the 1-based day number of "today" within a plan, or `null` if no start date or today is before the start. Consumed by Today + Week.

- [ ] **Step 1: Write failing tests** — append to `client/src/lib/date.test.ts`:

```ts
import { getTodayDayNumber } from './date';

describe('getTodayDayNumber', () => {
  it('returns null when there is no start date', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-10T12:00:00Z'));
    expect(getTodayDayNumber(null, 'UTC')).toBeNull();
  });

  it('returns 1 on the start date', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-03T12:00:00Z'));
    expect(getTodayDayNumber('2026-06-03', 'UTC')).toBe(1);
  });

  it('returns N for N-1 days after the start', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-10T12:00:00Z')); // 7 days after Jun 3
    expect(getTodayDayNumber('2026-06-03', 'UTC')).toBe(8);
  });

  it('returns null when today is before the start', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-01T12:00:00Z'));
    expect(getTodayDayNumber('2026-06-03', 'UTC')).toBeNull();
  });

  it('respects the timezone at the day boundary', () => {
    // 15:30 UTC on Jun 3 = Jun 4 in Sydney (+10). Start Jun 3 UTC.
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-03T15:30:00Z'));
    expect(getTodayDayNumber('2026-06-03', 'UTC')).toBe(1);
    expect(getTodayDayNumber('2026-06-03', 'Australia/Sydney')).toBe(2);
  });
});
```

- [ ] **Step 2: Run — verify failure**

Run: `cd client && npm test -- src/lib/date.test.ts`
Expected: FAIL — `getTodayDayNumber is not a function` (not yet exported).

- [ ] **Step 3: Implement** — append to `client/src/lib/date.ts`:

```ts
/**
 * The 1-based day number of "today" within a plan that starts on `startDate`,
 * computed in the given IANA timezone, or null if there is no start date or
 * today falls before it. Used to highlight today in the Week board and to pick
 * the day the Today home shows.
 */
export function getTodayDayNumber(startDate: string | null, timezone: string): number | null {
  if (!startDate) return null;

  const locale = 'en-CA'; // yields YYYY-MM-DD
  const fmt = (d: Date) =>
    new Intl.DateTimeFormat(locale, {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);

  const todayMs = new Date(fmt(new Date())).getTime();
  const startMs = new Date(fmt(new Date(startDate))).getTime();

  if (todayMs < startMs) return null;
  return Math.floor((todayMs - startMs) / (1000 * 60 * 60 * 24)) + 1;
}
```

- [ ] **Step 4: Run — verify pass**

Run: `cd client && npm test -- src/lib/date.test.ts`
Expected: PASS (all `getTodayDayNumber` cases + existing `formatTodayYMD`).

- [ ] **Step 5: Commit**

```bash
git add client/src/lib/date.ts client/src/lib/date.test.ts
git commit -m "feat(lib): add timezone-aware getTodayDayNumber" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 4: lib helpers — servings scale + recipe filter + insights aggregations (TDD)

**Files:**
- Modify: `client/src/lib/recipe.ts`
- Modify: `client/src/lib/recipe.test.ts`
- Create: `client/src/lib/insights.ts`
- Create: `client/src/lib/insights.test.ts`

**Interfaces:**
- Produces: `scaleQuantity(quantity, servings, baseServings): string` and `filterRecipesByTag(recipes, tag): Recipe[]` (lib/recipe).
- Produces (lib/insights): `mostCookedRecipes(plans, limit): { name: string; count: number }[]`; `proteinTargetMet(plans, dailyProtein): { met: number; total: number; pct: number }`; `monthlySpend(plans): { month: string; estimated: number; actual: number | null; budget: number }[]`. Consumed by Insights (Task 11).

- [ ] **Step 1: Write failing recipe tests** — append to `client/src/lib/recipe.test.ts`:

```ts
import { scaleQuantity, filterRecipesByTag } from './recipe';
import type { Recipe } from '../api/client';

describe('scaleQuantity', () => {
  it('scales by servings/baseServings, rounding to 2dp and dropping trailing zeros', () => {
    expect(scaleQuantity(100, 4, 4)).toBe('100');     // factor 1
    expect(scaleQuantity(100, 8, 4)).toBe('200');     // factor 2
    expect(scaleQuantity(100, 2, 4)).toBe('50');      // factor 0.5
    expect(scaleQuantity(100, 3, 4)).toBe('75');      // 0.75
    expect(scaleQuantity(1, 3, 7)).toBe('0.43');      // 3/7 ≈ 0.4285 → 0.43
    expect(scaleQuantity(2, 4, 3)).toBe('2.67');      // 8/3 ≈ 2.666 → 2.67
  });

  it('treats baseServings 0 as 1 to avoid divide-by-zero', () => {
    expect(scaleQuantity(100, 2, 0)).toBe('200');
  });
});

describe('filterRecipesByTag', () => {
  const r = (id: number, tags: string): Recipe =>
    ({ id, name: `r${id}`, prepTime: 10, instructions: '', protein: 0, fiber: 0, carbs: 0, calories: 0, tags, servings: 2, rating: null, notes: null, imageUrl: null, ingredients: [] }) as Recipe;

  it('"all" returns every recipe', () => {
    const recipes = [r(1, 'quick'), r(2, 'high-protein')];
    expect(filterRecipesByTag(recipes, 'all')).toHaveLength(2);
  });

  it('filters to recipes whose tags include the selected tag', () => {
    const recipes = [r(1, 'quick,high-protein'), r(2, 'high-fiber'), r(3, 'quick')];
    expect(filterRecipesByTag(recipes, 'quick').map((x) => x.id)).toEqual([1, 3]);
  });
});
```

- [ ] **Step 2: Implement recipe helpers** — append to `client/src/lib/recipe.ts`:

```ts
import type { Recipe } from '../api/client';

/**
 * Rescale an ingredient quantity for a new serving count. Rounds to 2 decimal
 * places and drops trailing zeros (1.50 → "1.5", 2.00 → "2"). baseServings of 0
 * is treated as 1 to avoid divide-by-zero.
 */
export function scaleQuantity(quantity: number, servings: number, baseServings: number): string {
  const base = baseServings || 1;
  const scaled = quantity * (servings / base);
  return Number(scaled.toFixed(2)).toString();
}

/** "all" returns every recipe; otherwise recipes whose comma-tags include `tag`. */
export function filterRecipesByTag(recipes: Recipe[], tag: string): Recipe[] {
  if (tag === 'all') return recipes;
  return recipes.filter((r) =>
    r.tags.split(',').map((t) => t.trim()).includes(tag)
  );
}
```

- [ ] **Step 3: Run recipe tests — verify pass**

Run: `cd client && npm test -- src/lib/recipe.test.ts`
Expected: PASS (new + existing `parseSteps`).

- [ ] **Step 4: Write failing insights tests** — `client/src/lib/insights.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { mostCookedRecipes, proteinTargetMet, monthlySpend } from './insights';
import type { MealPlan } from '../api/client';

const plan = (over: Partial<MealPlan>): MealPlan => ({
  id: 1, budget: 180, weeks: 1, stores: 'coles', startDate: null, isHistory: false,
  actualSpend: null, createdAt: '2026-06-03T00:00:00Z', days: [], groceries: [], ...over,
});
const meal = (name: string, protein: number) => ({ id: 1, name, recipeId: 1, recipe: { id: 1, name, protein, fiber: 0, carbs: 0, calories: 0 } as never });
const day = (lunch: ReturnType<typeof meal> | null, dinner: ReturnType<typeof meal> | null) => ({ id: 1, dayNumber: 1, lunch, dinner });

describe('mostCookedRecipes', () => {
  it('counts recipe occurrences across lunch+dinner of every day, ranked desc', () => {
    const p = plan({
      days: [
        day(meal('Tuna pasta', 30), meal('Salmon bowl', 40)),
        day(meal('Tuna pasta', 30), meal('Tuna pasta', 30)),
      ],
    });
    expect(mostCookedRecipes([p], 10)).toEqual([
      { name: 'Tuna pasta', count: 3 },
      { name: 'Salmon bowl', count: 1 },
    ]);
  });

  it('respects the limit', () => {
    const p = plan({ days: [day(meal('A', 1), meal('B', 1)), day(meal('C', 1), null)] });
    expect(mostCookedRecipes([p], 2)).toHaveLength(2);
  });
});

describe('proteinTargetMet', () => {
  it('counts days where lunch+dinner protein meets the daily target', () => {
    const p = plan({ days: [day(meal('a', 30), meal('b', 40)), day(meal('c', 10), meal('d', 10))] });
    // day1: 70 >= 70 met; day2: 20 < 70 not
    expect(proteinTargetMet([p], 70)).toEqual({ met: 1, total: 2, pct: 50 });
  });

  it('returns pct 0 with no target', () => {
    const p = plan({ days: [day(meal('a', 30), null)] });
    expect(proteinTargetMet([p], null).pct).toBe(0);
  });
});

describe('monthlySpend', () => {
  it('groups estimated/actual/budget by YYYY-MM, ordered ascending', () => {
    const a = plan({ id: 1, budget: 180, actualSpend: 100, createdAt: '2026-06-03T00:00:00Z', groceries: [{ estimatedPrice: 50, quantity: '2' } as never] });
    const b = plan({ id: 2, budget: 200, actualSpend: null, createdAt: '2026-05-10T00:00:00Z', groceries: [{ estimatedPrice: 30, quantity: null } as never] });
    const rows = monthlySpend([a, b]);
    expect(rows.map((r) => r.month)).toEqual(['2026-05', '2026-06']);
    expect(rows[1]).toEqual({ month: '2026-06', estimated: 100, actual: 100, budget: 180 });
    expect(rows[0].actual).toBeNull();
  });
});
```

- [ ] **Step 5: Run — verify failure**

Run: `cd client && npm test -- src/lib/insights.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 6: Implement** — `client/src/lib/insights.ts`:

```ts
import type { MealPlan, Day } from '../api/client';
import { sumTotals } from './pricing';

type MealLike = { name: string; recipe?: { protein?: number } | null };

/** Rank recipes by how often they appear (lunch+dinner) across all plan days. */
export function mostCookedRecipes(plans: MealPlan[], limit = 5): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const p of plans) {
    for (const d of p.days as Day[]) {
      for (const slot of [d.lunch, d.dinner] as const) {
        const m = slot as MealLike | null;
        if (m?.name) counts.set(m.name, (counts.get(m.name) ?? 0) + 1);
      }
    }
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/** Share of plan-days whose lunch+dinner protein meets the daily target. */
export function proteinTargetMet(
  plans: MealPlan[],
  dailyProtein: number | null | undefined
): { met: number; total: number; pct: number } {
  let met = 0, total = 0;
  for (const p of plans) {
    for (const d of p.days as Day[]) {
      const lunch = (d.lunch as MealLike | null)?.recipe?.protein ?? 0;
      const dinner = (d.dinner as MealLike | null)?.recipe?.protein ?? 0;
      total++;
      if (dailyProtein != null && lunch + dinner >= dailyProtein) met++;
    }
  }
  return { met, total, pct: total ? Math.round((met / total) * 100) : 0 };
}

/** Estimated/actual/budget spend grouped by YYYY-MM (createdAt), ascending. */
export function monthlySpend(
  plans: MealPlan[]
): { month: string; estimated: number; actual: number | null; budget: number }[] {
  const byMonth = new Map<string, { estimated: number; actual: number | null; budget: number }>();
  for (const p of plans) {
    const month = new Date(p.createdAt).toISOString().slice(0, 7);
    const row = byMonth.get(month) ?? { estimated: 0, actual: null, budget: 0 };
    row.estimated += sumTotals(p.groceries);
    row.budget += p.budget;
    if (p.actualSpend != null) row.actual = (row.actual ?? 0) + p.actualSpend;
    byMonth.set(month, row);
  }
  return [...byMonth.entries()]
    .map(([month, r]) => ({ month, ...r }))
    .sort((a, b) => a.month.localeCompare(b.month));
}
```

- [ ] **Step 7: Run — verify pass**

Run: `cd client && npm test -- src/lib/insights.test.ts`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add client/src/lib/recipe.ts client/src/lib/recipe.test.ts client/src/lib/insights.ts client/src/lib/insights.test.ts
git commit -m "feat(lib): servings scaler, tag filter, insights aggregations" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 5: PlanContext — lift MealPlan.tsx state into a provider

**Files:**
- Create: `client/src/contexts/PlanContext.tsx`

**Interfaces:**
- Consumes: `api.mealPlans.*` (`list`, `listHistory`, `get`, `update`, `archive`, `restore`, `delete`).
- Produces: `PlanProvider` component and `usePlan()` hook exposing `{ tab, summaries, historySummaries, selectedId, plan, loading, editingDate, setEditingDate, switchTab, setSelectedId, refreshPlan, handleStartDateChange, handleArchive, handleRestore, handleDeleteHistory, handleExportICS }`. Consumed by Today/Week/Shop (Tasks 7, 8, 10).

- [ ] **Step 1: Create `client/src/contexts/PlanContext.tsx`** — the state/handlers move here verbatim from `MealPlan.tsx` (logic unchanged):

```tsx
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, type MealPlan as MealPlanType, type MealPlanSummary } from '../api/client';

type Tab = 'active' | 'history';

interface PlanContextValue {
  tab: Tab;
  summaries: MealPlanSummary[];
  historySummaries: MealPlanSummary[];
  selectedId: number | null;
  plan: MealPlanType | null;
  loading: boolean;
  editingDate: boolean;
  setEditingDate: (v: boolean) => void;
  switchTab: (t: Tab) => void;
  setSelectedId: (id: number | null) => void;
  refreshPlan: () => void;
  handleStartDateChange: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  handleArchive: () => Promise<void>;
  handleRestore: (id: number) => Promise<void>;
  handleDeleteHistory: (id: number) => Promise<void>;
  handleExportICS: () => void;
}

const PlanContext = createContext<PlanContextValue | null>(null);

export function PlanProvider({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState<Tab>('active');
  const [summaries, setSummaries] = useState<MealPlanSummary[]>([]);
  const [historySummaries, setHistorySummaries] = useState<MealPlanSummary[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [plan, setPlan] = useState<MealPlanType | null>(null);
  const [loading, setLoading] = useState(false);
  const [editingDate, setEditingDate] = useState(false);
  const latestPlanIdRef = useRef<number | null>(null);
  const tabRef = useRef<Tab>('active');
  tabRef.current = tab;

  async function loadSummaries() {
    try {
      const [active, history] = await Promise.all([
        api.mealPlans.list(),
        api.mealPlans.listHistory(),
      ]);
      setSummaries(active);
      setHistorySummaries(history);
      if (active.length > 0) {
        const latestId = active[0].id;
        if (tabRef.current === 'active') {
          if (latestPlanIdRef.current !== null && latestId !== latestPlanIdRef.current) {
            setSelectedId(latestId);
          } else if (latestPlanIdRef.current === null) {
            setSelectedId((prev) => prev ?? latestId);
          }
        }
        latestPlanIdRef.current = latestId;
      }
    } catch {
      // server may not be running yet
    }
  }

  useEffect(() => {
    loadSummaries();
    const interval = setInterval(loadSummaries, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    setLoading(true);
    api.mealPlans.get(selectedId).then(setPlan).finally(() => setLoading(false));
  }, [selectedId]);

  function switchTab(newTab: Tab) {
    if (newTab === tab) return;
    setTab(newTab);
    const list = newTab === 'active' ? summaries : historySummaries;
    setSelectedId(list.length > 0 ? list[0].id : null);
  }

  function refreshPlan() {
    if (!selectedId) return;
    api.mealPlans.get(selectedId).then(setPlan);
  }

  async function handleStartDateChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (!selectedId) return;
    const value = e.target.value;
    await api.mealPlans.update(selectedId, { startDate: value || null });
    setEditingDate(false);
    refreshPlan();
    await loadSummaries();
  }

  async function handleArchive() {
    if (!selectedId || !plan) return;
    if (!confirm('Move this plan to history?')) return;
    await api.mealPlans.archive(selectedId);
    setSelectedId(null);
    setPlan(null);
    await loadSummaries();
  }

  async function handleRestore(id: number) {
    if (summaries.length > 0 &&
        !confirm('Make this the active plan? The current active plan will be moved to history.')) {
      return;
    }
    await Promise.all(summaries.map((s) => api.mealPlans.archive(s.id)));
    await api.mealPlans.restore(id);
    await loadSummaries();
    setTab('active');
    setSelectedId(id);
  }

  async function handleDeleteHistory(id: number) {
    if (!confirm('Permanently delete this history plan? This cannot be undone.')) return;
    await api.mealPlans.delete(id);
    setPlan(null);
    setSelectedId(null);
    await loadSummaries();
  }

  function handleExportICS() {
    if (!plan) return;
    if (!plan.startDate) { alert('Set a start date first to anchor the calendar.'); return; }
    const start = new Date(plan.startDate);
    const pad = (n: number) => String(n).padStart(2, '0');
    const icsDate = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
    const esc = (s: string) => s.replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MealPrep//EN', 'CALSCALE:GREGORIAN'];
    for (const day of plan.days) {
      const d = new Date(start);
      d.setDate(start.getDate() + (day.dayNumber - 1));
      const dateStr = icsDate(d);
      for (const [slot, meal] of [['Lunch', day.lunch], ['Dinner', day.dinner]] as const) {
        if (!meal) continue;
        lines.push(
          'BEGIN:VEVENT',
          `UID:plan${plan.id}-d${day.dayNumber}-${slot.toLowerCase()}@mealprep`,
          `DTSTART;VALUE=DATE:${dateStr}`,
          `SUMMARY:${esc(`${slot}: ${meal.name}`)}`,
          'END:VEVENT'
        );
      }
    }
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `meal-plan-${plan.id}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const value: PlanContextValue = {
    tab, summaries, historySummaries, selectedId, plan, loading, editingDate,
    setEditingDate, switchTab, setSelectedId, refreshPlan,
    handleStartDateChange, handleArchive, handleRestore, handleDeleteHistory, handleExportICS,
  };
  return <PlanContext.Provider value={value}>{children}</PlanContext.Provider>;
}

export function usePlan(): PlanContextValue {
  const ctx = useContext(PlanContext);
  if (!ctx) throw new Error('usePlan must be used within a PlanProvider');
  return ctx;
}
```

- [ ] **Step 2: Verify build** (nothing consumes it yet — still must typecheck).

Run: `cd client && npm run build`
Expected: succeeds.

- [ ] **Step 3: Commit**

```bash
git add client/src/contexts/PlanContext.tsx
git commit -m "feat(plan): lift plan state + handlers into PlanProvider context" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 6: Responsive nav shell + routing

**Files:**
- Modify: `client/src/components/Sidebar.tsx` (rewritten → labelled rail + mobile bars)
- Modify: `client/src/App.tsx` (Layout + PlanLayout + routes + scroll-to-top)

**Interfaces:**
- Consumes: `icons.tsx` (Task 2), `SettingsModal` (existing), new `pages/Today`, `pages/Week`, `pages/Shop` (Tasks 7/8/10) — but those don't exist yet, so this task creates **stub** pages so routing compiles; later tasks fill them.
- Produces: the app shell. After this task the app boots with the new nav and stubbed Today/Week/Shop rendering "TODO" placeholders; existing Recipes/Insights/Pantry routes still work.

- [ ] **Step 1: Create stub pages** so imports resolve — `client/src/pages/Today.tsx`, `Week.tsx`, `Shop.tsx`:

```tsx
// Today.tsx
export function Today() {
  return <div className="p-10 text-muted">Today (pending)</div>;
}
```
```tsx
// Week.tsx
export function Week() {
  return <div className="p-10 text-muted">Week (pending)</div>;
}
```
```tsx
// Shop.tsx
export function Shop() {
  return <div className="p-10 text-muted">Shop (pending)</div>;
}
```

- [ ] **Step 2: Rewrite `client/src/components/Sidebar.tsx`** as the responsive shell (rail ≥760px, top bar + bottom tab bar <760px):

```tsx
import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { SettingsModal } from './SettingsModal';
import {
  SunIcon, CalendarIcon, BasketIcon, BookIcon, ChartIcon, GearIcon, LeafLogo,
} from './icons';

const NAV = [
  { to: '/', label: 'Today', icon: SunIcon, end: true },
  { to: '/week', label: 'Week', icon: CalendarIcon, end: false },
  { to: '/shop', label: 'Shop', icon: BasketIcon, end: false },
  { to: '/recipes', label: 'Recipes', icon: BookIcon, end: false },
  { to: '/insights', label: 'Insights', icon: ChartIcon, end: false },
];

function Avatar() {
  return (
    <div className="h-9 w-9 rounded-full bg-herb-soft text-herb grid place-items-center text-[13px] font-semibold border border-hairlineControl">
      AS
    </div>
  );
}

export function Sidebar() {
  const [showSettings, setShowSettings] = useState(false);

  return (
    <>
      {/* Desktop rail (>=760px) */}
      <nav className="hidden nav:flex fixed left-0 top-0 h-full w-[92px] bg-surfaceWarm border-r border-hairline flex-col items-center py-5 gap-1 z-30">
        <div className="mb-5"><LeafLogo size={40} /></div>
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `w-[60px] h-[58px] flex flex-col items-center justify-center gap-1 rounded-control transition-colors duration-150 ${
                isActive ? 'bg-herb-soft text-herb' : 'text-muted hover:text-ink'
              }`
            }
          >
            <Icon size={22} />
            <span className="text-[10.5px] font-semibold tracking-tight">{label}</span>
          </NavLink>
        ))}
        <div className="mt-auto flex flex-col items-center gap-3">
          <button
            onClick={() => setShowSettings(true)}
            title="Settings"
            className="w-10 h-10 grid place-items-center rounded-control text-muted hover:text-ink hover:bg-herb-soft transition-colors"
          >
            <GearIcon />
          </button>
          <Avatar />
        </div>
      </nav>

      {/* Mobile top bar (<760px) */}
      <header className="nav:hidden sticky top-0 z-30 flex items-center gap-2 bg-surfaceWarm/95 backdrop-blur px-4 h-14 border-b border-hairline">
        <LeafLogo size={30} />
        <span className="font-display text-[20px] font-semibold text-herb">Mise</span>
        <div className="ml-auto"><Avatar /></div>
      </header>

      {/* Mobile bottom tab bar (<760px) */}
      <nav className="nav:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-5 bg-surfaceWarm border-t border-hairline">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold ${
                isActive ? 'text-herb' : 'text-faint'
              }`
            }
          >
            <Icon size={20} />
            {label}
          </NavLink>
        ))}
      </nav>

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </>
  );
}
```

- [ ] **Step 3: Rewrite `client/src/App.tsx`** with the new layout, route groups, and scroll-to-top:

```tsx
import { useEffect } from 'react';
import { createBrowserRouter, RouterProvider, Outlet, useLocation } from 'react-router-dom';
import { TimezoneProvider } from './contexts/TimezoneContext';
import { PlanProvider } from './contexts/PlanContext';
import { Sidebar } from './components/Sidebar';
import { Today } from './pages/Today';
import { Week } from './pages/Week';
import { Shop } from './pages/Shop';
import { Recipes } from './pages/Recipes';
import { Insights } from './pages/Insights';
import { Pantry } from './pages/Pantry';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function Layout() {
  return (
    <div className="min-h-screen bg-paper">
      <Sidebar />
      <ScrollToTop />
      <main className="nav:ml-[92px] min-h-screen pb-24 nav:pb-0">
        <Outlet />
      </main>
    </div>
  );
}

function PlanLayout() {
  return (
    <PlanProvider>
      <Outlet />
    </PlanProvider>
  );
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      {
        element: <PlanLayout />,
        children: [
          { index: true, element: <Today /> },
          { path: 'week', element: <Week /> },
          { path: 'shop', element: <Shop /> },
        ],
      },
      { path: 'recipes', element: <Recipes /> },
      { path: 'recipes/:id', element: <Recipes /> },
      { path: 'insights', element: <Insights /> },
      { path: 'pantry', element: <Pantry /> },
    ],
  },
]);

export default function App() {
  return (
    <TimezoneProvider>
      <RouterProvider router={router} />
    </TimezoneProvider>
  );
}
```

- [ ] **Step 4: Verify build + boot**

Run: `cd client && npm run build`
Expected: succeeds. Then `npm run dev` and confirm: desktop shows the labelled rail with 5 items; resizing <760px shows the top bar + bottom tab bar; Recipes/Insights/Pantry routes still render (unstyled-old for now); Today/Week/Shop show their placeholders.

- [ ] **Step 5: Commit**

```bash
git add client/src/components/Sidebar.tsx client/src/App.tsx client/src/pages/Today.tsx client/src/pages/Week.tsx client/src/pages/Shop.tsx
git commit -m "feat(nav): labelled desktop rail + mobile bottom tab bar, new routing" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 7: Week view (MealTablePanel restyle + Week page)

**Files:**
- Modify: `client/src/components/MealTablePanel.tsx` (restyle board; drop local `getTodayDayNumber`, import from `lib/date`; keep swap/cook/NutritionSummary)
- Create: `client/src/pages/Week.tsx` (replace stub — header rows + plan selector + board + footer)

**Interfaces:**
- Consumes: `usePlan()` (Task 5), `MealTablePanel`, `lib/date.getTodayDayNumber`, `icons.tsx`.
- `MealTablePanel` props become `{ plan, onRefresh }` (unchanged signature) but it no longer needs `usePlan`; it keeps its own `week` stepper, drag/swap, cook, NutritionSummary.
- Preserves: drag-to-swap (`swapMeals`), cook→pantry, today highlight, daily-average macro cards, `.ics` export, archive, plan selector (Active/History), editable start-date, restore/delete.

- [ ] **Step 1: Restyle `MealTablePanel.tsx`** — apply the token migration map (Conventions). Concrete changes:
  - Delete the local `getTodayDayNumber` function; add `import { getTodayDayNumber } from '../lib/date';`.
  - Panel header → `text-ink font-display`, week stepper buttons `rounded-control text-muted hover:bg-surfaceWarm`.
  - Table header row: `grid-cols-[120px_1fr_1fr_78px]`, `bg-surfaceWarm`, label cells `text-[10.5px] font-bold uppercase tracking-[.06em] text-muted`.
  - Today's row: `bg-[#F3F7F1]` + `border-l-[3px] border-herb` (inset); TODAY pill → `bg-terra text-white text-[10px] font-bold rounded-pill px-1.5`.
  - Meal name link: `text-herb underline underline-offset-2 hover:text-herb-ink`; drag grip uses `GripIcon`; cook icon button uses `CookIcon` (`text-muted hover:text-herb`).
  - Day kcal: `tabular-nums`, `text-herb` on today.
  - Toast: `fixed bottom-6 left-1/2 -translate-x-1/2 bg-ink/90 text-white text-[12px] px-4 py-2 rounded-pill shadow-modal`.
  - `NutritionSummary` cards: `rounded-control bg-surface border border-hairlineControl`, number `font-display` + `text-herb` when met, bar `bg-herb-light` when met else `bg-herb`.
  - **Remove the `<HabitChecklist />` render** from this panel (habits move to Today; see spec). Delete the `HabitChecklist` component from this file.
  - Mine the prototype `Week` section for exact paddings (`px-5 py-3` rows, gaps).

- [ ] **Step 2: Replace `client/src/pages/Week.tsx`** stub — two-row header + board + footer:

```tsx
import { useNavigate } from 'react-router-dom';
import { usePlan } from '../contexts/PlanContext';
import { MealTablePanel } from '../components/MealTablePanel';
import { CalendarIcon, HistoryIcon } from '../components/icons';

const HISTORY_ICON = <HistoryIcon size={14} />;

export function Week() {
  const {
    plan, loading, tab, summaries, historySummaries, selectedId,
    switchTab, setSelectedId, editingDate, setEditingDate, handleStartDateChange,
    handleArchive, handleRestore, handleDeleteHistory, handleExportICS,
  } = usePlan();

  const current = tab === 'active' ? summaries : historySummaries;
  const startDateValue = plan?.startDate ? new Date(plan.startDate).toISOString().slice(0, 10) : '';

  return (
    <div className="mx-auto max-w-[1080px] px-6 nav:px-10 pt-8 pb-16">
      {/* Row 1 — clean header */}
      <div className="flex items-end justify-between gap-4 mb-6">
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-[.14em] text-terra mb-1">
            The plan · {plan?.weeks ?? 1} weeks · ${plan?.budget ?? 0}
          </div>
          <h1 className="font-display text-[34px] font-medium tracking-tight text-ink leading-none">
            {plan ? `Week ${Math.ceil((plan.days[0]?.dayNumber ?? 1) / 7) || 1}` : 'Week'}
          </h1>
          <p className="text-[13px] text-muted mt-1">
            {plan?.startDate
              ? `Starts ${new Date(plan.startDate).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })} · ${plan.days.length} days`
              : 'No start date set'}
          </p>
        </div>
      </div>

      {/* Row 2 — plan management (from old top bar) */}
      <div className="flex items-center gap-3 flex-wrap mb-5">
        <div className="flex items-center gap-1 bg-surfaceWarm rounded-control p-0.5 border border-hairlineControl">
          <button onClick={() => switchTab('active')}
            className={`px-3 py-1 text-[12px] font-medium rounded-control ${tab === 'active' ? 'bg-surface text-ink shadow-card' : 'text-muted'}`}>Active</button>
          <button onClick={() => switchTab('history')}
            className={`flex items-center gap-1.5 px-3 py-1 text-[12px] font-medium rounded-control ${tab === 'history' ? 'bg-surface text-ink shadow-card' : 'text-muted'}`}>
            {HISTORY_ICON} History {historySummaries.length > 0 && `(${historySummaries.length})`}
          </button>
        </div>

        <select value={selectedId ?? ''} onChange={(e) => setSelectedId(Number(e.target.value))}
          className="text-[13px] text-ink bg-surface border border-hairlineControl rounded-control px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-herb">
          {current.length === 0 && <option value="" disabled>{tab === 'history' ? 'No history yet' : 'No plans yet'}</option>}
          {current.map((s) => (
            <option key={s.id} value={s.id}>
              {new Date(s.createdAt).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })} — {s.weeks}w · ${s.budget}
            </option>
          ))}
        </select>

        {plan && tab === 'active' && (
          <div className="flex items-center gap-1.5 text-[12px] text-muted">
            <span>Start:</span>
            {editingDate ? (
              <input type="date" defaultValue={startDateValue} autoFocus
                onBlur={() => setEditingDate(false)} onChange={handleStartDateChange}
                className="text-[12px] border border-herb rounded px-2 py-0.5 focus:outline-none bg-surface" />
            ) : (
              <button onClick={() => setEditingDate(true)}
                className="px-2 py-0.5 rounded-control bg-surface border border-hairlineControl hover:border-herb text-ink">
                {plan.startDate ? new Date(plan.startDate).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Set date'}
              </button>
            )}
          </div>
        )}

        {plan && tab === 'history' && selectedId && (
          <div className="ml-auto flex items-center gap-2">
            <button onClick={() => handleRestore(selectedId)} className="text-[12px] text-herb hover:text-herb-ink px-2 py-1">Restore as active</button>
            <button onClick={() => handleDeleteHistory(selectedId)} className="text-[12px] text-danger hover:text-danger px-2 py-1">Delete</button>
          </div>
        )}
        {loading && <span className="text-[12px] text-muted ml-auto">Loading…</span>}
      </div>

      {/* Board */}
      {plan ? (
        <div className="bg-surface rounded-card shadow-card overflow-hidden">
          <MealTablePanel plan={plan} onRefresh={usePlan().refreshPlan} />
        </div>
      ) : (
        <div className="bg-surface rounded-card shadow-card p-10 text-center text-muted">
          {tab === 'history' ? 'No history yet — archived plans appear here.' : 'No plan yet. Use Claude Desktop to generate and push a meal plan.'}
        </div>
      )}

      {/* Footer */}
      {plan && tab === 'active' && (
        <div className="flex items-center gap-3 mt-5">
          <button onClick={handleExportICS} className="flex items-center gap-1.5 text-[13px] text-herb hover:text-herb-ink">
            <CalendarIcon size={15} /> Export to calendar
          </button>
          <button onClick={handleArchive} className="flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
            {HISTORY_ICON} Archive plan
          </button>
        </div>
      )}
    </div>
  );
}
```

> Note: call `usePlan()` once at the top and destructure `refreshPlan` from it (don't call `usePlan()` inline in JSX as the sketch shows — fix that in implementation: `const { …, refreshPlan } = usePlan();` and pass `onRefresh={refreshPlan}`).

- [ ] **Step 3: Verify build + manual**

Run: `cd client && npm run build`
Expected: succeeds. `npm run dev` → `/week`: plan selector works, board renders with today highlight + drag + cook, footer Export/Archive work, no habit row.

- [ ] **Step 4: Commit**

```bash
git add client/src/components/MealTablePanel.tsx client/src/pages/Week.tsx
git commit -m "feat(week): restyle board, promote to /week with plan selector + footer" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 8: Shop view (GroceryPanel restyle + Shop page + modal)

**Files:**
- Modify: `client/src/components/GroceryPanel.tsx` (restyle budget/store/rows + modal; keep check/print/budget/add-edit/delete logic)
- Create: `client/src/pages/Shop.tsx` (replace stub — wraps GroceryPanel in the Shop header layout)

**Interfaces:**
- Consumes: `usePlan()` (`plan`, `refreshPlan`), `lib/pricing`, `icons.tsx`.
- `GroceryPanel` keeps its `{ plan, onRefresh }` props and all internal state/logic (`checkItem`/`uncheckItem`/`handleToggle`/`handleToggleAll`/`handleDelete`/`commitBudget`/`handlePrint` + `GroceryItemModal`).
- Preserves: check→pantry `create`+`pantryItemId`, uncheck→delete, check/uncheck-all, print window, inline budget edit, add/edit modal with store segmented control, delete, brand-tinted Coles→Woolworths→other grouping.

- [ ] **Step 1: Restyle `GroceryPanel.tsx`** per the token map + prototype `Shop` section:
  - Top actions row → header handled by Shop page; keep GroceryPanel as the list + budget + modal (see Step 2 for the split). Budget pill → dark `bg-herb-deep text-white rounded-card` panel with big `$spend` (font-display) + editable `/$budget` (click-to-edit, keep `commitBudget`) + "{checked} of {total} bought" + green gradient progress bar.
  - Store headers: Coles `bg-[#FBEDEB]` dot/text `text-coles`; Woolworths `bg-[#EBF5EC]` dot/text `text-woolies`; badge `rounded-pill`. Item rows: checkbox checked `bg-herb border-herb` + white `CheckIcon`, name `line-through text-muted` when checked, qty pill `bg-hairlineRow`, price `tabular-nums`, edit `PencilIcon`/delete `TrashIcon` (`hover:text-danger`).
  - `GroceryItemModal`: scrim `bg-ink/40 backdrop-blur-sm`, card `bg-surfaceWarmLight rounded-card shadow-modal border border-hairlineControl`; replace the store `<select>` with a **store segmented control** (three buttons: Coles `text-coles`/Woolworths `text-woolies`/Other), active = `bg-surface shadow-card border-herb`. Keep validation (name required + price ≥ 0).
  - Toasts restyled to dark pill.

- [ ] **Step 2: Replace `client/src/pages/Shop.tsx`** stub — Shop header (kicker, "Grocery list", Check all/Print/Add) + `<GroceryPanel plan={plan} onRefresh={refreshPlan} />`:

```tsx
import { usePlan } from '../contexts/PlanContext';
import { GroceryPanel } from '../components/GroceryPanel';
import { PrinterIcon, PlusIcon, CheckIcon } from '../components/icons';

export function Shop() {
  const { plan, refreshPlan } = usePlan();
  if (!plan) {
    return <div className="mx-auto max-w-[760px] px-6 pt-10 text-muted">No active plan to shop.</div>;
  }
  return (
    <div className="mx-auto max-w-[760px] px-6 nav:px-10 pt-8 pb-16">
      <div className="flex items-end justify-between gap-4 mb-6">
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-[.14em] text-terra mb-1">Week shop</div>
          <h1 className="font-display text-[34px] font-medium tracking-tight text-ink leading-none">Grocery list</h1>
        </div>
      </div>
      <GroceryPanel plan={plan} onRefresh={refreshPlan} />
    </div>
  );
}
```
(Move Check-all / Print / Add affordances into GroceryPanel's own header — they already live there; just restyle the buttons: Add = `bg-herb text-white rounded-control shadow-btn`, Print = icon `text-muted`, Check-all = `text-herb`.)

- [ ] **Step 3: Verify build + manual**

Run: `cd client && npm run build`
Expected: succeeds. `npm run dev` → `/shop`: budget panel + store groups render; checking an item creates a pantry item; budget edit, print window, add/edit modal (store segmented control), delete all work.

- [ ] **Step 4: Commit**

```bash
git add client/src/components/GroceryPanel.tsx client/src/pages/Shop.tsx
git commit -m "feat(shop): promote grocery panel to /shop, budget panel + store segmented modal" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 9: Recipes grid + RecipeCard restyle

**Files:**
- Modify: `client/src/pages/Recipes.tsx` (header + filter chips + grid)
- Modify: `client/src/components/RecipeCard.tsx` (card restyle, shared tag colors)

**Interfaces:**
- Consumes: `api.recipes.*`, `lib/tags.ts` (`tagList`, `tagStyle`), `icons.tsx` (`StarIcon`).
- Preserves: New recipe (RecipeModal), edit/delete, card→detail navigation, detail rating/servings.

- [ ] **Step 1: Restyle `RecipeCard.tsx`** — card `bg-surface rounded-card shadow-card overflow-hidden cursor-pointer`, 132px top image (`h-[132px] object-cover`), name `font-display text-[18px] font-[600]`, rating `StarIcon filled` + number (`text-star`), tag pills use `tagStyle()` inline styles, stats row numbers `font-semibold text-ink`. Use `tagList(recipe.tags)` + `tagStyle`. Edit/Delete buttons `PencilIcon`/`TrashIcon`.

- [ ] **Step 2: Restyle `Recipes.tsx`** grid page:
  - Header: kicker "Your kitchen", H1 "Recipes" (`font-display text-[34px]`), New recipe button `bg-herb text-white rounded-control shadow-btn`.
  - Add filter-chip state: `const [tag, setTag] = useState('all')`; chips All / Quick / High-protein / High-fiber; active = `bg-ink text-paper`, else `bg-surface text-muted border border-hairlineControl`.
  - Grid: `style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))' }}` + `grid gap-4`, `grid-cols-1` fallback on mobile (`grid grid-cols-1 nav:[grid-template-columns:repeat(auto-fill,minmax(230px,1fr))] gap-4`).
  - Render `filterRecipesByTag(recipes, tag).map(...)`.

- [ ] **Step 3: Verify build + manual**

Run: `cd client && npm run build`
Expected: succeeds. `/recipes`: chips filter the grid; card→detail works; New recipe works.

- [ ] **Step 4: Commit**

```bash
git add client/src/pages/Recipes.tsx client/src/components/RecipeCard.tsx
git commit -m "feat(recipes): cookbook grid + tag-filter chips, restyled cards" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 10: Recipe detail restyle

**Files:**
- Modify: `client/src/components/RecipeDetail.tsx`

**Interfaces:**
- Consumes: `lib/recipe.parseSteps` + `scaleQuantity` (Task 4), `lib/tags`, `icons.tsx` (`StarIcon`).
- Preserves: star rating (click-filled-to-clear → `rating=null`), nutrition grid, servings stepper rescale, numbered method, Edit/Delete, back link.

- [ ] **Step 1: Restyle `RecipeDetail.tsx`** per prototype `Recipe detail`:
  - Back link "‹ All recipes" `text-muted hover:text-ink`; Edit/Delete `rounded-control border border-hairlineControl`.
  - Hero image `h-[260px] rounded-card object-cover`.
  - H1 `font-display text-[34px] font-medium`.
  - Stars: reuse `StarIcon` with hover state; click current rating → `onRate(null)`.
  - Tag pills via `tagStyle()`.
  - Nutrition grid: 4 cards `bg-surface rounded-card shadow-card text-center`, number `font-display text-[22px]`, label `text-[11px] uppercase tracking-[.06em] text-muted`.
  - Note callout: `bg-noteBg border border-noteBorder text-noteText rounded-card`.
  - Ingredients: servings stepper `−`/`+` (`MinusIcon`/`PlusIcon`) min 1; render `scaleQuantity(ing.quantity, servings, baseServings)` + unit.
  - Method: numbered `bg-herb text-white rounded-full` indices.

- [ ] **Step 2: Verify build + manual**

Run: `cd client && npm run build`
Expected: succeeds. Detail: rating set/clear, servings rescale, method renders.

- [ ] **Step 3: Commit**

```bash
git add client/src/components/RecipeDetail.tsx
git commit -m "feat(recipe): restyle detail — nutrition grid, servings scaler, method" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 11: Today home (new) + CalorieRing

**Files:**
- Create: `client/src/components/CalorieRing.tsx`
- Modify: `client/src/pages/Today.tsx` (replace stub)

**Interfaces:**
- Consumes: `usePlan()`, `useTimezone()`, `api.profile.get`, `api.recipes.get` + `api.pantry.consume` (cook), `lib/date.getTodayDayNumber`, `lib/date.formatTodayYMD` (habits), `icons.tsx`.
- Produces: the Today home.
- Preserves/adds: cook→pantry, habit chips (localStorage by date), macro/ring vs profile targets, coming-up timeline, "View full week".

- [ ] **Step 1: Create `client/src/components/CalorieRing.tsx`** — 104px conic-gradient ring:

```tsx
export function CalorieRing({ value, target, size = 104 }: { value: number; target: number | null; size?: number }) {
  const pct = target ? Math.min(100, Math.round((value / target) * 100)) : 0;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <div
        className="absolute inset-0 rounded-full"
        style={{ background: `conic-gradient(#9FE0AE ${pct * 3.6}deg, rgba(255,255,255,.14) 0)` }}
      />
      <div className="absolute inset-[10px] rounded-full bg-herb-deep grid place-items-center text-center">
        <div>
          <div className="font-display text-[22px] font-medium text-white leading-none">{value.toLocaleString()}</div>
          <div className="text-[9px] uppercase tracking-wider text-white/60 mt-1">/ {target ?? '—'} kcal</div>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Implement `client/src/pages/Today.tsx`** — structure (mine prototype `Today` for exact paddings):
  - `usePlan()` → `plan`; `useTimezone()` → `timezone`; fetch `profile` via `api.profile.get()`.
  - `todayDayNumber = getTodayDayNumber(plan?.startDate ?? null, timezone)`; pick `today = plan.days.find(d => d.dayNumber === todayDayNumber)`.
  - **Empty states:** no plan → friendly card linking to `/week`. Plan but no `todayDayNumber` (no start date / today out of range) → card prompting to set a start date in Week.
  - Header: kicker `Week ${weekOfToday} · plan starts ${date}` (terra), H1 = day name (font-display 44px), subtitle (date + lunch/dinner names), "View full week" button → `navigate('/week')`.
  - Hero grid `grid grid-cols-1 nav:grid-cols-[1.15fr_0.85fr] gap-5`:
    - **Meals card** (`bg-surface rounded-card shadow-card p-5`): two rows (lunch/dinner) split by `border-t border-hairlineRow`; each row = 104px image (`rounded-control object-cover`, graceful empty) + green slot label + prep mins + name (font-display 23px, link to `/recipes/:id`) + macros line + Cook (`bg-terra text-white rounded-control shadow-btn-terra` + `CookIcon`) / Recipe (`bg-paper text-ink rounded-control border border-hairlineControl`) buttons. Cook handler: `api.recipes.get(recipeId)` → `api.pantry.consume(ingredients)` → toast.
    - **Today's plate** (`bg-herb-deep rounded-card p-5 text-white`): `<CalorieRing value={totalKcal} target={profile.dailyCalories} />` + three macro bars (Protein/Fiber/Carbs vs `dailyProtein/Fiber/Carbs`; fill `bg-herb-light` when met else `bg-[#C9E0CE]`), divider, habit chips (toggle; done `bg-herb-light text-herb-deep` + `CheckIcon`, undone `border border-white/30 text-white/70`).
  - **Coming up:** "COMING UP THIS WEEK" + vertical timeline (`border-l-2 border-[#E2DAC9]`) of the next 3 days after today — day-of-month (font-display) + weekday + lunch/dinner names + day kcal.
  - Habits: reuse the localStorage map keyed by `meal-prep-habits-${formatTodayYMD(timezone)}` (same `DEFAULT_HABITS` list as the old component).
  - Toast: dark pill.

- [ ] **Step 3: Verify build + manual**

Run: `cd client && npm run build`
Expected: succeeds. `/`: with a plan + start date, hero/ring/bars/habits/timeline render; Cook decrements pantry; "View full week" → `/week`; resize to mobile → single column.

- [ ] **Step 4: Commit**

```bash
git add client/src/components/CalorieRing.tsx client/src/pages/Today.tsx
git commit -m "feat(today): new Today home — hero meals, calorie ring, habits, timeline" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 12: Insights rebuild (3 cards + actualSpend)

**Files:**
- Modify: `client/src/pages/Insights.tsx`

**Interfaces:**
- Consumes: `api.mealPlans.list`/`listHistory`/`get`, `api.profile.get`, `lib/insights` (`mostCookedRecipes`, `proteinTargetMet`, `monthlySpend`) (Task 4), `lib/pricing.sumTotals`.
- Preserves: editable `actualSpend` (`api.mealPlans.update({actualSpend})`) inside the Spend card.

- [ ] **Step 1: Rebuild `Insights.tsx`** — `auto-fit minmax(240px,1fr)` cards:
  - Load all plans (active+history) full + profile (existing load pattern).
  - **Spend vs budget card:** use `monthlySpend(rows.map(r=>r.plan))` → 3-bar mini chart (last 3 months, current month `bg-herb`, others `bg-herb-light/50`); keep the **editable actualSpend** (inline edit per the most recent month's plan → `api.mealPlans.update(planId,{actualSpend})` then reload).
  - **Protein target met card:** `proteinTargetMet(plans, profile.dailyProtein)` → donut (conic-gradient `bg-herb` pct) + copy "{met} of {total} days hit your protein target".
  - **Most-cooked recipes card** (full width): `mostCookedRecipes(plans, 5)` → ranked list with rank number + name + count.
  - Header: kicker "Trends", H1 "Insights".
  - Mine prototype `Insights` for card layout.

- [ ] **Step 2: Verify build + manual**

Run: `cd client && npm run build`
Expected: succeeds. `/insights`: 3 cards render with real aggregates; actualSpend editable.

- [ ] **Step 3: Commit**

```bash
git add client/src/pages/Insights.tsx
git commit -m "feat(insights): spend/protein/most-cooked cards with real aggregates" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 13: Settings modal restyle + Pantry link

**Files:**
- Modify: `client/src/components/SettingsModal.tsx`

**Interfaces:**
- Consumes: `api.profile`, `api.data`, `api.system.lan`, `useTimezone`, `qrcode`, `react-router-dom` `useNavigate` (new — for Pantry link).
- Preserves: all 4 tabs (Timezone, Dietary, Data export/import, Phone/LAN-QR).

- [ ] **Step 1: Restyle `SettingsModal.tsx`** per token map: scrim `bg-ink/40 backdrop-blur-sm`, card `bg-surfaceWarmLight rounded-card shadow-modal border border-hairlineControl`, tabs `bg-surfaceWarm rounded-control`, active `bg-surface shadow-card text-ink`, primary buttons `bg-herb text-white rounded-control shadow-btn`, inputs `bg-surface border border-hairlineControl rounded-control focus:ring-herb`. Keep all 4 tabs + their logic intact.
- [ ] **Step 2: Add "Open Pantry" entry** — `const navigate = useNavigate();` and a button in the header (or a small footer row): `onClick={() => { onClose(); navigate('/pantry'); }}` labeled "Open Pantry".
- [ ] **Step 3: Verify build + manual**

Run: `cd client && npm run build`
Expected: succeeds. Gear → modal: all 4 tabs work; "Open Pantry" navigates to `/pantry`.

- [ ] **Step 4: Commit**

```bash
git add client/src/components/SettingsModal.tsx
git commit -m "feat(settings): restyle modal, keep 4 tabs, add Pantry link" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 14: Pantry restyle + remove MealPlan.tsx + final verification

**Files:**
- Modify: `client/src/pages/Pantry.tsx`, `client/src/components/PantryTable.tsx`, `client/src/components/PantryModal.tsx` (restyle, preserve all features)
- Delete: `client/src/pages/MealPlan.tsx` (state now in `PlanContext`; UI in Today/Week)

**Interfaces:**
- Consumes: token map; nothing new.
- Preserves: every Pantry feature (search, categories, expiry, batch delete, move-to-grocery, add/edit).

- [ ] **Step 1: Restyle Pantry trio** — apply the token migration map to `Pantry.tsx` (header, search, category chips, expiring toggle, batch-delete button), `PantryTable.tsx` (table rows, checkboxes, expiry badges), `PantryModal.tsx` (form). Keep all logic. No `apple-*` classes may remain.
- [ ] **Step 2: Delete `MealPlan.tsx`** — `git rm client/src/pages/MealPlan.tsx`. Grep to confirm no remaining imports: `grep -rn "pages/MealPlan" client/src` → must be empty (App.tsx no longer imports it after Task 6).
- [ ] **Step 3: Sweep for stray `apple-*` classes** — `grep -rn "apple-" client/src` → must be empty. Fix any leftovers.
- [ ] **Step 4: Full build + tests**

Run: `cd client && npm run build && npm test`
Expected: build succeeds; all tests pass (`date`, `pricing`, `recipe`, `insights`).
- [ ] **Step 5: Manual end-to-end** — `/` Today (cook→pantry, ring/bars/habits/timeline, View full week), `/week` (plan selector Active/History, start-date, drag-swap, cook, daily averages, Export .ics, Archive, Restore/Delete), `/shop` (check→pantry, check/uncheck-all, budget edit, print, add/edit modal store segmented control, delete), `/recipes` (filter chips, card→detail), detail (rating set/clear, servings rescale, method), `/insights` (3 cards, actualSpend edit), Settings (4 tabs, Pantry link), `/pantry` (search/categories/expiry/batch-delete/move-to-grocery). Resize across 760px.
- [ ] **Step 6: Commit**

```bash
git add -A client/src
git commit -m "feat(pantry): restyle to cookbook tokens; remove old MealPlan page" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Definition of Done

- All six views + responsive rail/bottom-bar shipped; new tokens/fonts live; `apple.*` fully gone.
- Every existing feature preserved (see mapping table in the spec).
- `npm run build` and `npm test` green in `client/`; no stray `apple-*` classes; no imports of the deleted `MealPlan.tsx`.
- No `api/client.ts` or data-shape changes.
