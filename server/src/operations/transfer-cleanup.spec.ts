import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';

import type { DrizzleDb } from '../db.js';
import { createTestUser, freshDatabase } from '../db.testing.js';
import { accounts } from '../schema/accounts.js';
import { transactions } from '../schema/transactions.js';
import { transfers } from '../schema/transfers.js';
import {
  cleanupTransfersForRemovedTransactions,
  doomedTransactions,
  removeTransactionsWithTransferCleanup,
} from './transfer-cleanup.js';

/**
 * The client's `transfer-cleanup.service.spec.ts`, ported (TICKET-SRV-04) — the same cases,
 * asserted against real SQLite rows instead of mocked repository calls. The old spec could only
 * check that `update(20, { transferId: undefined })` was *called*; here the surviving leg is read
 * back, with foreign keys on, so an incomplete cleanup fails rather than passing quietly.
 */

type Fixture = {
  readonly db: DrizzleDb;
  readonly userId: number;
  /** Inserts a transaction (by default the owner's), optionally carrying a transferId. */
  readonly transaction: (transferId?: number, userId?: number) => number;
  /** Links two transactions, stamping both legs the way the link endpoint does. */
  readonly transfer: (from: number, to: number) => number;
  readonly rowsOf: () => { id: number; transferId: number | null }[];
  readonly transferIds: () => number[];
  /** Marks a transaction as reimbursed by a transfer, JSON and extracted column both. */
  readonly reimburse: (id: number, transferId: number) => void;
  readonly overrideOf: (id: number) => {
    attributionOverride: unknown;
    reimbursementTransferId: number | null;
    categoryId: number | null;
    categoryManual: boolean | null;
  };
};

const setup = (): Fixture => {
  const { db } = freshDatabase();
  const userId = createTestUser(db, 'owner@example.com');
  const accountFor = (owner: number): number =>
    db
      .insert(accounts)
      .values({
        userId: owner,
        name: 'Checking',
        type: 'checking',
        currency: 'EUR',
        openingBalance: 0,
        openingBalanceDate: '2026-01-01',
        color: '#0ea5e9',
        icon: 'bank',
        archived: false,
      })
      .returning({ id: accounts.id })
      .get().id;
  const accountIds = new Map<number, number>();

  let sequence = 0;
  const transaction = (transferId?: number, owner = userId): number => {
    sequence += 1;
    if (!accountIds.has(owner)) accountIds.set(owner, accountFor(owner));
    return db
      .insert(transactions)
      .values({
        userId: owner,
        accountId: accountIds.get(owner)!,
        bookingDate: '2026-03-01',
        amount: -10 * sequence,
        currency: 'EUR',
        rawDescription: `Row ${sequence}`,
        fingerprint: `fp-${sequence}`,
        createdAt: '2026-03-01T10:00:00.000Z',
        transferId: transferId ?? null,
      })
      .returning({ id: transactions.id })
      .get().id;
  };

  const transfer = (from: number, to: number): number => {
    const id = db
      .insert(transfers)
      .values({
        userId,
        fromTransactionId: from,
        toTransactionId: to,
        method: 'manual',
        confidence: 'manual',
        linkedAt: '2026-03-02T09:00:00.000Z',
      })
      .returning({ id: transfers.id })
      .get().id;

    for (const legId of [from, to]) {
      db.update(transactions).set({ transferId: id }).where(eq(transactions.id, legId)).run();
    }
    return id;
  };

  return {
    db,
    userId,
    transaction,
    transfer,
    rowsOf: () =>
      db
        .select({ id: transactions.id, transferId: transactions.transferId })
        .from(transactions)
        // Ordered explicitly: an index scan is free to answer in whatever order it likes.
        .orderBy(transactions.id)
        .all(),
    transferIds: () =>
      db
        .select({ id: transfers.id })
        .from(transfers)
        .all()
        .map((row) => row.id),
    reimburse: (id, transferId) =>
      db
        .update(transactions)
        .set({
          attributionOverride: {
            mode: 'shared',
            jointAccountId: 7,
            reimbursementTransferId: transferId,
          },
          reimbursementTransferId: transferId,
          categoryManual: true,
        })
        .where(eq(transactions.id, id))
        .run(),
    overrideOf: (id) =>
      db
        .select({
          attributionOverride: transactions.attributionOverride,
          reimbursementTransferId: transactions.reimbursementTransferId,
          categoryId: transactions.categoryId,
          categoryManual: transactions.categoryManual,
        })
        .from(transactions)
        .where(eq(transactions.id, id))
        .get()!,
  };
};

describe('cleanupTransfersForRemovedTransactions', () => {
  it('is a no-op when none of the removed transactions carry a transferId', () => {
    const fixture = setup();
    const first = fixture.transaction();
    const second = fixture.transaction();

    const result = fixture.db.transaction((tx) =>
      cleanupTransfersForRemovedTransactions(tx, [{ id: first }, { id: second }], fixture.userId),
    );

    expect(result).toEqual({
      unlinkedTransferIds: [],
      clearedTransferTransactionIds: [],
      clearedAttributionOverrides: [],
    });
    expect(fixture.rowsOf()).toEqual([
      { id: first, transferId: null },
      { id: second, transferId: null },
    ]);
  });

  it("removes the transfer and clears the surviving side's transferId when it isn't also being removed", () => {
    const fixture = setup();
    const doomed = fixture.transaction();
    const surviving = fixture.transaction();
    const transferId = fixture.transfer(doomed, surviving);

    const result = fixture.db.transaction((tx) =>
      cleanupTransfersForRemovedTransactions(tx, [{ id: doomed, transferId }], fixture.userId),
    );

    expect(result).toEqual({
      unlinkedTransferIds: [transferId],
      clearedTransferTransactionIds: [surviving],
      clearedAttributionOverrides: [],
    });
    expect(fixture.transferIds()).toEqual([]);
    expect(fixture.rowsOf()).toEqual([
      // The doomed row keeps its stale transferId: this half only repairs what survives.
      { id: doomed, transferId },
      { id: surviving, transferId: null },
    ]);
  });

  it('removes the transfer but leaves the surviving side alone when it is also in the doomed set', () => {
    const fixture = setup();
    const first = fixture.transaction();
    const second = fixture.transaction();
    const transferId = fixture.transfer(first, second);

    const result = fixture.db.transaction((tx) =>
      cleanupTransfersForRemovedTransactions(
        tx,
        [
          { id: first, transferId },
          { id: second, transferId },
        ],
        fixture.userId,
      ),
    );

    expect(result).toEqual({
      unlinkedTransferIds: [transferId],
      clearedTransferTransactionIds: [],
      clearedAttributionOverrides: [],
    });
    expect(fixture.transferIds()).toEqual([]);
  });

  it('de-duplicates a transferId shared across multiple removed rows', () => {
    const fixture = setup();
    const doomed = fixture.transaction();
    const surviving = fixture.transaction();
    const transferId = fixture.transfer(doomed, surviving);
    const alsoDoomed = fixture.transaction(transferId);

    const result = fixture.db.transaction((tx) =>
      cleanupTransfersForRemovedTransactions(
        tx,
        [
          { id: doomed, transferId },
          { id: alsoDoomed, transferId },
        ],
        fixture.userId,
      ),
    );

    // One transfer, reported once, and the surviving leg cleared once.
    expect(result).toEqual({
      unlinkedTransferIds: [transferId],
      clearedTransferTransactionIds: [surviving],
      clearedAttributionOverrides: [],
    });
  });

  it("never touches another user's transfer, even when its id is handed in", () => {
    const fixture = setup();
    const doomed = fixture.transaction();
    const surviving = fixture.transaction();
    const transferId = fixture.transfer(doomed, surviving);

    const intruder = createTestUser(fixture.db, 'intruder@example.com');
    const result = fixture.db.transaction((tx) =>
      cleanupTransfersForRemovedTransactions(tx, [{ id: doomed, transferId }], intruder),
    );

    expect(result).toEqual({
      unlinkedTransferIds: [],
      clearedTransferTransactionIds: [],
      clearedAttributionOverrides: [],
    });
    expect(fixture.transferIds()).toEqual([transferId]);
  });
});

describe('cleanupTransfersForRemovedTransactions — reimbursement overrides (TICKET-SRV-19)', () => {
  it('clears a surviving expense override that named the removed transfer, JSON and column', () => {
    const fixture = setup();
    const doomed = fixture.transaction();
    const otherLeg = fixture.transaction();
    const transferId = fixture.transfer(doomed, otherLeg);
    const expense = fixture.transaction();
    fixture.reimburse(expense, transferId);

    const result = fixture.db.transaction((tx) =>
      cleanupTransfersForRemovedTransactions(tx, [{ id: doomed, transferId }], fixture.userId),
    );

    // Only the stale reference goes — mode and jointAccountId are the user's own choices.
    expect(result.clearedAttributionOverrides).toEqual([
      { id: expense, attributionOverride: { mode: 'shared', jointAccountId: 7 } },
    ]);
    expect(fixture.overrideOf(expense)).toEqual({
      attributionOverride: { mode: 'shared', jointAccountId: 7 },
      reimbursementTransferId: null,
      categoryId: null,
      categoryManual: true,
    });
  });

  it('does not report or rewrite an override on a transaction that is itself being removed', () => {
    const fixture = setup();
    const first = fixture.transaction();
    const second = fixture.transaction();
    const transferId = fixture.transfer(first, second);
    const doomedExpense = fixture.transaction();
    fixture.reimburse(doomedExpense, transferId);

    const result = fixture.db.transaction((tx) =>
      cleanupTransfersForRemovedTransactions(
        tx,
        [{ id: first, transferId }, { id: doomedExpense }],
        fixture.userId,
      ),
    );

    expect(result.clearedAttributionOverrides).toEqual([]);
    expect(fixture.overrideOf(doomedExpense).reimbursementTransferId).toBe(transferId);
  });

  it("never touches another user's transaction, even one naming the same transfer id", () => {
    const fixture = setup();
    const doomed = fixture.transaction();
    const otherLeg = fixture.transaction();
    const transferId = fixture.transfer(doomed, otherLeg);
    const intruder = createTestUser(fixture.db, 'intruder@example.com');
    const foreign = fixture.transaction(undefined, intruder);
    fixture.reimburse(foreign, transferId);

    const result = fixture.db.transaction((tx) =>
      cleanupTransfersForRemovedTransactions(tx, [{ id: doomed, transferId }], fixture.userId),
    );

    expect(result.clearedAttributionOverrides).toEqual([]);
    expect(fixture.overrideOf(foreign).reimbursementTransferId).toBe(transferId);
  });
});

describe('removeTransactionsWithTransferCleanup', () => {
  it('cleans up transfers, then removes exactly the given transactions', () => {
    const fixture = setup();
    const doomed = fixture.transaction();
    const surviving = fixture.transaction();
    const transferId = fixture.transfer(doomed, surviving);

    const result = fixture.db.transaction((tx) =>
      removeTransactionsWithTransferCleanup(tx, [{ id: doomed, transferId }], fixture.userId),
    );

    expect(result).toEqual({
      removedTransactionIds: [doomed],
      unlinkedTransferIds: [transferId],
      clearedTransferTransactionIds: [surviving],
      clearedAttributionOverrides: [],
    });
    expect(fixture.transferIds()).toEqual([]);
    expect(fixture.rowsOf()).toEqual([{ id: surviving, transferId: null }]);
  });

  it('is a safe no-op for an empty selection', () => {
    const fixture = setup();
    const kept = fixture.transaction();

    const result = fixture.db.transaction((tx) =>
      removeTransactionsWithTransferCleanup(tx, [], fixture.userId),
    );

    expect(result).toEqual({
      removedTransactionIds: [],
      unlinkedTransferIds: [],
      clearedTransferTransactionIds: [],
      clearedAttributionOverrides: [],
    });
    expect(fixture.rowsOf()).toEqual([{ id: kept, transferId: null }]);
  });
});

describe('doomedTransactions', () => {
  it("reads only the signed-in user's rows matching the filter", () => {
    const fixture = setup();
    const first = fixture.transaction();
    const second = fixture.transaction();
    const intruder = createTestUser(fixture.db, 'intruder@example.com');

    expect(doomedTransactions(fixture.db, fixture.userId, eq(transactions.amount, -10))).toEqual([
      { id: first, transferId: null },
    ]);
    expect(second).toBeGreaterThan(first);
    expect(doomedTransactions(fixture.db, intruder, eq(transactions.amount, -10))).toEqual([]);
  });
});
