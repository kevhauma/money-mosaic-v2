import type { Account, Transaction } from '@/core/data-access';
import { resolveCoOwnerByIban } from '@/core/accounts';

export type CoOwnerContributionUpdate = { id: number; categoryId: number };

/**
 * Registry-driven counterpart to user-authored Rules (TICKET-CAT-02): any unlinked, non-manual
 * inflow into a `joint` account whose `counterpartyIban` matches a registered co-owner (ACC-03) is
 * tagged with the seeded "Partner contribution" category, without requiring the user to hand-write
 * a matching Rule. Never touches a manually-set category (FR-CAT-3) or a transfer-linked transaction.
 */
export const resolveCoOwnerContributionUpdates = (
  transactions: Transaction[],
  accountsById: ReadonlyMap<number, Account>,
  partnerContributionCategoryId: number,
): CoOwnerContributionUpdate[] => {
  const updates: CoOwnerContributionUpdate[] = [];

  for (const transaction of transactions) {
    if (transaction.categoryManual || transaction.transferId != null) continue;
    if (transaction.amount <= 0) continue;
    if (transaction.categoryId === partnerContributionCategoryId) continue;

    const account = accountsById.get(transaction.accountId);
    if (!account || account.type !== 'joint') continue;

    const coOwner = resolveCoOwnerByIban(account, transaction.counterpartyIban);
    if (!coOwner) continue;

    updates.push({ id: transaction.id!, categoryId: partnerContributionCategoryId });
  }

  return updates;
};

/** Applies `{ id, categoryId }` updates onto their matching transactions, leaving the rest untouched. */
export const applyCategoryUpdates = (
  transactions: Transaction[],
  updates: CoOwnerContributionUpdate[],
): Transaction[] => {
  const categoryIdById = new Map(updates.map((update) => [update.id, update.categoryId]));
  return transactions.map((transaction) =>
    categoryIdById.has(transaction.id!)
      ? { ...transaction, categoryId: categoryIdById.get(transaction.id!) }
      : transaction,
  );
};

type CategoryPass = (
  transactions: Transaction[],
) => CoOwnerContributionUpdate[] | Promise<CoOwnerContributionUpdate[]>;

/**
 * Rules first, then the co-owner tag over their result, so the tag wins (TICKET-CAT-02). The one
 * precedence both import and "Run rules" go through (TICKET-CAT-15). Returns only each row's net
 * change: a tagged row a rule would relabel and the tag takes back is not in it.
 */
export const categoriseThenTag = async (
  transactions: Transaction[],
  runRules: CategoryPass,
  tagCoOwners: CategoryPass,
): Promise<CoOwnerContributionUpdate[]> => {
  const ruleCategorised = applyCategoryUpdates(transactions, await runRules(transactions));
  const tagged = applyCategoryUpdates(ruleCategorised, await tagCoOwners(ruleCategorised));
  return tagged.flatMap((transaction, index) =>
    transaction.categoryId !== transactions[index].categoryId
      ? [{ id: transaction.id!, categoryId: transaction.categoryId! }]
      : [],
  );
};
