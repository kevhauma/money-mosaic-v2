import type { Transaction } from './entities.js';

/**
 * An account's real bank balance (FR-STAT-1): its opening balance plus every transaction total.
 *
 * What counts toward `transactionTotal` is `transactionTotalsByAccount` below: **every** row on the
 * account, `nullified` ones included, and a joint account's rows at 100% — this is the figure the
 * bank shows, not the user's share (that is net worth's job, TICKET-ACC-07). The Accounts page
 * (`AccountsStore.balancesById`, `computeAccountBalanceHistory`) and the MCP `get_balances` tool
 * both use this one rule (TICKET-SOLID-09).
 */
export const accountBalance = (openingBalance: number, transactionTotal: number): number =>
  openingBalance + transactionTotal;

/** Σ `amount` per account over every row, or only rows booked on or before `upTo` when given. */
export const transactionTotalsByAccount = (
  transactions: readonly Pick<Transaction, 'accountId' | 'amount' | 'bookingDate'>[],
  upTo?: string,
): Map<number, number> => {
  const totals = new Map<number, number>();
  for (const { accountId, amount, bookingDate } of transactions) {
    if (upTo !== undefined && bookingDate > upTo) continue;
    totals.set(accountId, (totals.get(accountId) ?? 0) + amount);
  }
  return totals;
};
