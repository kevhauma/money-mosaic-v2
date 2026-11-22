import type { Account, Category, Transaction } from '@/core/data-access';
import { classifyExpenses, type ClassifiedExpense, type StatsMode } from './classify-for-stats';

/** Default number of transactions surfaced by `computeTopTransactions` when the caller doesn't pass one. */
export const DEFAULT_TOP_TRANSACTIONS_LIMIT = 5;

/**
 * The `limit` largest individual expense transactions in `[from, to]` (FR-STAT-12) — a single big
 * outlier (e.g. one €800 appliance purchase) can otherwise hide inside an otherwise-modest category
 * total. Ranks `classifyForStats`'s `expense` results (TICKET-STAT-55), so it excludes exactly
 * what every other Dashboard figure excludes (`nullified`, transfers, savings movements, `neutral`
 * categories, a co-owner's joint leg) and weighs joint rows the same way. Each entry carries the
 * row and the `amount` it counts for under `mode`: at the user's share under `'share'` (a €1,000
 * joint expense at 50% ranks as €500), the full booked amount under `'raw'`. Under `'cashflow'`
 * (TICKET-ACC-14, one account's page) every negative row counts at its full amount, transfers and
 * savings movements included — a €1,200 move to savings is that account's biggest outgoing.
 * `nullified` rows stay out in every mode, `'cashflow'` included (TICKET-STAT-54).
 * Refunds that net a bucket down (a negative `amount`) are not expenses and never rank.
 * Category name/colour are joined at the UI layer via `CategoriesStore`.
 *
 * Sorted by `amount` descending; two entries of equal size are ordered by `bookingDate`
 * descending (most recent first) as a stable, documented tie-break.
 */
export const computeTopTransactions = (
  transactions: Transaction[],
  from: string,
  to: string,
  ownSavingsIbans: ReadonlySet<string>,
  categoriesById: ReadonlyMap<number, Category>,
  accountsById: ReadonlyMap<number, Account>,
  limit: number = DEFAULT_TOP_TRANSACTIONS_LIMIT,
  mode: StatsMode = 'share',
): ClassifiedExpense[] =>
  classifyExpenses(transactions, from, to, ownSavingsIbans, categoriesById, accountsById, mode)
    .filter(({ amount }) => amount > 0)
    .sort(
      (a, b) =>
        b.amount - a.amount || b.transaction.bookingDate.localeCompare(a.transaction.bookingDate),
    )
    .slice(0, limit);
