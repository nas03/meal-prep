import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import pantryRouter from './routes/pantry';
import mealPlanRouter from './routes/mealPlan';
import recipesRouter from './routes/recipes';
import profileRouter from './routes/profile';
import dataRouter from './routes/data';
import { HttpError } from './lib/http';
import { lanHandler, loopbackOrToken, loadOrCreateToken } from './lib/mobile';

// Built client lives at <repo>/client/dist. __dirname is server/dist (built) or
// server/src (tsx) — both resolve to the same place via ../../client/dist.
const CLIENT_DIST = path.resolve(__dirname, '../../client/dist');

/** Known Prisma error shape (code + optional meta). */
function prismaErrorCode(err: unknown): string | undefined {
  return typeof err === 'object' && err !== null ? (err as { code?: string }).code : undefined;
}

export function createApp() {
  const app = express();
  // Allow the local client on any port (Vite may fall back from 3000).
  app.use(cors({ origin: /^http:\/\/localhost:\d+$/ }));
  app.use(express.json({ limit: '10mb' }));

  // Mobile/LAN access — opt-in via MEAL_PREP_LAN=1. Default stays localhost-only.
  const LAN = process.env.MEAL_PREP_LAN === '1';
  const lanPort = Number(process.env.PORT) || 3001;
  const lanToken = LAN ? loadOrCreateToken() : null;
  app.get('/api/_lan', lanHandler({ lan: LAN, port: lanPort, getToken: () => lanToken }));
  if (LAN) app.use('/api', loopbackOrToken(() => lanToken));

  app.use('/api/pantry', pantryRouter);
  app.use('/api', mealPlanRouter);
  app.use('/api/recipes', recipesRouter);
  app.use('/api/profile', profileRouter);
  app.use('/api', dataRouter);

  // Serve the built client (production / `meal-prep` launcher). Skipped in dev,
  // where Vite serves the client on its own port. API routes are registered
  // above, so /api/* never falls into the static handler or SPA fallback.
  if (fs.existsSync(path.join(CLIENT_DIST, 'index.html'))) {
    app.use(express.static(CLIENT_DIST));
    // SPA fallback: any non-/api GET serves index.html so client-side routes
    // (/pantry, /recipes/:id, /insights) work on refresh / deep link.
    app.get(/^\/(?!api\/).*/, (_req, res) => {
      res.sendFile(path.join(CLIENT_DIST, 'index.html'));
    });
  }

  // Centralized error handler. Async route errors reach here via asyncHandler,
  // which prevents the request from hanging (Express 4 doesn't forward async
  // rejections on its own). Known errors map to clean status codes.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (res.headersSent) return;

    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }

    switch (prismaErrorCode(err)) {
      case 'P2025': // record not found for update/delete
        res.status(404).json({ error: 'Record not found' });
        return;
      case 'P2002': { // unique constraint violation
        const target = (err as { meta?: { target?: string[] | string } }).meta?.target;
        const field = Array.isArray(target) ? target.join(', ') : target ?? 'value';
        res.status(409).json({ error: `A record with that ${field} already exists` });
        return;
      }
      case 'P2003': // foreign key constraint failure
        res.status(400).json({ error: 'Invalid reference: a related record does not exist' });
        return;
    }

    console.error('Unhandled route error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
