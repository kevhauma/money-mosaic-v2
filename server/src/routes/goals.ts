import { Router } from 'express';

import type { DrizzleDb } from '../db.js';
import { savingsGoals } from '../schema/savings-goals.js';
import { createEntityRouter } from './entity-router.js';
import { sortOrderHandler } from './sort-order.js';

/**
 * `/api/goals` (TICKET-SRV-03) — the shared entity router over `savingsGoals`, plus the atomic
 * `PATCH /sort-order` (see `sort-order.ts`).
 *
 * Goals are funded top-down (TICKET-FUT-05), so `sortOrder` decides which goal's ETA moves when
 * another is dragged above it — a half-applied reorder would leave two goals claiming one slot and
 * the forecast reading from an order the user never chose.
 */
export const createGoalsRouter = (db: DrizzleDb): Router => {
  const router = Router();

  router.patch('/sort-order', sortOrderHandler(db, savingsGoals));
  router.use(createEntityRouter({ db, table: savingsGoals }));

  return router;
};
