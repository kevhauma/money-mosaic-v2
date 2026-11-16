import type { Account, Transaction } from '@/core/data-access';
import { normalizeIban } from '@/shared/utils';

/**
 * How a leg finds the own account on its other end — shared by `saving-velocity.ts` and
 * `money-flow-graph.ts` so the two can never disagree on what counts as a transfer (TICKET-STAT-50).
 */

/** Every own account's id by normalized IBAN — the fallback for a leg with no linked sibling. */
export const accountIdsByIban = (
  accountsById: ReadonlyMap<number, Account>,
): Map<string, number> => {
  const byIban = new Map<string, number>();
  for (const account of accountsById.values()) {
    const iban = normalizeIban(account.iban);
    if (iban) byIban.set(iban, account.id!);
  }
  return byIban;
};

export const legsByTransfer = (transactions: Transaction[]): Map<number, Transaction[]> => {
  const legs = new Map<number, Transaction[]>();
  for (const transaction of transactions) {
    if (transaction.transferId == null) continue;
    legs.set(transaction.transferId, [...(legs.get(transaction.transferId) ?? []), transaction]);
  }
  return legs;
};

/**
 * The account on the other side of one leg. The linked sibling wins over the IBAN: a leg can carry
 * both, and a confirmed transfer link is the stronger fact.
 */
export const counterpartOf = (
  transaction: Transaction,
  legs: ReadonlyMap<number, Transaction[]>,
  accountIdByIban: ReadonlyMap<string, number>,
): number | undefined => {
  const sibling = (legs.get(transaction.transferId as number) ?? []).find(
    (leg) => leg.id !== transaction.id,
  );
  return sibling?.accountId ?? accountIdByIban.get(normalizeIban(transaction.counterpartyIban));
};
