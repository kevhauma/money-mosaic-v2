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
  updateEntity,
  withEntities,
} from '@ngrx/signals/entities';
import { LoansRepository, type Loan, type Transaction } from '@/core/data-access';
import { computeLoanProgress, type LoanProgress } from '@/core/loans';
import { TransactionsStore } from './transactions.store';
import { sortedBySortOrder, withArchivable } from '@/shared/utils';
import { createHydration, registerStoreReset, withHydrationState } from '@/core/store-reset';

const loanConfig = entityConfig({
  entity: type<Loan>(),
  selectId: (loan) => loan.id!,
});

/**
 * Every tracked loan (TICKET-LOAN-02, FR-LOAN-2) — a mortgage, a car loan, a personal loan, or
 * anything else amortized on a fixed principal/rate/term. `CategoriesStore`'s shape: entities +
 * `withArchivable`, sorted by manual `sortOrder` for display, same as `Account`/`Category`.
 * `progressById` (TICKET-LOAN-06) adds each loan's real payoff position, derived from
 * `TransactionsStore` alongside it.
 */
export const LoansStore = signalStore(
  { providedIn: 'root' },
  withEntities(loanConfig),
  withArchivable<Loan>(),
  withComputed(({ entities, activeEntities, archivedEntities }) => ({
    loans: sortedBySortOrder(entities),
    activeLoans: sortedBySortOrder(activeEntities),
    archivedLoans: archivedEntities,
  })),
  withComputed((store) => {
    const transactionsStore = inject(TransactionsStore);

    /**
     * Each loan's real repayments — the one filter every loan view reads (TICKET-LOAN-16): its own
     * category, outgoing, not nullified, and on or after its start date. A payout or reversal in the
     * category is incoming, and a pre-start row is the payment of an archived loan that reused the
     * category (the form only blocks duplicates among active loans) and would accrue negative
     * interest. Scoping is this store's job; `computeLoanProgress` stays pure (TICKET-LOAN-05).
     */
    const paymentsById = computed(() => {
      const transactions = transactionsStore.transactions();
      return new Map<number, Transaction[]>(
        store
          .loans()
          .filter((loan) => loan.id != null)
          .map((loan) => [
            loan.id!,
            transactions.filter(
              (transaction) =>
                transaction.categoryId === loan.categoryId &&
                transaction.amount < 0 &&
                !transaction.nullified &&
                transaction.bookingDate >= loan.startDate,
            ),
          ]),
      );
    });

    return {
      paymentsById,
      /**
       * Every loan's real payoff position (TICKET-LOAN-06, FR-LOAN-6) — a plain `computed()`, so it
       * recomputes automatically whenever either `loans()` or `TransactionsStore.transactions()`
       * changes, with no manual subscription/effect wiring.
       */
      progressById: computed(() => {
        const payments = paymentsById();
        return new Map<number, LoanProgress>(
          store
            .loans()
            .filter((loan) => loan.id != null)
            .map((loan) => [loan.id!, computeLoanProgress(loan, payments.get(loan.id!) ?? [])]),
        );
      }),
    };
  }),
  withState({ hydrated: false }),
  withHydrationState(),
  withMethods((store) => {
    const loansRepository = inject(LoansRepository);
    /**
     * `hydrate` is idempotent and triggered on first injection (`withHooks` below,
     * TICKET-PERF-07); `retry` re-reads after a failed load and `reset` empties the store when the
     * signed-in user changes (TICKET-SRV-06, TICKET-AUTH-02).
     */
    const { hydrate, retry, reset } = createHydration(store, (patch) =>
      loansRepository.getAll().then((loans) => {
        patch(setAllEntities(loans, loanConfig), { hydrated: true });
      }),
    );

    return {
      reset,
      hydrate,
      retry,

      /**
       * Appends the loan to the end of the display order, same convention as `GoalsStore.addGoal`.
       * Takes `sortOrder` out of the caller's hands entirely (unlike `addGoal`, which accepts a full
       * `SavingsGoal` because `sortOrder` is optional there) — `Loan.sortOrder` is a required field,
       * and this method always overwrites whatever value it's given, so callers (the create form)
       * never need to invent a placeholder just to satisfy the type.
       */
      addLoan: async (loan: Omit<Loan, 'sortOrder'>): Promise<Loan> => {
        const highest = store
          .loans()
          .reduce((max, existing) => Math.max(max, existing.sortOrder), -1);
        const positioned: Loan = { ...loan, sortOrder: highest + 1 };
        const id = await loansRepository.add(positioned);
        const added: Loan = { ...positioned, id };
        patchState(store, addEntity(added, loanConfig));
        return added;
      },

      updateLoan: async (id: number, changes: Partial<Loan>): Promise<void> => {
        await loansRepository.update(id, changes);
        patchState(store, updateEntity({ id, changes }, loanConfig));
      },

      removeLoan: async (id: number): Promise<void> => {
        await loansRepository.remove(id);
        patchState(store, removeEntity(id));
      },
    };
  }),
  withMethods((store) => ({
    archiveLoan: (id: number): Promise<void> => store.updateLoan(id, { archived: true }),
    unarchiveLoan: (id: number): Promise<void> => store.updateLoan(id, { archived: false }),
  })),
  withHooks({
    onInit(store) {
      // Registers this store for the sign-out wipe (TICKET-AUTH-02), before hydration starts.
      registerStoreReset('LoansStore', store.reset, store.hydrate);

      // Fire-and-forget: kicks off hydration the moment anything first injects this store — the
      // `/loans` page container, in practice (TICKET-PERF-07). Idempotent, so flows that read
      // `loans()` synchronously can still `await store.hydrate()` as a guard.
      // `.catch` because nothing awaits this: the failure is already on the store's `error` for the
      // page to render, and un-caught it would be an unhandled rejection too (TICKET-SRV-06).
      void store.hydrate().catch(() => undefined);
    },
  }),
);
