import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import {
  AccountsRepository,
  CategoriesRepository,
  PARTNER_CONTRIBUTION_CATEGORY_NAME,
  RulesRepository,
  TransactionsRepository,
  type Account,
  type Category,
  type Rule,
  type Transaction,
} from '@/core/data-access';
import { RulesEngineService } from './rules-engine.service';

const transaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 1,
  accountId: 10,
  bookingDate: '2026-07-01',
  amount: -42.5,
  currency: 'EUR',
  rawDescription: 'CARREFOUR MARKET BRUSSELS',
  fingerprint: 'fp',
  createdAt: '2026-07-01T00:00:00.000Z',
  ...overrides,
});

const rule = (overrides: Partial<Rule> = {}): Rule => ({
  name: 'Groceries',
  priority: 10,
  enabled: true,
  continueOnMatch: false,
  conditions: [{ field: 'description', operator: 'contains', value: 'carrefour' }],
  action: { setCategoryId: 1 },
  ...overrides,
});

const setup = () => {
  const rulesRepository = { getAll: vi.fn().mockResolvedValue([rule()]) };
  const transactionsRepository = {
    update: vi.fn().mockResolvedValue(1),
    bulkUpdate: vi.fn().mockResolvedValue(1),
  };
  // The real co-owner tagger runs over these (TICKET-CAT-15); empty, it tags nothing.
  const accountsRepository = { getAll: vi.fn().mockResolvedValue([]) };
  const categoriesRepository = { getAll: vi.fn().mockResolvedValue([]) };

  TestBed.configureTestingModule({
    providers: [
      RulesEngineService,
      { provide: RulesRepository, useValue: rulesRepository },
      { provide: TransactionsRepository, useValue: transactionsRepository },
      { provide: AccountsRepository, useValue: accountsRepository },
      { provide: CategoriesRepository, useValue: categoriesRepository },
    ],
  });

  return {
    service: TestBed.inject(RulesEngineService),
    rulesRepository,
    transactionsRepository,
    accountsRepository,
    categoriesRepository,
  };
};

describe('RulesEngineService: applyToTransactions', () => {
  it('assigns a category to a matching, unlinked, non-manual transaction', () => {
    const { service } = setup();

    const updates = service.applyToTransactions([transaction({ id: 1 })], [rule()]);

    expect(updates).toEqual([{ id: 1, categoryId: 1 }]);
  });

  it('prepares rules (regex compile included) once for the whole pass, not once per transaction (TICKET-PERF-02)', () => {
    const { service } = setup();
    // `new RegExp(String(value), ...)` stringifies its pattern — count `toString()` calls as a
    // proxy for compilation, since a real `RegExp` spy can't be swapped in without losing `.test`.
    let toStringCalls = 0;
    const trackedPattern = {
      toString: (): string => {
        toStringCalls++;
        return '^CARREFOUR';
      },
    };
    const regexRule = rule({
      conditions: [
        { field: 'description', operator: 'regex', value: trackedPattern as unknown as string },
      ],
    });

    service.applyToTransactions(
      [transaction({ id: 1 }), transaction({ id: 2 }), transaction({ id: 3 })],
      [regexRule],
    );

    expect(toStringCalls).toBe(1);
  });

  it('never touches a transaction whose category was manually set (FR-TXN-2, FR-CAT-3)', () => {
    const { service } = setup();

    const updates = service.applyToTransactions(
      [transaction({ id: 1, categoryManual: true })],
      [rule()],
    );

    expect(updates).toEqual([]);
  });

  it('never re-assigns a category to a transaction linked as a transfer, even with a cleared category (TICKET-TRF-01)', () => {
    const { service } = setup();

    const updates = service.applyToTransactions(
      [transaction({ id: 1, transferId: 99, categoryId: undefined })],
      [rule()],
    );

    expect(updates).toEqual([]);
  });

  it('skips a linked transaction regardless of any stale categoryId still present', () => {
    const { service } = setup();

    const updates = service.applyToTransactions([transaction({ id: 1, transferId: 99 })], [rule()]);

    expect(updates).toEqual([]);
  });
});

describe('RulesEngineService: runAndPersist', () => {
  it('persists only the computed updates, skipping manual and linked transactions, in one batched write (TICKET-PERF-04)', async () => {
    const ctx = setup();
    ctx.rulesRepository.getAll.mockResolvedValue([rule()]);

    const updates = await ctx.service.runAndPersist([
      transaction({ id: 1 }),
      transaction({ id: 2, categoryManual: true }),
      transaction({ id: 3, transferId: 5 }),
    ]);

    expect(updates).toEqual([{ id: 1, categoryId: 1 }]);
    expect(ctx.transactionsRepository.bulkUpdate).toHaveBeenCalledTimes(1);
    expect(ctx.transactionsRepository.bulkUpdate).toHaveBeenCalledWith([
      { id: 1, changes: { categoryId: 1 } },
    ]);
    expect(ctx.transactionsRepository.update).not.toHaveBeenCalled();
  });

  it('persists an N-update pass via a single bulkUpdate call, not N sequential updates', async () => {
    const ctx = setup();
    ctx.rulesRepository.getAll.mockResolvedValue([rule()]);

    const updates = await ctx.service.runAndPersist([
      transaction({ id: 1 }),
      transaction({ id: 2, rawDescription: 'CARREFOUR EXPRESS' }),
      transaction({ id: 3, rawDescription: 'CARREFOUR CITY' }),
    ]);

    expect(updates).toHaveLength(3);
    expect(ctx.transactionsRepository.bulkUpdate).toHaveBeenCalledTimes(1);
    expect(ctx.transactionsRepository.bulkUpdate).toHaveBeenCalledWith([
      { id: 1, changes: { categoryId: 1 } },
      { id: 2, changes: { categoryId: 1 } },
      { id: 3, changes: { categoryId: 1 } },
    ]);
  });

  it('is a safe no-op write when nothing matches', async () => {
    const ctx = setup();
    ctx.rulesRepository.getAll.mockResolvedValue([rule()]);

    const updates = await ctx.service.runAndPersist([transaction({ id: 1, categoryManual: true })]);

    expect(updates).toEqual([]);
    expect(ctx.transactionsRepository.bulkUpdate).not.toHaveBeenCalled();
  });
});

describe('RulesEngineService: runWithCoOwnerTagAndPersist keeps the Partner-contribution tag (TICKET-CAT-15)', () => {
  const gifts = 7;
  const partnerContribution = 99;
  const coOwnerIban = 'BE68539007547034';

  const jointAccount: Account = {
    id: 10,
    name: 'Joint',
    type: 'joint',
    currency: 'EUR',
    openingBalance: 0,
    openingBalanceDate: '2026-01-01',
    color: '#fff',
    icon: 'users',
    archived: false,
    coOwners: [{ name: 'Jansen', ibans: [coOwnerIban] }],
  };
  const partnerCategory: Category = {
    id: partnerContribution,
    name: PARTNER_CONTRIBUTION_CATEGORY_NAME,
    kind: 'neutral',
    color: '#94A3B8',
    icon: 'users',
    archived: false,
    isSystem: true,
  };
  const jansenToGifts = rule({
    conditions: [{ field: 'counterpartyName', operator: 'contains', value: 'Jansen' }],
    action: { setCategoryId: gifts },
  });
  /** A +€500 deposit from Jansen into the joint account. */
  const deposit = (overrides: Partial<Transaction> = {}): Transaction =>
    transaction({
      amount: 500,
      rawDescription: 'Top-up',
      counterpartyName: 'Jansen',
      counterpartyIban: coOwnerIban,
      ...overrides,
    });

  const run = async (transactions: Transaction[]) => {
    const ctx = setup();
    ctx.rulesRepository.getAll.mockResolvedValue([jansenToGifts]);
    ctx.accountsRepository.getAll.mockResolvedValue([jointAccount]);
    ctx.categoriesRepository.getAll.mockResolvedValue([partnerCategory]);
    return { ...ctx, updates: await ctx.service.runWithCoOwnerTagAndPersist(transactions) };
  };

  it('leaves a tagged co-owner deposit tagged, and neither sends nor counts it', async () => {
    const { updates, transactionsRepository } = await run([
      deposit({ id: 1, categoryId: partnerContribution }),
    ]);

    expect(updates).toEqual([]);
    expect(transactionsRepository.bulkUpdate).not.toHaveBeenCalled();
  });

  it('tags an uncategorised co-owner deposit Partner contribution, not the rule’s Gifts', async () => {
    const { updates } = await run([deposit({ id: 1 })]);

    expect(updates).toEqual([{ id: 1, categoryId: partnerContribution }]);
  });

  it('still gives a deposit from a non-co-owner IBAN the rule’s category', async () => {
    const { updates } = await run([deposit({ id: 1, counterpartyIban: 'NL91ABNA0417164300' })]);

    expect(updates).toEqual([{ id: 1, categoryId: gifts }]);
  });

  it('leaves a manual row and a transfer leg alone in both steps', async () => {
    const { updates, transactionsRepository } = await run([
      deposit({ id: 1, categoryId: 3, categoryManual: true }),
      deposit({ id: 2, transferId: 5 }),
    ]);

    expect(updates).toEqual([]);
    expect(transactionsRepository.bulkUpdate).not.toHaveBeenCalled();
  });

  it('saves only the net changes, in one bulkUpdate', async () => {
    const { updates, transactionsRepository } = await run([
      deposit({ id: 1, categoryId: partnerContribution }),
      deposit({ id: 2 }),
      deposit({ id: 3, counterpartyIban: 'NL91ABNA0417164300' }),
    ]);

    expect(updates).toHaveLength(2);
    expect(transactionsRepository.bulkUpdate).toHaveBeenCalledExactlyOnceWith([
      { id: 2, changes: { categoryId: partnerContribution } },
      { id: 3, changes: { categoryId: gifts } },
    ]);
    expect(transactionsRepository.update).not.toHaveBeenCalled();
  });
});
