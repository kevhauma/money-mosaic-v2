import { index, integer, sqliteTable } from 'drizzle-orm/sqlite-core';

import { ownerId } from './columns.js';
import { transactions } from './transactions.js';

/**
 * A transfer pair the user unlinked, which auto-link must never propose again (TICKET-TRF-07).
 *
 * Without it, the next import's whole-dataset auto-link pass found the pair again and re-linked it,
 * clearing whatever category the user had set on a leg in the meantime. `POST /transfers/:id/unlink`
 * writes the row; linking the pair again (by hand) deletes it.
 *
 * Per pair, not per transaction: each leg may still auto-link with a *different* counterpart. Both
 * legs **cascade**, because a rejection of a pair that no longer exists can never match anything.
 */
export const rejectedTransferPairs = sqliteTable(
  'rejectedTransferPairs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: ownerId(),
    fromTransactionId: integer('fromTransactionId')
      .notNull()
      .references(() => transactions.id, { onDelete: 'cascade' }),
    toTransactionId: integer('toTransactionId')
      .notNull()
      .references(() => transactions.id, { onDelete: 'cascade' }),
  },
  (table) => [
    index('rejectedTransferPairs_userId_idx').on(table.userId),
    // SQLite does not index a foreign key on its own, and each leg's cascade looks the row up by it.
    index('rejectedTransferPairs_fromTransactionId_idx').on(table.fromTransactionId),
    index('rejectedTransferPairs_toTransactionId_idx').on(table.toTransactionId),
  ],
);
