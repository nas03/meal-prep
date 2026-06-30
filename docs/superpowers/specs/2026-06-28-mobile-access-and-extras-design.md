# Mobile Access + AI Extras — Design Spec

**Date:** 2026-06-28
**Status:** Approved

Adds phone-friendly shopping access (Feature #2) plus four lower-effort AI/data
features to the Meal Prep app. All grounded in the existing codebase (see
`ARCHITECTURE.md`).

---

## 1. Mobile shopping access (#2)

**Decision (approved):** Opt-in LAN + random access token. The server stays
bound to `127.0.0.1` by default (the localhost-only hardening is preserved).
Only when `MEAL_PREP_LAN=1` does it bind `0.0.0.0`, and then every non-loopback
request must carry the access token.

### Components

- **Server — `server/src/lib/mobile.ts`**
  - `loopbackOrToken(token)` Express middleware: allow if `req.socket.remoteAddress`
    is loopback **or** the request carries `x-mealprep-token` header / `?token=`
    matching the token. Else `401`.
  - Token is generated once on first run and stored in `server/.lan-token`
    (gitignored). Loaded into memory at boot.
  - `GET /api/_lan` (loopback-only): returns `{ lan, ips, port, token }` where
    `ips` are the machine's private IPv4s from `os.networkInterfaces()`. Used by
    the desktop UI to render the QR code.
- **Server — bind:** `index.ts` binds `0.0.0.0` when `MEAL_PREP_LAN=1`, else
  `127.0.0.1` (unchanged). Mobile middleware is mounted only when LAN is on.
- **Same-origin → no CORS change.** In app mode the client is served from the
  same `:3001` origin as the API, so phone requests are same-origin and need no
  CORS headers (CORS still only matters for Vite :3000 → API :3001 in dev).
- **Client — token plumbing:** on load, read `?token` from the URL into
  `localStorage`; `api/client.ts` attaches `x-mealprep-token` when present.
  Loopback (desktop) has no token → middleware still allows loopback.
- **Client — Phone-access panel:** a Settings tab that calls `/api/_lan`; if
  `lan`, renders a QR (via the `qrcode` dep) for
  `http://<ip>:<port>/?token=<token>`; else shows the enable instructions.
- **Client — responsive pass:** meal-plan split panels stack under a width
  breakpoint; grocery rows get larger touch targets + sticky store headers
  (de-facto "shopping mode"). Desktop layout unchanged above the breakpoint.
- **PWA:** `client/public/manifest.json` (name, theme `#0071e3`, the new app
  icon at 192/512), linked from `index.html`; a minimal service worker
  (`client/public/sw.js`) caches the app shell + does network-first-with-cache-
  fallback for `/api/meal-plans*` so the installed PWA opens and shows the last
  plan/grocery list offline. **Offline check/uncheck queuing is out of scope**
  (noted follow-up); offline *view* is in scope.

---

## 2. Backup / export

- `GET /api/export` → JSON snapshot: `{ version, exportedAt, recipes[](+ingredients), pantry[], profile, plans[]{ +groceries[], +days[]{ dayNumber, lunch{recipeName,recipeId}, dinner{...} } } }`.
- `POST /api/import` → additive merge by default: profile upsert; recipes upsert
  by name (ingredients full-replace); pantry + plans appended (plans rebuild
  meals/days, re-linking `recipeId` by name). `?replace=true` truncates all
  tables first (within a transaction) for a full restore.
- Client: Settings → Export (downloads JSON) / Import (file picker → POST).

---

## 3. "Use up what's expiring" suggestions

- New read-only MCP tool `mealprep_suggest_for_expiring`: reads the pantry,
  selects items expiring within `EXPIRY_SOON_DAYS` (5) or with a `leftover`,
  asks Claude for recipe ideas that use them (forced tool-use schema), returns
  `structuredContent`. Requires `ANTHROPIC_API_KEY`.
- Pure helper `selectExpiring(pantry, now, days)` (+ `daysUntil`) in
  `generate.ts`, unit-tested.

---

## 4. Natural-language plan edits

- New server endpoint `PATCH /api/meal-plans/:id/day/:dayNumber/slot/:slot`
  (slot = `lunch|dinner`): locates the day, sets that meal's `name` + `recipeId`,
  creating/reusing the recipe as needed. TDD'd.
- New MCP tool `mealprep_adjust_plan({ planId, instruction })`: fetches the plan,
  asks Claude to return `{ changes: [{ day, slot, recipe }] }` (forced tool-use),
  ensures each recipe exists (`POST /recipes` upsert-by-name → `P2025`? use
  create-if-missing), then PATCHes each slot. Requires `ANTHROPIC_API_KEY`.

---

## 5. Retry + fallback for AI generation

- `withRetry(fn, { tries, delay })` + `isTransient(err)` in `generate.ts`.
  Retries transient transport/overload errors (network, `ECONNRESET`, 429, 5xx,
  529) with exponential backoff; does **not** retry structural errors (missing
  tool_use, 4xx auth/bad-request). `callClaudeForJson` wraps its `create` call
  in `withRetry` (default 3 tries).

---

## Non-goals / follow-ups

- Offline mutation queuing (check/uncheck while offline → sync on reconnect).
- Multi-user / household sharing.
- Public/remote tunnel (Tailscale/cloudflared) — the user can add this without
  code changes once LAN binding exists.
