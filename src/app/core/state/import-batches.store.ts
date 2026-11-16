import { computed, inject } from '@angular/core';
import {
  patchState,
  signalStore,
  type,
  withComputed,
  withHooks,
  withMethods,
  withState,
} from '@ngrx/signals';
import {
  addEntity,
  entityConfig,
  removeEntity,
  setAllEntities,
  withEntities,
} from '@ngrx/signals/entities';
import { ImportBatchesRepository, type ImportBatch, type Transaction } from '@/core/data-access';
import { TransactionsStore } from './transactions.store';
import { TransfersStore } from './transfers.store';
import {
  ImportService,
  type CommitImportInput,
  type CommitImportResult,
  type ImportDuplicatePreview,
  type ParsedRowResult,
  type UndoImportImpact,
} from '@/core/import';
import { CoOwnerContributionService, RulesEngineService } from '@/core/categorisation';
import { createHydration, registerStoreReset, withHydrationState } from '@/core/store-reset';
import { cleanupPatches } from '@/core/transfers';

/** Applies `{ id, categoryId }` updates onto their matching transactions, leaving the rest untouched. */
const applyCategoryUpdates = (
  transactions: Transaction[],
  updates: { id: number; categoryId: number }[],
): Transaction[] => {
  const categoryIdById = new Map(updates.map((update) => [update.id, update.categoryId]));
  return transactions.map((transaction) =>
    categoryIdById.has(transaction.id!)
      ? { ...transaction, categoryId: categoryIdById.get(transaction.id!) }
      : transaction,
  );
};

/** A step `commitImport` runs after the server has saved the rows (TICKET-IMP-21). */
export type ImportFollowUp = 'rules' | 'co-owner tagging' | 'auto-link';

const importBatchConfig = entityConfig({
  entity: type<ImportBatch>(),
  selectId: (batch) => batch.id!,
});

export const ImportBatchesStore = signalStore(
  { providedIn: 'root' },
  withEntities(importBatchConfig),
  /**
   * Whether the repository read has landed (TICKET-ACC-13), the same flag `TransactionsStore` keeps.
   * An empty batch list and a not-yet-loaded one look identical, and the first thing built on this
   * store says "Never imported" about the difference — TICKET-TRF-06 shipped exactly that bug on
   * the transfers panel, so the flag goes in with the first consumer rather than after it.
   */
  withState({ hydrated: false }),
  withHydrationState(),
  withComputed(({ entities }) => ({
    batches: entities,
    /**
     * When each account last received imported rows (TICKET-ACC-13) — the newest `importedAt`
     * among that account's batches, absent from the map when it has none.
     *
     * Derived here rather than stored on the account: the batches already are the record, and a
     * mirrored `lastImportedAt` column would need maintaining on undo too, where the correct value
     * is "whatever the batch before it was" rather than anything the undo knows. Undo removes the
     * entity, so this recomputes to exactly that for free.
     *
     * ISO timestamps, so `localeCompare` orders them and no `Date` is constructed per batch.
     */
    lastImportedAtByAccountId: computed(() => {
      const lastByAccountId = new Map<number, string>();
      for (const batch of entities()) {
        const current = lastByAccountId.get(batch.accountId);
        if (current === undefined || batch.importedAt.localeCompare(current) > 0) {
          lastByAccountId.set(batch.accountId, batch.importedAt);
        }
      }
      return lastByAccountId;
    }),
  })),
  withMethods((store) => {
    const importBatchesRepository = inject(ImportBatchesRepository);
    const transactionsStore = inject(TransactionsStore);
    const transfersStore = inject(TransfersStore);
    const importService = inject(ImportService);
    const rulesEngineService = inject(RulesEngineService);
    const coOwnerContributionService = inject(CoOwnerContributionService);
    /**
     * `hydrate` is idempotent and triggered on first injection (`withHooks` below,
     * TICKET-PERF-07); `retry` re-reads after a failed load and `reset` empties the store when the
     * signed-in user changes (TICKET-SRV-06, TICKET-AUTH-02).
     */
    const { hydrate, retry, reset } = createHydration(store, () =>
      importBatchesRepository.getAll().then((batches) => {
        patchState(store, setAllEntities(batches, importBatchConfig), { hydrated: true });
      }),
    );

    return {
      reset,
      hydrate,
      retry,

      /**
       * Which of a file's rows the app already has (TICKET-IMP-14) — a read-only look at the same
       * partition `commitImport` will make. It changes no state, and lives here anyway so the import
       * wizard keeps one door onto the import machinery rather than reaching past its store for the
       * half that happens to be a query.
       */
      previewImport: (
        accountId: number,
        validRows: Extract<ParsedRowResult, { valid: true }>[],
      ): Promise<ImportDuplicatePreview> => importService.previewImport(accountId, validRows),

      /**
       * Commits the import, then runs the rules engine, the co-owner contribution registry
       * (TICKET-CAT-02) and auto-link over it (FR-CAT-3, FR-TRF-2). The registry-driven "Partner
       * contribution" tag runs after rules and wins over a conflicting user Rule for the same
       * joint-account inflow — the co-owner IBAN registry is the more specific, curated signal.
       * Awaits `TransactionsStore`/`TransfersStore`'s own hydration first (idempotent) so the
       * mirroring below (and `runAutoLink`) never races the bootstrap-kicked-off (non-blocking)
       * hydration of either store (TICKET-PERF-05).
       *
       * The server commit is the point of no return (TICKET-IMP-21): its batch and rows go into the
       * stores straight away, and a follow-up that rejects is recorded in `failedFollowUps` instead
       * of rejecting this call — the rows are saved, so reporting the import as failed would be a lie
       * and a retry would re-import nothing but duplicates. A failed step patches nothing; the steps
       * after it still run.
       */
      commitImport: async (
        input: CommitImportInput,
      ): Promise<CommitImportResult & { failedFollowUps: ImportFollowUp[] }> => {
        await Promise.all([transactionsStore.hydrate(), transfersStore.hydrate()]);
        const result = await importService.commitImport(input);

        patchState(store, addEntity(result.batch, importBatchConfig));
        transactionsStore.addMany(result.addedTransactions);
        // Reflects rawLine/rawRow backfilled onto legacy duplicates so the already-loaded list
        // updates without a reload (TICKET-TXN-06).
        if (result.backfilledTransactions.length > 0) {
          transactionsStore.patchMany(result.backfilledTransactions);
        }

        const failedFollowUps: ImportFollowUp[] = [];
        const attempt = async <T>(step: ImportFollowUp, run: () => Promise<T>, fallback: T) => {
          try {
            return await run();
          } catch {
            failedFollowUps.push(step);
            return fallback;
          }
        };

        const ruleUpdates = await attempt(
          'rules',
          () => rulesEngineService.runAndPersist(result.addedTransactions),
          [],
        );
        const ruleCategorised = applyCategoryUpdates(result.addedTransactions, ruleUpdates);
        const contributionUpdates = await attempt(
          'co-owner tagging',
          () => coOwnerContributionService.runAndPersist(ruleCategorised),
          [],
        );
        const categorised = applyCategoryUpdates(ruleCategorised, contributionUpdates);

        // Later entries win in the map, so the contribution tag overrides a conflicting rule.
        const categoryIdById = new Map(
          [...ruleUpdates, ...contributionUpdates].map(({ id, categoryId }) => [id, categoryId]),
        );
        if (categoryIdById.size > 0) {
          transactionsStore.patchMany(
            [...categoryIdById].map(([id, categoryId]) => ({ id, changes: { categoryId } })),
          );
        }

        // Re-scans the entire dataset, not just this batch, so a later import can retroactively
        // pair with an earlier one-sided movement (FR-TRF-2).
        await attempt('auto-link', () => transfersStore.runAutoLink(), 0);

        return { ...result, addedTransactions: categorised, failedFollowUps };
      },

      /** What undoing this batch would cost (TICKET-IMP-13) — read-only, same door as `undoImport`. */
      previewUndo: (importBatchId: number): Promise<UndoImportImpact> =>
        importService.previewUndo(importBatchId),

      undoImport: async (batch: ImportBatch): Promise<void> => {
        await transactionsStore.hydrate();
        const transactionIds = transactionsStore
          .transactions()
          .filter((transaction) => transaction.importBatchId === batch.id)
          .map((transaction) => transaction.id!);

        const cleanup = await importService.undoImport(batch.id!);

        patchState(store, removeEntity(batch.id!));
        transactionsStore.removeMany(transactionIds);
        transactionsStore.patchMany(cleanupPatches(cleanup));
        transfersStore.removeLocal(cleanup.unlinkedTransferIds);
      },
    };
  }),
  withHooks({
    onInit(store) {
      // Registers this store for the sign-out wipe (TICKET-AUTH-02), before hydration starts.
      registerStoreReset('ImportBatchesStore', store.reset, store.hydrate);

      // Fire-and-forget on first `/import` injection instead of app bootstrap (TICKET-PERF-07).
      // `.catch` because nothing awaits this: the failure is already on the store's `error` for the
      // page to render, and un-caught it would be an unhandled rejection too (TICKET-SRV-06).
      void store.hydrate().catch(() => undefined);
    },
  }),
);
