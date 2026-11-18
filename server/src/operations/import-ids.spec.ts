import { eq, getTableColumns, getTableName } from 'drizzle-orm';
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';
import type { RuleAction, RuleCondition, Transaction } from 'shared/entities.js';
import { describe, expect, it } from 'vitest';

import { createTestUser, freshDatabase } from '../db.testing.js';
import { accounts } from '../schema/accounts.js';
import { appSettings } from '../schema/app-settings.js';
import { categories } from '../schema/categories.js';
import { categoryComparisonSettings } from '../schema/category-comparison-settings.js';
import { forecastSettings } from '../schema/forecast-settings.js';
import { transactions } from '../schema/transactions.js';
import { transfers } from '../schema/transfers.js';
import { planImportIds, remapReferences, type IdPlan } from './import-ids.js';
import { PER_USER_TABLES, type PerUserTable } from './user-rows.js';

/** Category 1 → 101, account 2 → 102, transfer 3 → 103; anything else keeps its id. */
const plan: IdPlan = new Map<SQLiteTable, ReadonlyMap<number, number>>([
  [categories, new Map([[1, 101]])],
  [accounts, new Map([[2, 102]])],
  [transfers, new Map([[3, 103]])],
]);

const remap = (table: unknown, values: Record<string, unknown>) =>
  remapReferences(plan, table as PerUserTable, values);

describe('planImportIds', () => {
  const category = (userId: number, id: number) => ({
    id,
    userId,
    name: `Category ${id}`,
    kind: 'expense' as const,
    color: '#000000',
    icon: 'tag',
    archived: false,
    isSystem: false,
  });

  it('fresh ids skip ids a deleted row once held', () => {
    const { db } = freshDatabase();
    const bob = createTestUser(db, 'bob@example.com');
    const alice = createTestUser(db, 'alice@example.com');
    db.insert(categories)
      .values([category(bob, 1), category(bob, 50)])
      .run();
    // The table's highest row is gone, but a soft reference somewhere may still name id 50.
    db.delete(categories).where(eq(categories.id, 50)).run();

    const plan = planImportIds(db, new Map([[categories, [1, 3]]]), alice);

    expect(plan.get(categories)).toEqual(new Map([[1, 51]]));
  });
});

describe('remapReferences', () => {
  it('rewrites the ids in settings columns, leaving unplanned ids and other fields alone', () => {
    expect(
      remap(appSettings, {
        mainIncomeCategoryId: 1,
        excludedIncomeCategoryIds: [1, 7],
        smoothedBonusCategoryIds: [1],
        heatmapExcludedCategoryIds: [],
        currency: 'EUR',
      }),
    ).toEqual({
      mainIncomeCategoryId: 101,
      excludedIncomeCategoryIds: [101, 7],
      smoothedBonusCategoryIds: [101],
      heatmapExcludedCategoryIds: [],
      currency: 'EUR',
    });
    expect(remap(categoryComparisonSettings, { excludedCategoryIds: [1] })).toEqual({
      excludedCategoryIds: [101],
    });
    expect(remap(forecastSettings, { scopeAccountIds: [2, 9] })).toEqual({
      scopeAccountIds: [102, 9],
    });
  });

  it('rewrites foreign keys and the transfer id inside attributionOverride', () => {
    expect(
      remap(transactions, {
        accountId: 2,
        categoryId: 1,
        transferId: 3,
        attributionOverride: { mode: 'shared', reimbursementTransferId: 3, jointAccountId: 2 },
      }),
    ).toEqual({
      accountId: 102,
      categoryId: 101,
      transferId: 103,
      attributionOverride: { mode: 'shared', reimbursementTransferId: 103, jointAccountId: 102 },
    });
    // A joint account the plan does not renumber keeps its id; an absent key stays absent
    // (`toStrictEqual`, since `toEqual` would let an `undefined`-valued key through).
    expect(
      remap(transactions, { attributionOverride: { mode: 'shared', jointAccountId: 9 } }),
    ).toStrictEqual({ attributionOverride: { mode: 'shared', jointAccountId: 9 } });
  });

  it('adds no key the row did not carry', () => {
    expect(remap(appSettings, { currency: 'EUR' })).toEqual({ currency: 'EUR' });
    expect(remap(transactions, { accountId: 5, attributionOverride: null })).toEqual({
      accountId: 5,
      attributionOverride: null,
    });
  });
});

/**
 * The guard on `EMBEDDED` (TICKET-SRV-22): every id-bearing field of every per-user table, filled
 * with an id every table renumbers, must come back renumbered. A new `*Id`/`*Ids` column is read off
 * the schema here, so it fails this until a foreign key, soft reference or rewrite covers it.
 */
describe('remapReferences covers every id-bearing field', () => {
  const OLD_ID = 7;
  const NEW_ID = 1007;

  /** Columns named like a reference that are not one. */
  const NOT_REFERENCES = new Set([
    'dashboardLayoutSettings.hiddenRowIds', // dashboard row names, not entity ids
    'transactions.reimbursementTransferId', // re-derived from `attributionOverride` on every write
  ]);

  // `satisfies Required<…>`: a key added to the shared type fails typecheck until it is named here.
  const override = {
    mode: 'shared',
    jointAccountId: OLD_ID,
    reimbursementTransferId: OLD_ID,
  } satisfies Required<NonNullable<Transaction['attributionOverride']>>;
  const action = { setCategoryId: OLD_ID } satisfies Required<RuleAction>;
  const accountCondition = {
    field: 'accountId',
    operator: 'equals',
    value: OLD_ID,
  } satisfies Required<RuleCondition>;

  /** The ids inside JSON columns, which no column name gives away. */
  const JSON_FIELDS: Record<string, Record<string, unknown>> = {
    transactions: { attributionOverride: override },
    rules: { action, conditions: [accountCondition] },
  };

  const fixtureOf = (table: PerUserTable): Record<string, unknown> => ({
    ...Object.fromEntries(
      Object.keys(getTableColumns(table))
        // `userId` is the owner, which the session sets rather than the document.
        .filter((key) => /Ids?$/.test(key) && key !== 'userId')
        .filter((key) => !NOT_REFERENCES.has(`${getTableName(table)}.${key}`))
        .map((key) => [key, key.endsWith('Ids') ? [OLD_ID] : OLD_ID]),
    ),
    ...JSON_FIELDS[getTableName(table)],
  });

  /** Paths that held the old id in `before` and do not hold the new one in `after`. */
  const stale = (path: string, before: unknown, after: unknown): string[] => {
    if (before === OLD_ID) return after === NEW_ID ? [] : [path];
    if (typeof before !== 'object' || before === null) return [];
    return Object.entries(before).flatMap(([key, value]) =>
      stale(`${path}.${key}`, value, (after as Record<string, unknown> | undefined)?.[key]),
    );
  };

  const missedUnder = (idPlan: IdPlan): string[] =>
    PER_USER_TABLES.flatMap((table) => {
      const row = fixtureOf(table);
      return stale(getTableName(table), row, remapReferences(idPlan, table, row));
    });

  it('renumbers every one of them', () => {
    const everyTable: IdPlan = new Map(
      PER_USER_TABLES.map((table) => [table, new Map([[OLD_ID, NEW_ID]])]),
    );
    expect(missedUnder(everyTable)).toEqual([]);
  });

  it('walks the fields it guards', () => {
    // With nothing renumbered, every walked field comes back stale, which lists them.
    expect(missedUnder(new Map())).toEqual(
      expect.arrayContaining([
        'appSettings.excludedIncomeCategoryIds.0',
        'appSettings.mainIncomeCategoryId',
        'importBatches.mappingProfileId',
        'rules.action.setCategoryId',
        'rules.conditions.0.value',
        'transactions.attributionOverride.jointAccountId',
        'transactions.attributionOverride.reimbursementTransferId',
        'transfers.fromTransactionId',
      ]),
    );
  });
});
