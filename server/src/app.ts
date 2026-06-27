import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import pantryRouter from './routes/pantry';
import mealPlanRouter from './routes/mealPlan';
import recipesRouter from './routes/recipes';
import profileRouter from './routes/profile';

export function createApp() {
  const app = express();
  app.use(cors({ origin: 'http://localhost:3000' }));
  app.use(express.json({ limit: '10mb' }));
  app.use('/api/pantry', pantryRouter);
  app.use('/api', mealPlanRouter);
  app.use('/api/recipes', recipesRouter);
  app.use('/api/profile', profileRouter);

  // Global error handler — turns route errors into a 500 instead of crashing the
  // process. Without this, a thrown error in an async handler becomes an
  // unhandled rejection that kills the whole server.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled route error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return app;
}
