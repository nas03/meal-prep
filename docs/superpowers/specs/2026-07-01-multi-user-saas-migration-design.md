# Meal Prep — Multi-User SaaS Migration (Architecture & Roadmap)

- **Date:** 2026-07-01
- **Status:** Draft roadmap (decisions pending) — for review before execution
- **Scope:** Transform Meal Prep from a local-first, single-user app into a hosted, multi-user web product
- **Companion docs:** [`ARCHITECTURE.md`](../../../ARCHITECTURE.md) (current architecture, authoritative), [`README.md`](../../../README.md) (run/dev), [`REQUIREMENTS.md`](../../../REQUIREMENTS.md) (feature list)

> This document is **not** an implementation plan for a single PR — it is a phased
> architecture roadmap. Each phase is sized so it can later be turned into its own
> spec → plan → implementation cycle (the same flow used for the 2026-06-30 UI overhaul).

---

## 1. TL;DR

Meal Prep today is a **local-first, single-user** app: SQLite file DB, loopback-only
Express server, optional LAN access behind one shared token, Claude Desktop pushes
plans in via a local MCP bridge, and a `meal-prep` launcher / `.app` bundle runs it
all as one process. That design is deliberate and already quite robust *for one
user on their own machine* (see ARCHITECTURE.md §6–7).

To become a **hosted multi-user SaaS**, three things must change at the core, and
they drive almost everything else:

1. **Multi-tenancy** — a `User` model + `ownerId` on every owned table; every query
   scoped by the authenticated user.
2. **Real authentication** — replace the LAN shared-token model with per-user
   auth (OAuth + email/password) issuing verifiable tokens.
3. **Postgres** — replace SQLite with a managed relational DB built for concurrency
   and managed backups.

Everything else (env config, server-side validation, container hosting, CI/CD,
rate limiting, observability, the MCP integration) enables or hardens those three.

**Recommended path:** Phase 0 (foundations, no product change) → Phase 1 (auth +
multi-tenancy, the big one) → Phase 2 (deploy) → Phase 3 (harden/observe) →
Phase 4 (product: billing/email/MCP). Use **Supabase** (Postgres + Auth in one) +
**Vercel** (client) + **Fly.io/Railway** (API) to minimize vendors, or **Clerk** if
you want the best auth DX.

---

## 2. Current state (what we're starting from)

Verified against the code on 2026-07-01:

- **Data layer:** Prisma + **SQLite** (`server/prisma/schema.prisma`, `dev.db`).
  Models: `MealPlan`, `Day`, `Meal`, `GroceryItem`, `PantryItem`, `Recipe`,
  `RecipeIngredient`, `Profile`. **No `User`, no ownership on any model.**
  `Profile` is a single row (`id = 1`).
- **Auth:** none. `server/src/lib/mobile.ts` implements a single random
  **shared** access token for opt-in LAN/phone access (`MEAL_PREP_LAN=1`); the
  client captures `?token=` and sends `x-mealprep-token`. Server binds
  `127.0.0.1` by default.
- **Client API base:** hardcoded `http://localhost:3001/api`
  (`client/src/api/client.ts:1`).
- **Server:** Express + centralized error handler mapping Prisma codes → HTTP
  (`server/src/app.ts`); `asyncHandler`, `HttpError`, `parseId`, `parseDate`
  (`server/src/lib/http.ts`); idempotent deletes; `prisma.$transaction` for
  multi-step writes. **No server-side body validation layer** (client validates;
  server has `parseId`/`parseDate` only). CORS locked to `http://localhost:*`.
- **MCP:** `mcp-server/` is a stdio bridge to `localhost:3001` + an AI generator
  (Anthropic API). It writes plans for **the one local user**.
- **Distribution:** `bin/meal-prep.mjs` launcher + `make-macos-app.sh` `.app`
  bundle — personal/local distribution, not hosting.
- **Tests:** server has Vitest + supertest with mocked Prisma (~17 tests);
  client has infra but no component tests; mcp-server untested.

**Strengths to preserve:** Prisma (DB swap is mechanical), the typed `api` client,
centralized error handling, transaction discipline, idempotent deletes, supertest
route tests (great foundation for adding auth tests).

---

## 3. Target architecture

```
┌────────────────────────┐     ┌────────────────────────┐
│  Browser / PWA         │     │  Claude Desktop + MCP   │
│  React SPA (Vercel)    │     │  (per-user API key)     │
└──────────┬─────────────┘     └──────────┬─────────────┘
           │ HTTPS (API token / session)   │ HTTPS + Authorization
           ▼                               ▼
┌──────────────────────────────────────────────────────────┐
│  API — Express + Prisma  (Fly.io / Railway, Docker)       │
│  • requireAuth middleware → req.userId                     │
│  • every query scoped by ownerId                           │
│  • zod validation, rate limit, helmet, CORS to client origin│
└──────────┬───────────────────────────┬───────────────────┘
           │                           │
           ▼                           ▼
┌─────────────────────────┐  ┌──────────────────────────┐
│  Postgres (Neon/RDS)    │  │  Auth (Clerk or Supabase)│
│  multi-tenant, managed  │  │  OAuth + email/pw, JWT   │
│  backups, PITR          │  │  hosted UI               │
└─────────────────────────┘  └──────────────────────────┘
           ▲
           │ (AI generation still calls Anthropic API directly from mcp-server,
            │  or optionally from the API server if generation moves server-side)
```

**Two deployment shapes to choose between (Decision D3):**
- **Single-vendor:** Supabase (Postgres + Auth) + Vercel (client) + a small API
  container. Fewest moving parts.
- **Best-of-breed:** Neon (Postgres) + Clerk (Auth) + Fly/Railway (API) + Vercel
  (client). More control, more vendors.

---

## 4. The three core changes

### 4.1 Multi-tenancy — `User` + `ownerId` everywhere

The single largest change; touches all five routers and the schema.

**Schema sketch** (`schema.prisma`):

```prisma
model User {
  id           String   @id @default(cuid())   // or the auth provider's user id
  email        String   @unique
  createdAt    DateTime @default(now())
  plans        MealPlan[]
  pantry       PantryItem[]
  recipes      Recipe[]
  profile      Profile?
}

model MealPlan {
  // …existing fields…
  ownerId      String
  owner        User     @relation(fields: [ownerId], references: [id], onDelete: Cascade)
  // …days, groceries…
}
// Same ownerId + relation added to: PantryItem, Recipe (if per-user — see D2), Profile.
// Profile drops its single-row convention — becomes one-per-user (ownerId @unique).
```

**Access-control middleware** (`server/src/lib/auth.ts`, new):

```ts
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express { interface Request { userId: string } }
}

// Verifies the auth token (Clerk sessionId → JWT, or Supabase session JWT),
// rejects with 401 if missing/invalid, else sets req.userId.
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  const userId = await verifyToken(token);   // provider-specific
  if (!userId) throw new HttpError(401, 'Unauthorized');
  req.userId = userId;
  next();
});
```

**Every route** then (a) mounts under `requireAuth` and (b) scopes queries:
`prisma.mealPlan.findMany({ where: { ownerId: req.userId } })`. Reads/updates/deletes
must additionally confirm the record belongs to `req.userId` (or return 404) to
prevent IDOR — this is the #1 security risk in a multi-tenant port.

### 4.2 Authentication — replace the shared LAN token

- **Pick a provider** (Decision D1): Clerk or Supabase Auth (recommended over
  rolling JWT/sessions yourself).
- Client gets a session/JWT after login; `api/client.ts` sends
  `Authorization: Bearer <token>` instead of `x-mealprep-token`.
- Add login/signup UI, an `AuthContext`, and protected routes in the client.
- Server `requireAuth` verifies the token via the provider's SDK/keys.
- The LAN/phone model (`lib/mobile.ts`, QR code, `x-mealprep-token`) is **retired**
  for the SaaS deployment (it's inherently single-secret). The PWA/installable
  angle survives via normal HTTPS + auth.

### 4.3 SQLite → Postgres

- Flip `datasource db { provider = "postgresql" }` and move to **`prisma migrate`**
  (you're on `db push` today, which is dev-only). The schema uses only portable
  types (`Int/Float/String/DateTime?`), so the migration is mechanical.
- `stores`/`tags` are comma-strings today — fine in Postgres too; optional later
  cleanup to native arrays or junction tables is just that (optional).
- Use a **managed** Postgres (Neon/Supabase/RDS) for automated backups + PITR.
- Run `prisma migrate deploy` in the release step (not `db push`).

---

## 5. Decisions to make before Phase 1

These materially change the work. Recommendations are a starting point — your call.

| # | Decision | Options | Recommendation |
|---|---|---|---|
| **D1** | Auth provider | (a) Clerk (b) Supabase Auth (c) roll-your-own JWT/sessions | **Clerk** for best DX + hosted UI; **Supabase** if you want one vendor for DB+auth |
| **D2** | Recipes ownership | (a) per-user (each owns their own) (b) shared global library (c) hybrid (global seed + personal copies) | **Per-user** to start — matches the current "your kitchen" model and simplifies permissions. Revisit shared library as a feature later. |
| **D3** | Hosting stack | (a) Supabase+Vercel+API container (single-vendor-ish) (b) Neon+Clerk+Fly+Vercel (best-of-breed) | Pick to match D1. If Clerk → best-of-breed; if Supabase Auth → single-vendor. |
| **D4** | MCP / Claude-Desktop flow | (a) MCP targets the **hosted API with a per-user API key** (b) MCP stays local/self-host only (c) move generation server-side, MCP becomes a thin client | **(a)** — preserves the headline "Claude pushes plans" flow into a user's account. See §8. |
| **D5** | Monetization | (a) free for now (b) Stripe billing from day one (c) add later | **Add later** (Phase 4) unless you're charging at launch. Don't let billing block the core migration. |

---

## 6. Phased roadmap

Each phase is independently shippable. Effort is a rough T-shirt size for a solo
dev. **Phase 0 first** — it de-risks everything without changing the product.

### Phase 0 — Foundations (no product change) · *Size: M*
Make the codebase deployment-shaped before touching auth or data ownership.

- **Env-driven client config:** `VITE_API_URL` replaces hardcoded `localhost:3001`
  (`client/src/api/client.ts:1`). Add `.env` handling; keep `localhost` as the dev
  default.
- **Server-side validation:** introduce **zod** schemas for every route body
  (`server/src/routes/*`). Today the client validates alone; any non-loopback
  exposure needs server validation. Co-locate schemas with routes.
- **Local Postgres:** run Postgres locally (Docker) and migrate the schema, so
  you develop against the real engine and catch SQLite-only assumptions early.
  Switch to `prisma migrate`.
- **Health endpoint + tests:** add `GET /health`; expand the supertest suite to
  cover the validation layer.
- **Verify:** `npm test` green in `server/` + `client/`; app still runs locally
  against Postgres with no behavior change.

### Phase 1 — Auth + multi-tenancy (the core) · *Size: L*
The transformation that makes it multi-user.

- Implement **D1** (auth provider): SDK in client + `requireAuth` in server.
- Implement **D4** skeleton: per-user API-key issuance endpoint
  (`POST /api/me/api-keys`) used later by MCP.
- Schema: add `User` + `ownerId` (§4.1); migrate existing local data to a single
  seed user so nothing is lost. Add `@@index([ownerId])` on owned tables.
- Re-scope **every** route to `ownerId`; add ownership checks on all
  read/update/delete (IDOR hardening). Convert `Profile` to per-user.
- Client: `AuthContext`, login/signup screens, protected routes, send bearer token.
- Tests: add auth + tenancy tests (user A cannot read/write user B's data).
- **Verify:** two accounts can't see each other's plans/pantry; all existing
  features work per-user.

### Phase 2 — Deploy · *Size: M*
- **Containerize the API** (Dockerfile: build server + client, run server serving
  `client/dist`, or split API/client containers). Lock CORS to the client origin.
- **Host:** API → Fly.io/Railway/Render; client → Vercel/Cloudflare Pages; DB →
  managed Postgres (Neon/Supabase/RDS). Wire `DATABASE_URL`, auth secrets,
  `CORS_ORIGIN`, `NODE_ENV=production`.
- **CI/CD:** GitHub Actions — lint/build/test gate on PR; auto-deploy on merge.
  Run `prisma migrate deploy` pre-start.
- **Verify:** end-to-end on production URLs; a real signup → plan → shop flow.

### Phase 3 — Harden & observe · *Size: S–M*
- **Rate limiting** (`express-rate-limit`) on auth + write endpoints.
- **Security headers** (`helmet`), strict CORS, CSRF posture if using cookies.
- **Secrets:** all via env/secret manager; rotate keys; no secrets in repo.
- **Observability:** structured logging (`pino`), error tracking (Sentry),
  uptime monitoring, a `/health` + readiness check.
- **Backups:** confirm managed-DB backup schedule + test a restore.
- **Verify:** load test the API; simulate a crash; confirm logs + alerts fire.

### Phase 4 — Product · *Size: M (if billing)*
- **Billing** (D5): Stripe Checkout + webhooks → `Subscription`/`Plan` on `User`.
- **Transactional email:** welcome, receipts (Postmark/Resend).
- **MCP at scale (D4):** hosted API-key auth for the MCP bridge (§8).
- **Onboarding + content:** default recipes/pantry seed for new signups, empty
  states, terms/privacy.
- **Verify:** a brand-new user can sign up, connect Claude Desktop, and get a plan
  pushed into their account end-to-end.

---

## 7. Cross-cutting concerns

- **Data migration:** when adding `ownerId`, backfill existing rows to a single
  seed user (your account) so the local dev DB survives the transition. In prod,
  each signup starts empty (plus any onboarding seed from Phase 4).
- **Shared types drift:** client and server each declare their own interfaces
  today (ARCHITECTURE.md §7). Optional improvement during this migration: extract
  a small shared `types/` package so the new auth/owner fields can't drift.
- **Validation convention:** keep the existing edge-validation habit
  (`parseId`/`parseDate`) and extend it with zod at every route boundary.
- **Single-active-plan invariant** (ARCHITECTURE.md §4.5) must remain scoped
  *per user* — the restore transaction archives that user's active plans, not all
  plans globally.

---

## 8. The MCP / Claude-Desktop wrinkle (read this before Phase 1)

Today the headline flow is: Claude Desktop → `mcp-server/` (stdio) → writes to
`localhost:3001` → the one local user sees the plan within 5 s. This is **inherently
single-user/single-host**: the MCP server talks to a local API with no auth.

For SaaS this breaks. Recommended resolution (**D4-a**):

- The hosted API issues **per-user API keys** (`User.apiKey`, hashed; rotate-able).
- `mcp-server/` is configured with `MEAL_PREP_API_URL` (the hosted API) +
  `MEAL_PREP_API_KEY` (the user's key), read from a local `.env`.
- `appFetch()` (the existing thin HTTP bridge in `mcp-server/src/index.ts`) sends
  `Authorization: Bearer <apiKey>`, and the API's `requireAuth` accepts either a
  session token (web client) **or** an API key (MCP), both resolving to `userId`.
- The user's onboarding: "Settings → API key → copy into your Claude Desktop MCP
  config." Documented in README + USAGE.

This keeps the "ask Claude to plan my week" experience intact while routing it to
the user's hosted account. **Decide D4 before Phase 1**, because the `requireAuth`
design (token vs key) depends on it.

---

## 9. Risks & open questions

- **IDOR / authorization bugs** are the highest-severity risk in a tenancy port —
  every read/write must prove ownership. Mitigate with exhaustive tenancy tests
  in Phase 1 and a code-review gate.
- **MCP auth friction:** per-user API keys add a setup step; weigh against keeping
  a "self-host" edition of the app (the current launcher) for power users.
- **Cost creep:** managed Postgres + auth + hosting + Anthropic API (generation)
  have monthly floors. Model unit economics before Phase 4 if monetizing.
- **AI generation placement:** generation currently lives in `mcp-server` (caller's
  machine, caller's Anthropic key). For a true SaaS you may want generation
  server-side (your key, your rate limits) — that's a Phase 4+ decision, not a
  blocker for 0–3.
- **The local-first edition:** decide whether the `meal-prep` launcher / `.app`
  stays a supported product (self-host, single-user) alongside the SaaS, or is
  retired. Keeping it doubles test surface but preserves the offline/local story.

---

## 10. Appendix — concrete sketches

### 10.1 Env vars (Phase 0 / 2)
```
# client/.env
VITE_API_URL=http://localhost:3001        # dev default; production = https://api.<host>

# server/.env
DATABASE_URL=postgres://...                # was file:./dev.db
CLERK_SECRET_KEY=...   # or SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
CORS_ORIGIN=https://app.<host>
NODE_ENV=production
```

### 10.2 `requireAuth` accepts session *or* API key (Phase 1, supports D4)
```ts
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const auth = req.headers.authorization ?? '';
  const userId = auth.startsWith('Bearer ')
    ? (await verifySessionJwt(auth.slice(7))) ?? await resolveApiKey(auth.slice(7))
    : null;
  if (!userId) throw new HttpError(401, 'Unauthorized');
  req.userId = userId;
  next();
});
```

### 10.3 Ownership guard helper (Phase 1 — prevents IDOR)
```ts
// Fetch a owned record or 404 — use for every /:id update/delete.
async function getOwned(req: Request, prisma: PrismaClient, kind: 'mealPlan' | ...) {
  const rec = await prisma[kind].findUnique({ where: { id: parseId(req) } });
  if (!rec || rec.ownerId !== req.userId) throw new HttpError(404, 'Not found');
  return rec;
}
```

### 10.4 Minimal API Dockerfile (Phase 2)
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
RUN npm run build --prefix client && npm run build --prefix server
ENV NODE_ENV=production
EXPOSE 3001
CMD ["node", "server/dist/index.js"]
```
(API serves `client/dist`, mirroring the current app-mode behavior in `app.ts`.)

---

## 11. Suggested first step

If you decide to proceed, **start with Phase 0** (env config + zod validation +
local Postgres). It's the lowest-risk, highest-leverage slice, it requires none of
the D1–D5 decisions, and it can be spec'd → planned → shipped as a single cycle —
exactly like the UI overhaul. The big auth/multi-tenancy work (Phase 1) comes
after, once D1–D4 are settled.
