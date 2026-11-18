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
import { entityConfig, setAllEntities, withEntities } from '@ngrx/signals/entities';
import { RulesRepository, type Rule, type Transaction } from '@/core/data-access';
import { RulesEngineService } from '@/core/categorisation';
import { CategoriesStore, TransactionsStore } from '@/core/state';
import { computeReorderUpdates, withPersistedCrud } from '@/shared/utils';
import {
  parseSharedRulesFile,
  toSharedRules,
  UNCATEGORISED_RULE_CATEGORY_NAME,
  type SharedRulesFile,
  type SkippedRuleEntry,
} from './rule-share';
import { createHydration, registerStoreReset, withHydrationState } from '@/core/store-reset';

export type ImportRulesResult = { added: number; skipped: SkippedRuleEntry[] };

const ruleConfig = entityConfig({
  entity: type<Rule>(),
  selectId: (rule) => rule.id!,
});

export const RulesStore = signalStore(
  { providedIn: 'root' },
  withEntities(ruleConfig),
  // Fully plain CRUD (TICKET-NG-08) — add/update/remove persist through RulesRepository and patch
  // entity state, no divergent orchestration, so this store adopts all three generic methods.
  withPersistedCrud(RulesRepository, ruleConfig),
  withState({ lastRunCount: null as number | null, hydrated: false }),
  withHydrationState(),
  withComputed(({ entities }) => ({
    rules: entities,
    rulesByPriority: computed(() => [...entities()].sort((a, b) => a.priority - b.priority)),
  })),
  withMethods((store) => {
    const rulesRepository = inject(RulesRepository);
    /**
     * `hydrate` is idempotent and triggered on first injection (`withHooks` below,
     * TICKET-PERF-07); `retry` re-reads after a failed load and `reset` empties the store when the
     * signed-in user changes (TICKET-SRV-06, TICKET-AUTH-02).
     */
    const { hydrate, retry, reset } = createHydration(store, (patch) =>
      rulesRepository.getAll().then((rules) => {
        patch(setAllEntities(rules, ruleConfig), { hydrated: true });
      }),
    );

    return {
      reset,
      hydrate,
      retry,

      // Aliased to the store's own public method names (same pattern as `withArchivable`'s
      // `activeEntities`/`archivedEntities` -> `activeAccounts`/`archivedAccounts`).
      addRule: (rule: Rule): Promise<Rule> => store._add(rule),
      updateRule: (id: number, changes: Partial<Rule>): Promise<void> => store._update(id, changes),
      removeRule: (id: number): Promise<void> => store._remove(id),
    };
  }),
  withMethods((store) => {
    const rulesEngineService = inject(RulesEngineService);
    const transactionsStore = inject(TransactionsStore);

    return {
      toggleEnabled: (rule: Rule): Promise<void> =>
        store.updateRule(rule.id!, { enabled: !rule.enabled }),

      /**
       * Moves a rule earlier/later in evaluation order by swapping priority with its neighbour
       * (FR-CAT-2); tied priorities are first renumbered in steps of 10 in displayed order, so
       * evaluation order stays what the list shows (TICKET-NG-17).
       */
      moveRule: async (rule: Rule, direction: 'up' | 'down'): Promise<void> => {
        const ordered = store
          .rulesByPriority()
          .map((candidate) => ({ id: candidate.id, sortOrder: candidate.priority }));
        const updates = computeReorderUpdates(ordered, rule.id!, direction, 10);
        await Promise.all(
          updates.map((update) => store.updateRule(update.id, { priority: update.sortOrder })),
        );
      },

      /**
       * Re-runs every enabled rule across the whole dataset on demand (FR-CAT-3), then the co-owner
       * "Partner contribution" tag over the result, as import does (TICKET-CAT-15). Awaits
       * `TransactionsStore`'s own hydration first (idempotent) so this never runs against a
       * not-yet-hydrated entity map (TICKET-PERF-05).
       */
      runRules: async (): Promise<number> => {
        await transactionsStore.hydrate();
        const updates = await rulesEngineService.runWithCoOwnerTagAndPersist(
          transactionsStore.transactions(),
        );
        transactionsStore.patchMany(
          updates.map((update) => ({ id: update.id, changes: { categoryId: update.categoryId } })),
        );
        patchState(store, { lastRunCount: updates.length });
        return updates.length;
      },
    };
  }),
  withMethods((store) => ({
    /** "Always categorise this merchant as X" — creates a rule from the transaction's counterparty, then backfills matching transactions (FR-CAT-4). */
    createRuleFromCounterparty: async (
      transaction: Transaction,
      categoryId: number,
    ): Promise<void> => {
      const counterpartyName = transaction.counterpartyName?.trim();
      if (!counterpartyName) return;

      // Lower runs first, so the user's latest, most specific instruction beats every older rule (TICKET-CAT-13).
      const topPriority = Math.min(0, ...store.rules().map((rule) => rule.priority)) - 10;

      await store.addRule({
        name: `Always categorise "${counterpartyName}"`,
        priority: topPriority,
        enabled: true,
        continueOnMatch: false,
        conditions: [{ field: 'counterpartyName', operator: 'equals', value: counterpartyName }],
        action: { setCategoryId: categoryId },
      });

      await store.runRules();
    },

    /** "Make rule from filter" (TICKET-CAT-07) — same persist-then-backfill path as `createRuleFromCounterparty`. */
    createRuleFromConditions: async (rule: Omit<Rule, 'id'>): Promise<void> => {
      await store.addRule(rule);
      await store.runRules();
    },
  })),
  withMethods((store) => {
    const categoriesStore = inject(CategoriesStore);

    return {
      /** Exports all rules, or just `ruleIds` if given, with categories resolved to portable labels (TICKET-CAT-06). */
      exportRules: (ruleIds?: number[]): SharedRulesFile => {
        const categoriesById = categoriesStore.categoriesById();
        const rules = ruleIds
          ? store.rules().filter((rule) => ruleIds.includes(rule.id!))
          : store.rules();
        return toSharedRules(rules, categoriesById);
      },

      /**
       * Imports a shared-rules file (TICKET-CAT-06). Each entry's category label is matched
       * case-insensitively against the importing user's categories; an unmatched label falls back
       * to a seeded "Uncategorised" system category rather than auto-creating one from the file
       * (an untrusted file shouldn't be able to populate the category list with arbitrary names).
       * Imported rules are appended after the current highest priority so they never jump ahead of
       * existing ones, and a name collision with an existing rule adds a second rule rather than
       * overwriting it.
       */
      importRules: async (data: SharedRulesFile): Promise<ImportRulesResult> => {
        const { entries, skipped } = parseSharedRulesFile(data);
        await categoriesStore.hydrate();

        let nextPriority = Math.max(0, ...store.rules().map((rule) => rule.priority));
        let uncategorisedId: number | null = null;

        const resolveCategoryId = async (label: string): Promise<number> => {
          const match = categoriesStore
            .categories()
            .find((category) => category.name.toLowerCase() === label.toLowerCase());
          if (match) return match.id!;

          if (uncategorisedId == null) {
            const seeded = categoriesStore
              .categories()
              .find(
                (category) =>
                  category.isSystem && category.name === UNCATEGORISED_RULE_CATEGORY_NAME,
              );
            uncategorisedId = seeded
              ? seeded.id!
              : (
                  await categoriesStore.addCategory({
                    name: UNCATEGORISED_RULE_CATEGORY_NAME,
                    kind: 'neutral',
                    color: '#9CA3AF',
                    icon: 'tag',
                    archived: false,
                    isSystem: true,
                  })
                ).id!;
          }
          return uncategorisedId;
        };

        let added = 0;
        for (const entry of entries) {
          const categoryId = await resolveCategoryId(entry.action.setCategoryName);
          nextPriority += 10;
          await store.addRule({
            name: entry.name,
            priority: nextPriority,
            enabled: entry.enabled,
            continueOnMatch: entry.continueOnMatch,
            conditionMatch: entry.conditionMatch,
            conditions: entry.conditions,
            action: { setCategoryId: categoryId },
          });
          added += 1;
        }

        return { added, skipped };
      },
    };
  }),
  withHooks({
    onInit(store) {
      // Registers this store for the sign-out wipe (TICKET-AUTH-02), before hydration starts.
      registerStoreReset('RulesStore', store.reset, store.hydrate);

      // Fire-and-forget: kicks off hydration the moment anything first injects this store,
      // instead of at app bootstrap (TICKET-PERF-07). Idempotent, so flows that read
      // `rules()` synchronously can still `await store.hydrate()` as a guard.
      // `.catch` because nothing awaits this: the failure is already on the store's `error` for the
      // page to render, and un-caught it would be an unhandled rejection too (TICKET-SRV-06).
      void store.hydrate().catch(() => undefined);
    },
  }),
);
