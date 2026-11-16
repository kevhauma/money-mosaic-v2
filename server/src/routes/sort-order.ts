import type { RequestHandler } from 'express';

import type { DrizzleDb } from '../db.js';
import { httpError, notFound } from '../http/errors.js';
import { toId } from '../http/validate.js';
import { authUserOf } from '../middleware/require-auth.js';
import { updateOwnedRow, type OwnedTable } from './entity-router.js';

/**
 * `PATCH /sort-order` for any table with a `sortOrder` column — goals (TICKET-SRV-03), accounts and
 * categories (TICKET-NG-20). The body is the whole reorder as `{ id, sortOrder }[]`.
 *
 * **It is applied atomically.** One drag or arrow click writes several rows (a swap, or a renumber
 * of the whole list, TICKET-NG-17); half of it landing would leave two rows claiming one slot. So
 * every entry is validated before anything is written, and the writes share one transaction that
 * an id this user does not own (404) takes back whole. Mount it before the shared entity router,
 * so `/sort-order` is not read as a `/:id` that is not an id.
 */

type SortOrderUpdate = { readonly id: number; readonly sortOrder: number };

const asSortOrderUpdate = (item: unknown): SortOrderUpdate => {
  const { id, sortOrder } = (item ?? {}) as Partial<Record<keyof SortOrderUpdate, unknown>>;
  const parsedId = toId(id);
  if (parsedId === undefined) throw httpError(400, 'Invalid value for "id": expected an integer');
  if (typeof sortOrder !== 'number' || !Number.isInteger(sortOrder))
    throw httpError(400, 'Invalid value for "sortOrder": expected an integer');

  return { id: parsedId, sortOrder };
};

export const sortOrderHandler =
  (db: DrizzleDb, table: OwnedTable): RequestHandler =>
  (req, res) => {
    const user = authUserOf(req);
    if (!Array.isArray(req.body)) throw httpError(400, 'Request body must be an array');
    const updates = req.body.map(asSortOrderUpdate);

    db.transaction((tx) => {
      for (const { id, sortOrder } of updates) {
        if (updateOwnedRow(tx, table, id, { sortOrder }, user.id) === undefined) throw notFound();
      }
    });

    res.status(204).end();
  };
