import type { Transaction } from '@/core/data-access';

/**
 * What removing a set of transactions did to the transfers that linked them.
 *
 * The cleanup itself is server-side (`server/src/operations/transfer-cleanup.ts`, ported in
 * TICKET-SRV-04): removing a transaction has to unpick every `Transfer` touching it and clear the
 * surviving leg's `transferId` in the same transaction, which no sequence of HTTP calls can promise.
 * What stayed on the client is this shape — `AccountsStore`, `TransactionsStore` and
 * `ImportBatchesStore` mirror it (through {@link cleanupPatches}), since a store cannot learn what
 * cascaded any other way.
 */
export type TransferCleanupResult = {
  /** Transfer records removed because one side belonged to the removed transactions. */
  unlinkedTransferIds: number[];
  /** Surviving (not-removed) transactions whose transferId was cleared as a result. */
  clearedTransferTransactionIds: number[];
  /**
   * Surviving transactions whose `attributionOverride.reimbursementTransferId` named a removed
   * transfer, with the override as it now reads — only that reference is dropped (TICKET-SRV-19).
   */
  clearedAttributionOverrides: {
    id: number;
    attributionOverride: Transaction['attributionOverride'];
  }[];
};

export type RemoveTransactionsWithCleanupResult = TransferCleanupResult & {
  /** Transactions actually removed. Ids that matched no row of the caller's are absent. */
  removedTransactionIds: number[];
};

/**
 * The `TransactionsStore.patchMany` updates that mirror a cleanup: cleared `transferId`s and cleared
 * reimbursement references, merged per transaction — `patchMany` keeps only the last update it is
 * given for an id, so a row in both lists must arrive as one.
 */
export const cleanupPatches = ({
  clearedTransferTransactionIds,
  clearedAttributionOverrides,
}: TransferCleanupResult): { id: number; changes: Partial<Transaction> }[] => {
  const changes = new Map<number, Partial<Transaction>>(
    clearedTransferTransactionIds.map((id) => [id, { transferId: undefined }]),
  );
  for (const { id, attributionOverride } of clearedAttributionOverrides)
    changes.set(id, { ...changes.get(id), attributionOverride });

  return [...changes].map(([id, change]) => ({ id, changes: change }));
};
