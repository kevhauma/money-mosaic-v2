import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import {
  AccountsRepository,
  CategoriesRepository,
  PARTNER_CONTRIBUTION_CATEGORY_NAME,
  RulesRepository,
  TransactionsRepository,
  type Category,
  type Rule,
  type Transaction,
} from '@/core/data-access';
import { RulesEngineService, resolveCategoryForTransaction } from '@/core/categorisation';
import { CategoriesStore, TransactionsStore } from '@/core/state';
import { RulesStore } from './rules.store';
import type { SharedRulesFile } from './rule-share';
import { provideFakeApi } from '@/core/data-access/fake-api.testing';

const rule = (overrides: Partial<Rule> = {}): Rule => ({
  id: 1,
  name: 'Test rule',
  priority: 10,
  enabled: true,
  continueOnMatch: false,
  conditions: [{ field: 'description', operator: 'contains', value: 'carrefour' }],
  action: { setCategoryId: 1 },
  ...overrides,
});

const category = (overrides: Partial<Category> = {}): Category => ({
  id: 1,
  name: 'Groceries',
  kind: 'expense',
  color: '#4ADE80',
  icon: 'shopping-cart',
  archived: false,
  isSystem: false,
  ...overrides,
});

const sharedRulesFile = (rules: SharedRulesFile['rules']): SharedRulesFile => ({
  schemaVersion: 1,
  exportedAt: '2026-07-16T00:00:00.000Z',
  rules,
});

const sharedRuleEntry = (
  overrides: Partial<SharedRulesFile['rules'][number]> = {},
): SharedRulesFile['rules'][number] => ({
  name: 'Shared rule',
  priority: 10,
  enabled: true,
  continueOnMatch: false,
  conditionMatch: 'all',
  conditions: [{ field: 'description', operator: 'contains', value: 'carrefour' }],
  action: { setCategoryName: 'Groceries' },
  ...overrides,
});

const transaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 1,
  accountId: 1,
  bookingDate: '2026-06-01',
  amount: -12,
  currency: 'EUR',
  rawDescription: 'Coffee',
  fingerprint: `fp-${overrides.id ?? 1}`,
  createdAt: '2026-06-01T00:00:00.000Z',
  ...overrides,
});

describe('RulesStore: moveRule swaps priority with its neighbour (TICKET-TEST-01, TICKET-NG-17)', () => {
  const rulesRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    update: vi.fn().mockResolvedValue(1),
  };
  const rulesEngineService = { runWithCoOwnerTagAndPersist: vi.fn().mockResolvedValue([]) };
  const transactionsRepository = { getAll: vi.fn().mockResolvedValue([]) };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        ...provideFakeApi(),
        { provide: RulesRepository, useValue: rulesRepository },
        { provide: RulesEngineService, useValue: rulesEngineService },
        { provide: TransactionsRepository, useValue: transactionsRepository },
      ],
    });
  });

  it('swaps priorities in both the repository and the store when moving up', async () => {
    rulesRepository.getAll.mockResolvedValue([
      rule({ id: 1, priority: 10 }),
      rule({ id: 2, priority: 20 }),
    ]);
    const store = TestBed.inject(RulesStore);
    await store.hydrate();

    await store.moveRule(store.rulesByPriority()[1], 'up');

    expect(rulesRepository.update).toHaveBeenCalledWith(2, { priority: 10 });
    expect(rulesRepository.update).toHaveBeenCalledWith(1, { priority: 20 });
    expect(store.rulesByPriority().map((r) => r.id)).toEqual([2, 1]);
  });

  it('swaps priorities in both the repository and the store when moving down', async () => {
    rulesRepository.getAll.mockResolvedValue([
      rule({ id: 1, priority: 10 }),
      rule({ id: 2, priority: 20 }),
    ]);
    const store = TestBed.inject(RulesStore);
    await store.hydrate();

    await store.moveRule(store.rulesByPriority()[0], 'down');

    expect(rulesRepository.update).toHaveBeenCalledWith(1, { priority: 20 });
    expect(rulesRepository.update).toHaveBeenCalledWith(2, { priority: 10 });
    expect(store.rulesByPriority().map((r) => r.id)).toEqual([2, 1]);
  });

  it('is a no-op moving the first row up', async () => {
    rulesRepository.getAll.mockResolvedValue([
      rule({ id: 1, priority: 10 }),
      rule({ id: 2, priority: 20 }),
    ]);
    const store = TestBed.inject(RulesStore);
    await store.hydrate();

    await store.moveRule(store.rulesByPriority()[0], 'up');

    expect(rulesRepository.update).not.toHaveBeenCalled();
    expect(store.rulesByPriority().map((r) => r.id)).toEqual([1, 2]);
  });

  it('is a no-op moving the last row down', async () => {
    rulesRepository.getAll.mockResolvedValue([
      rule({ id: 1, priority: 10 }),
      rule({ id: 2, priority: 20 }),
    ]);
    const store = TestBed.inject(RulesStore);
    await store.hydrate();

    await store.moveRule(store.rulesByPriority()[1], 'down');

    expect(rulesRepository.update).not.toHaveBeenCalled();
    expect(store.rulesByPriority().map((r) => r.id)).toEqual([1, 2]);
  });

  it('renumbers two rules tied at priority 10 in steps of 10, so moving the second up puts it first (TICKET-NG-17)', async () => {
    rulesRepository.getAll.mockResolvedValue([
      rule({ id: 1, priority: 10, action: { setCategoryId: 1 } }),
      rule({ id: 2, priority: 10, action: { setCategoryId: 2 } }),
    ]);
    const store = TestBed.inject(RulesStore);
    await store.hydrate();

    await store.moveRule(store.rulesByPriority()[1], 'up');

    expect(rulesRepository.update).toHaveBeenCalledWith(2, { priority: 0 });
    // Rule 1 already sits at 10 after the renumber, so only rule 2 is written.
    expect(rulesRepository.update).toHaveBeenCalledTimes(1);
    expect(store.rulesByPriority().map((r) => [r.id, r.priority])).toEqual([
      [2, 0],
      [1, 10],
    ]);
    // Both rules match the same transaction; first match wins, so evaluation follows the new order.
    expect(
      resolveCategoryForTransaction(
        transaction({ rawDescription: 'carrefour market' }),
        store.rules(),
      ),
    ).toBe(2);
  });
});

describe('RulesStore: createRuleFromCounterparty creates then backfills matching transactions (TICKET-TEST-01)', () => {
  const rulesRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    add: vi.fn().mockResolvedValue(99),
  };
  const rulesEngineService = { runWithCoOwnerTagAndPersist: vi.fn().mockResolvedValue([]) };
  const transactionsRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    update: vi.fn().mockResolvedValue(1),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        ...provideFakeApi(),
        { provide: RulesRepository, useValue: rulesRepository },
        { provide: RulesEngineService, useValue: rulesEngineService },
        { provide: TransactionsRepository, useValue: transactionsRepository },
      ],
    });
  });

  it('skips a blank counterparty', async () => {
    const store = TestBed.inject(RulesStore);
    await store.createRuleFromCounterparty(transaction({ counterpartyName: '   ' }), 7);

    expect(rulesRepository.add).not.toHaveBeenCalled();
    expect(rulesEngineService.runWithCoOwnerTagAndPersist).not.toHaveBeenCalled();
  });

  it('creates an equals rule on the trimmed counterparty ahead of every existing rule, then backfills matches while leaving manually-categorised rows alone', async () => {
    rulesRepository.getAll.mockResolvedValue([rule({ id: 1, priority: 30 })]);
    transactionsRepository.getAll.mockResolvedValue([
      transaction({ id: 10, categoryManual: false }),
      transaction({ id: 11, categoryManual: true }),
    ]);
    const store = TestBed.inject(RulesStore);
    await store.hydrate();
    // RulesStore's own construction above already injects TransactionsStore (DI cascade), whose
    // on-injection hydrate (TICKET-PERF-07) picks up the mocked rows immediately — runRules()
    // still awaits transactionsStore.hydrate() itself as a guard regardless (TICKET-PERF-05),
    // exercised below via createRuleFromCounterparty.
    const transactionsStore = TestBed.inject(TransactionsStore);
    // The engine fake represents "already applied the matching rule, skipping the manual row" —
    // RulesEngineService's own categoryManual-skip logic is covered by rules-engine.service tests,
    // not re-verified here.
    rulesEngineService.runWithCoOwnerTagAndPersist.mockResolvedValue([{ id: 10, categoryId: 7 }]);

    await store.createRuleFromCounterparty(transaction({ counterpartyName: '  Carrefour  ' }), 7);

    expect(rulesRepository.add).toHaveBeenCalledWith({
      name: 'Always categorise "Carrefour"',
      priority: -10,
      enabled: true,
      continueOnMatch: false,
      conditions: [{ field: 'counterpartyName', operator: 'equals', value: 'Carrefour' }],
      action: { setCategoryId: 7 },
    });
    expect(store.rules().some((r) => r.id === 99)).toBe(true);

    expect(rulesEngineService.runWithCoOwnerTagAndPersist).toHaveBeenCalled();
    const byId = new Map(transactionsStore.transactions().map((t) => [t.id, t]));
    expect(byId.get(10)).toMatchObject({ categoryId: 7 });
    expect(byId.get(11)).toMatchObject({ categoryManual: true });
    expect(byId.get(11)?.categoryId).toBeUndefined();
  });
});

describe('RulesStore: createRuleFromCounterparty takes top precedence (TICKET-CAT-13)', () => {
  // A stateful fake repository and the real RulesEngineService, so the backfill re-reads the
  // just-added rule and runs it against the older overlapping one through the shared matcher.
  let storedRules: Rule[];
  const rulesRepository = {
    getAll: vi.fn(async () => storedRules),
    add: vi.fn(async (draft: Omit<Rule, 'id'>) => {
      storedRules = [...storedRules, { ...draft, id: 99 }];
      return 99;
    }),
  };
  const transactionsRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    bulkUpdate: vi.fn().mockResolvedValue(undefined),
  };

  const addedPriority = (): number => rulesRepository.add.mock.calls[0][0].priority;

  beforeEach(() => {
    vi.clearAllMocks();
    storedRules = [];
    transactionsRepository.getAll.mockResolvedValue([]);
    TestBed.configureTestingModule({
      providers: [
        ...provideFakeApi(),
        { provide: RulesRepository, useValue: rulesRepository },
        { provide: TransactionsRepository, useValue: transactionsRepository },
      ],
    });
  });

  it('saves the rule at -10 when no rules exist', async () => {
    const store = TestBed.inject(RulesStore);
    await store.hydrate();

    await store.createRuleFromCounterparty(transaction({ counterpartyName: 'Albert Heijn' }), 1);

    expect(addedPriority()).toBe(-10);
  });

  it('saves the rule 10 below the lowest priority, including a negative one', async () => {
    storedRules = [
      rule({ id: 1, priority: 10 }),
      rule({ id: 2, priority: -5 }),
      rule({ id: 3, priority: 30 }),
    ];
    const store = TestBed.inject(RulesStore);
    await store.hydrate();

    await store.createRuleFromCounterparty(transaction({ counterpartyName: 'Albert Heijn' }), 1);

    expect(addedPriority()).toBe(-15);
    expect(store.rulesByPriority()[0].id).toBe(99);
  });

  it('beats an older overlapping rule in the backfill, and leaves a manual row untouched', async () => {
    const shopping = 2;
    const groceries = 1;
    const manualCategory = 5;
    storedRules = [
      rule({
        id: 1,
        priority: 10,
        conditions: [{ field: 'description', operator: 'contains', value: 'POS' }],
        action: { setCategoryId: shopping },
      }),
    ];
    const albertHeijn = {
      rawDescription: 'POS ALBERT HEIJN 1234',
      counterpartyName: 'Albert Heijn',
    };
    transactionsRepository.getAll.mockResolvedValue([
      transaction({ id: 10, ...albertHeijn, categoryId: shopping, categoryManual: false }),
      transaction({ id: 11, ...albertHeijn, categoryId: manualCategory, categoryManual: true }),
    ]);
    const store = TestBed.inject(RulesStore);
    await store.hydrate();
    const transactionsStore = TestBed.inject(TransactionsStore);
    await transactionsStore.hydrate();

    await store.createRuleFromCounterparty(transaction({ id: 10, ...albertHeijn }), groceries);

    expect(addedPriority()).toBeLessThanOrEqual(0);
    expect(transactionsRepository.bulkUpdate).toHaveBeenCalledExactlyOnceWith([
      { id: 10, changes: { categoryId: groceries } },
    ]);
    const byId = new Map(transactionsStore.transactions().map((t) => [t.id, t]));
    expect(byId.get(10)?.categoryId).toBe(groceries);
    expect(byId.get(11)?.categoryId).toBe(manualCategory);
  });
});

describe('RulesStore: runRules keeps the Partner-contribution tag (TICKET-CAT-15)', () => {
  // The real RulesEngineService and co-owner tagger, over mocked repositories.
  const partnerContribution = 99;
  const gifts = 7;
  const jansen = { counterpartyName: 'Jansen', counterpartyIban: 'BE68539007547034', amount: 500 };
  const rulesRepository = { getAll: vi.fn() };
  const accountsRepository = { getAll: vi.fn() };
  const categoriesRepository = { getAll: vi.fn() };
  const transactionsRepository = { getAll: vi.fn(), bulkUpdate: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    rulesRepository.getAll.mockResolvedValue([
      rule({
        conditions: [{ field: 'counterpartyName', operator: 'contains', value: 'Jansen' }],
        action: { setCategoryId: gifts },
      }),
    ]);
    accountsRepository.getAll.mockResolvedValue([
      {
        id: 1,
        name: 'Joint',
        type: 'joint',
        currency: 'EUR',
        openingBalance: 0,
        openingBalanceDate: '2026-01-01',
        color: '#fff',
        icon: 'users',
        archived: false,
        coOwners: [{ name: 'Jansen', ibans: [jansen.counterpartyIban] }],
      },
    ]);
    categoriesRepository.getAll.mockResolvedValue([
      category({
        id: partnerContribution,
        name: PARTNER_CONTRIBUTION_CATEGORY_NAME,
        isSystem: true,
      }),
    ]);
    transactionsRepository.getAll.mockResolvedValue([
      transaction({ id: 1, ...jansen, categoryId: partnerContribution }),
      transaction({ id: 2, ...jansen }),
    ]);
    transactionsRepository.bulkUpdate.mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        ...provideFakeApi(),
        { provide: RulesRepository, useValue: rulesRepository },
        { provide: AccountsRepository, useValue: accountsRepository },
        { provide: CategoriesRepository, useValue: categoriesRepository },
        { provide: TransactionsRepository, useValue: transactionsRepository },
      ],
    });
  });

  it('keeps both co-owner deposits on Partner contribution, and counts only the one that changed', async () => {
    const store = TestBed.inject(RulesStore);
    const transactionsStore = TestBed.inject(TransactionsStore);

    const count = await store.runRules();

    expect(count).toBe(1);
    expect(store.lastRunCount()).toBe(1);
    expect(transactionsRepository.bulkUpdate).toHaveBeenCalledExactlyOnceWith([
      { id: 2, changes: { categoryId: partnerContribution } },
    ]);
    expect(transactionsStore.transactions().map((t) => t.categoryId)).toEqual([
      partnerContribution,
      partnerContribution,
    ]);
  });
});

describe('RulesStore: createRuleFromConditions persists then backfills (TICKET-CAT-07)', () => {
  const rulesRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    add: vi.fn().mockResolvedValue(101),
  };
  const rulesEngineService = { runWithCoOwnerTagAndPersist: vi.fn().mockResolvedValue([]) };
  const transactionsRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    update: vi.fn().mockResolvedValue(1),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        ...provideFakeApi(),
        { provide: RulesRepository, useValue: rulesRepository },
        { provide: RulesEngineService, useValue: rulesEngineService },
        { provide: TransactionsRepository, useValue: transactionsRepository },
      ],
    });
  });

  it('persists the given draft rule and backfills matching transactions, same as createRuleFromCounterparty', async () => {
    transactionsRepository.getAll.mockResolvedValue([
      transaction({ id: 20, categoryManual: false }),
      transaction({ id: 21, categoryManual: true }),
    ]);
    const store = TestBed.inject(RulesStore);
    await store.hydrate();
    const transactionsStore = TestBed.inject(TransactionsStore);
    rulesEngineService.runWithCoOwnerTagAndPersist.mockResolvedValue([{ id: 20, categoryId: 9 }]);

    await store.createRuleFromConditions({
      name: 'Rule from filter (2026-07-23)',
      priority: 20,
      enabled: true,
      continueOnMatch: false,
      conditionMatch: 'all',
      conditions: [{ field: 'accountId', operator: 'equals', value: 1 }],
      action: { setCategoryId: 9 },
    });

    expect(rulesRepository.add).toHaveBeenCalledWith({
      name: 'Rule from filter (2026-07-23)',
      priority: 20,
      enabled: true,
      continueOnMatch: false,
      conditionMatch: 'all',
      conditions: [{ field: 'accountId', operator: 'equals', value: 1 }],
      action: { setCategoryId: 9 },
    });
    expect(store.rules().some((r) => r.id === 101)).toBe(true);

    expect(rulesEngineService.runWithCoOwnerTagAndPersist).toHaveBeenCalled();
    const byId = new Map(transactionsStore.transactions().map((t) => [t.id, t]));
    expect(byId.get(20)).toMatchObject({ categoryId: 9 });
    expect(byId.get(21)).toMatchObject({ categoryManual: true });
  });
});

describe('RulesStore: exportRules resolves categories to portable labels (TICKET-CAT-06)', () => {
  const rulesRepository = { getAll: vi.fn().mockResolvedValue([]) };
  const categoriesRepository = { getAll: vi.fn().mockResolvedValue([]) };
  const rulesEngineService = { runWithCoOwnerTagAndPersist: vi.fn().mockResolvedValue([]) };
  const transactionsRepository = { getAll: vi.fn().mockResolvedValue([]) };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        ...provideFakeApi(),
        { provide: RulesRepository, useValue: rulesRepository },
        { provide: CategoriesRepository, useValue: categoriesRepository },
        { provide: RulesEngineService, useValue: rulesEngineService },
        { provide: TransactionsRepository, useValue: transactionsRepository },
      ],
    });
  });

  it('exports all rules with setCategoryId resolved to the category name, sorted by priority', async () => {
    rulesRepository.getAll.mockResolvedValue([
      rule({ id: 1, priority: 20, action: { setCategoryId: 2 } }),
      rule({ id: 2, priority: 10, action: { setCategoryId: 1 } }),
    ]);
    categoriesRepository.getAll.mockResolvedValue([
      category({ id: 1, name: 'Groceries' }),
      category({ id: 2, name: 'Salary' }),
    ]);
    const store = TestBed.inject(RulesStore);
    await store.hydrate();
    await TestBed.inject(CategoriesStore).hydrate();

    const exported = store.exportRules();

    expect(exported.rules.map((r) => r.action.setCategoryName)).toEqual(['Groceries', 'Salary']);
  });

  it('exports only the given rule ids when a selection is passed', async () => {
    rulesRepository.getAll.mockResolvedValue([
      rule({ id: 1, priority: 10, name: 'Rule A' }),
      rule({ id: 2, priority: 20, name: 'Rule B' }),
    ]);
    categoriesRepository.getAll.mockResolvedValue([category({ id: 1, name: 'Groceries' })]);
    const store = TestBed.inject(RulesStore);
    await store.hydrate();

    const exported = store.exportRules([2]);

    expect(exported.rules.map((r) => r.name)).toEqual(['Rule B']);
  });
});

describe('RulesStore: importRules matches categories by label with an Uncategorised fallback (TICKET-CAT-06)', () => {
  const rulesRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    add: vi.fn().mockResolvedValue(1),
  };
  const categoriesRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    add: vi.fn().mockResolvedValue(99),
  };
  const rulesEngineService = { runWithCoOwnerTagAndPersist: vi.fn().mockResolvedValue([]) };
  const transactionsRepository = { getAll: vi.fn().mockResolvedValue([]) };

  beforeEach(() => {
    vi.clearAllMocks();
    rulesRepository.getAll.mockResolvedValue([]);
    rulesRepository.add.mockResolvedValue(1);
    categoriesRepository.getAll.mockResolvedValue([]);
    categoriesRepository.add.mockResolvedValue(99);
    TestBed.configureTestingModule({
      providers: [
        ...provideFakeApi(),
        { provide: RulesRepository, useValue: rulesRepository },
        { provide: CategoriesRepository, useValue: categoriesRepository },
        { provide: RulesEngineService, useValue: rulesEngineService },
        { provide: TransactionsRepository, useValue: transactionsRepository },
      ],
    });
  });

  it('matches an existing category by label, case-insensitively', async () => {
    categoriesRepository.getAll.mockResolvedValue([category({ id: 5, name: 'Groceries' })]);
    const store = TestBed.inject(RulesStore);
    await store.hydrate();

    const result = await store.importRules(
      sharedRulesFile([sharedRuleEntry({ action: { setCategoryName: 'GROCERIES' } })]),
    );

    expect(rulesRepository.add).toHaveBeenCalledWith(
      expect.objectContaining({ action: { setCategoryId: 5 } }),
    );
    expect(result.added).toBe(1);
    expect(categoriesRepository.add).not.toHaveBeenCalled();
  });

  it('falls back to a seeded "Uncategorised" category exactly once for repeated unmatched labels', async () => {
    rulesRepository.add.mockResolvedValueOnce(1).mockResolvedValueOnce(2);
    const store = TestBed.inject(RulesStore);
    await store.hydrate();

    await store.importRules(
      sharedRulesFile([
        sharedRuleEntry({ name: 'Rule A', action: { setCategoryName: 'Nonexistent' } }),
        sharedRuleEntry({ name: 'Rule B', action: { setCategoryName: 'AlsoNonexistent' } }),
      ]),
    );

    expect(categoriesRepository.add).toHaveBeenCalledTimes(1);
    expect(categoriesRepository.add).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Uncategorised', isSystem: true }),
    );
    expect(rulesRepository.add).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ action: { setCategoryId: 99 } }),
    );
    expect(rulesRepository.add).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ action: { setCategoryId: 99 } }),
    );
  });

  it('reuses an already-seeded "Uncategorised" system category instead of creating another one', async () => {
    categoriesRepository.getAll.mockResolvedValue([
      category({ id: 7, name: 'Uncategorised', isSystem: true, kind: 'neutral' }),
    ]);
    const store = TestBed.inject(RulesStore);
    await store.hydrate();

    await store.importRules(
      sharedRulesFile([sharedRuleEntry({ action: { setCategoryName: 'Nonexistent' } })]),
    );

    expect(categoriesRepository.add).not.toHaveBeenCalled();
    expect(rulesRepository.add).toHaveBeenCalledWith(
      expect.objectContaining({ action: { setCategoryId: 7 } }),
    );
  });

  it('appends imported rules after the current highest priority', async () => {
    rulesRepository.getAll.mockResolvedValue([rule({ id: 1, priority: 20 })]);
    rulesRepository.add.mockResolvedValueOnce(2).mockResolvedValueOnce(3);
    categoriesRepository.getAll.mockResolvedValue([category({ id: 1, name: 'Groceries' })]);
    const store = TestBed.inject(RulesStore);
    await store.hydrate();

    await store.importRules(
      sharedRulesFile([sharedRuleEntry({ name: 'Rule A' }), sharedRuleEntry({ name: 'Rule B' })]),
    );

    expect(rulesRepository.add).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ priority: 30 }),
    );
    expect(rulesRepository.add).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ priority: 40 }),
    );
  });

  it('skips an unrepairable entry (missing a rule name) without failing the rest of the import', async () => {
    categoriesRepository.getAll.mockResolvedValue([category({ id: 1, name: 'Groceries' })]);
    const store = TestBed.inject(RulesStore);
    await store.hydrate();

    const result = await store.importRules({
      schemaVersion: 1,
      exportedAt: '2026-07-16T00:00:00.000Z',
      rules: [{ ...sharedRuleEntry(), name: '' }, sharedRuleEntry({ name: 'Good rule' })],
    });

    expect(result.added).toBe(1);
    expect(result.skipped).toHaveLength(1);
    expect(result.skipped[0].reason).toMatch(/name/);
    expect(rulesRepository.add).toHaveBeenCalledTimes(1);
  });

  it('adds a rule as a separate row rather than overwriting an existing rule with the same name', async () => {
    rulesRepository.getAll.mockResolvedValue([
      rule({ id: 1, priority: 10, name: 'Duplicate name' }),
    ]);
    // Existing rule already occupies id 1 — the imported row needs a distinct id from the
    // repository to land as a genuinely separate entity, exactly as a real auto-increment table would.
    rulesRepository.add.mockResolvedValueOnce(2);
    categoriesRepository.getAll.mockResolvedValue([category({ id: 1, name: 'Groceries' })]);
    const store = TestBed.inject(RulesStore);
    await store.hydrate();

    await store.importRules(sharedRulesFile([sharedRuleEntry({ name: 'Duplicate name' })]));

    expect(rulesRepository.add).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Duplicate name' }),
    );
    expect(store.rules().filter((r) => r.name === 'Duplicate name')).toHaveLength(2);
  });
});
