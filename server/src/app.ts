import express from 'express';
import cors from 'cors';
import pantryRouter from './routes/pantry';
import mealPlanRouter from './routes/mealPlan';
import recipesRouter from './routes/recipes';

export function createApp() {
  const app = express();
  app.use(cors({ origin: 'http://localhost:3000' }));
  app.use(express.json({ limit: '10mb' }));
  app.use('/api/pantry', pantryRouter);
  app.use('/api', mealPlanRouter);
  app.use('/api/recipes', recipesRouter);
  return app;
}
