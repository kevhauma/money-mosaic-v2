import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import {
  AccountsRepository,
  CategoriesRepository,
  TransactionsRepository,
  TransfersRepository,
  type Account,
  type Category,
  type Transaction,
  type Transfer,
} from '@/core/data-access';
import { AccountDeletionService } from '@/core/accounts';
import { CategoriesStore } from './categories.store';
import { TransactionsStore } from './transactions.store';
import { TransfersStore } from './transfers.store';
import { AccountsStore } from './accounts.store';
import { provideFakeApi } from '@/core/data-access/fake-api.testing';

const account = (overrides: Partial<Account> = {}): Account => ({
  id: 1,
  name: 'Checking',
  type: 'checking',
  currency: 'EUR',
  openingBalance: 1000,
  openingBalanceDate: '2026-01-01',
  color: '#ffffff',
  icon: 'wallet',
  archived: false,
  ...overrides,
});

const transaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 1,
  accountId: 1,
  bookingDate: '2026-06-01',
  amount: -200,
  currency: 'EUR',
  rawDescription: 'Move to savings',
  fingerprint: 'fp',
  createdAt: '2026-06-01T00:00:00.000Z',
  ...overrides,
});

describe('AccountsStore: savings movements still count toward balances (TICKET-TRF-02)', () => {
  const accountsRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    update: vi.fn().mockResolvedValue(1),
  };
  const transactionsRepository = { getAll: vi.fn().mockResolvedValue([]) };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        ...provideFakeApi(),
        { provide: AccountsRepository, useValue: accountsRepository },
        { provide: TransactionsRepository, useValue: transactionsRepository },
      ],
    });
  });

  it('includes a movement to a savings account in both accounts’ balances (FR-ACC-3)', async () => {
    transactionsRepository.getAll.mockResolvedValue([
      transaction({ id: 1, accountId: 1, amount: -200, counterpartyIban: 'BE00SAVINGS' }),
      transaction({ id: 2, accountId: 2, amount: 200, counterpartyIban: 'BE00CHECKING' }),
    ]);
    const transactionsStore = TestBed.inject(TransactionsStore);
    await transactionsStore.hydrate();

    accountsRepository.getAll.mockResolvedValue([
      account({ id: 1, type: 'checking', openingBalance: 1000, iban: 'BE00CHECKING' }),
      account({ id: 2, type: 'savings', openingBalance: 0, iban: 'BE00SAVINGS' }),
    ]);
    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    // The savings movement is excluded from stats, but never from balances: checking 1000 - 200,
    // savings 0 + 200.
    expect(accountsStore.balancesById().get(1)).toBe(800);
    expect(accountsStore.balancesById().get(2)).toBe(200);
  });

  it('shows a joint account at 50% in full, nullified rows included — as MCP get_balances does (TICKET-SOLID-09)', async () => {
    // The same rows `read-tools.spec.ts` seeds for `get_balances`, which answers 30.3.
    transactionsRepository.getAll.mockResolvedValue([
      transaction({ id: 1, bookingDate: '2026-01-31', amount: 0.1 }),
      transaction({ id: 2, bookingDate: '2026-02-15', amount: 0.2 }),
      transaction({ id: 3, bookingDate: '2026-02-20', amount: -20, nullified: true }),
      transaction({ id: 4, bookingDate: '2026-03-01', amount: -50 }),
    ]);
    await TestBed.inject(TransactionsStore).hydrate();

    accountsRepository.getAll.mockResolvedValue([
      account({ id: 1, type: 'joint', ownershipShare: 0.5, openingBalance: 100 }),
    ]);
    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    expect(accountsStore.balancesById().get(1)).toBeCloseTo(30.3, 10);
  });
});

describe('AccountsStore: dataReady mirrors TransactionsStore/TransfersStore hydration (TICKET-PERF-05)', () => {
  const accountsRepository = { getAll: vi.fn().mockResolvedValue([]) };
  const transactionsRepository = { getAll: vi.fn().mockResolvedValue([]) };
  const transfersRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    getRejectedPairs: vi.fn().mockResolvedValue([]),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    accountsRepository.getAll.mockResolvedValue([]);
    transactionsRepository.getAll.mockResolvedValue([]);
    transfersRepository.getAll.mockResolvedValue([]);
    TestBed.configureTestingModule({
      providers: [
        ...provideFakeApi(),
        { provide: AccountsRepository, useValue: accountsRepository },
        { provide: TransactionsRepository, useValue: transactionsRepository },
        { provide: TransfersRepository, useValue: transfersRepository },
      ],
    });
  });

  it('is false until both TransactionsStore and TransfersStore have hydrated', async () => {
    // Deferred so each dependency's on-injection hydrate (TICKET-PERF-07) can be resolved
    // independently — both fire at the same instant (AccountsStore's own construction injects
    // both), so without control here they'd settle in the same microtask flush and this test
    // couldn't observe the partial-hydration window.
    let resolveTransactions!: (transactions: Transaction[]) => void;
    let resolveTransfers!: (transfers: Transfer[]) => void;
    transactionsRepository.getAll.mockReturnValue(
      new Promise<Transaction[]>((resolve) => {
        resolveTransactions = resolve;
      }),
    );
    transfersRepository.getAll.mockReturnValue(
      new Promise<Transfer[]>((resolve) => {
        resolveTransfers = resolve;
      }),
    );

    const accountsStore = TestBed.inject(AccountsStore);
    const transactionsStore = TestBed.inject(TransactionsStore);
    const transfersStore = TestBed.inject(TransfersStore);

    expect(accountsStore.dataReady()).toBe(false);

    resolveTransactions([]);
    await transactionsStore.hydrate();
    expect(accountsStore.dataReady()).toBe(false);

    resolveTransfers([]);
    await transfersStore.hydrate();
    expect(accountsStore.dataReady()).toBe(true);
  });
});

describe('AccountsStore: archive/unarchive round-trip (TICKET-NG-04)', () => {
  const accountsRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    update: vi.fn().mockResolvedValue(1),
  };
  const transactionsRepository = { getAll: vi.fn().mockResolvedValue([]) };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        ...provideFakeApi(),
        { provide: AccountsRepository, useValue: accountsRepository },
        { provide: TransactionsRepository, useValue: transactionsRepository },
      ],
    });
  });

  it('persists archiveAccount through the repository and updates the active/archived filters', async () => {
    accountsRepository.getAll.mockResolvedValue([account({ id: 1, archived: false })]);
    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    await accountsStore.archiveAccount(1);

    expect(accountsRepository.update).toHaveBeenCalledWith(1, { archived: true });
    expect(accountsStore.activeAccounts()).toHaveLength(0);
    expect(accountsStore.archivedAccounts()).toHaveLength(1);
  });

  it('persists unarchiveAccount through the repository and updates the active/archived filters', async () => {
    accountsRepository.getAll.mockResolvedValue([account({ id: 1, archived: true })]);
    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    await accountsStore.unarchiveAccount(1);

    expect(accountsRepository.update).toHaveBeenCalledWith(1, { archived: false });
    expect(accountsStore.activeAccounts()).toHaveLength(1);
    expect(accountsStore.archivedAccounts()).toHaveLength(0);
  });
});

describe('AccountsStore: manual account ordering (TICKET-ACC-04)', () => {
  const accountsRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    add: vi.fn().mockResolvedValue(9),
    update: vi.fn().mockResolvedValue(1),
    bulkUpdateSortOrder: vi.fn().mockResolvedValue(undefined),
  };
  const transactionsRepository = { getAll: vi.fn().mockResolvedValue([]) };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        ...provideFakeApi(),
        { provide: AccountsRepository, useValue: accountsRepository },
        { provide: TransactionsRepository, useValue: transactionsRepository },
      ],
    });
  });

  it('sorts accounts by sortOrder, with accounts missing one falling after those that have it', async () => {
    accountsRepository.getAll.mockResolvedValue([
      account({ id: 1, name: 'No order A' }),
      account({ id: 2, name: 'Second', sortOrder: 10 }),
      account({ id: 3, name: 'No order B' }),
      account({ id: 4, name: 'First', sortOrder: 0 }),
    ]);
    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    expect(accountsStore.accounts().map((a) => a.id)).toEqual([4, 2, 1, 3]);
  });

  it('persists moveAccount as one atomic sortOrder swap and reorders the computed list (TICKET-NG-20)', async () => {
    accountsRepository.getAll.mockResolvedValue([
      account({ id: 1, name: 'A', sortOrder: 0 }),
      account({ id: 2, name: 'B', sortOrder: 10 }),
      account({ id: 3, name: 'C', sortOrder: 20 }),
    ]);
    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    await accountsStore.moveAccount(3, 'up');

    expect(accountsRepository.bulkUpdateSortOrder).toHaveBeenCalledTimes(1);
    expect(accountsRepository.bulkUpdateSortOrder).toHaveBeenCalledWith([
      { id: 3, sortOrder: 10 },
      { id: 2, sortOrder: 20 },
    ]);
    expect(accountsRepository.update).not.toHaveBeenCalled();
    expect(accountsStore.accounts().map((a) => a.id)).toEqual([1, 3, 2]);
  });

  it('leaves the order untouched when the reorder request is rejected (TICKET-NG-20)', async () => {
    accountsRepository.getAll.mockResolvedValue([
      account({ id: 1, name: 'A', sortOrder: 0 }),
      account({ id: 2, name: 'B', sortOrder: 1 }),
    ]);
    accountsRepository.bulkUpdateSortOrder.mockRejectedValueOnce(new Error('offline'));
    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    await expect(accountsStore.moveAccount(2, 'up')).rejects.toThrow('offline');

    expect(accountsStore.accounts().map((a) => [a.id, a.sortOrder])).toEqual([
      [1, 0],
      [2, 1],
    ]);
  });

  it('moves the lower of two accounts tied at sortOrder 3 to the top (TICKET-NG-17)', async () => {
    accountsRepository.getAll.mockResolvedValue([
      account({ id: 1, name: 'A', sortOrder: 3 }),
      account({ id: 2, name: 'B', sortOrder: 3 }),
    ]);
    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    await accountsStore.moveAccount(2, 'up');

    expect(accountsRepository.bulkUpdateSortOrder).toHaveBeenCalledWith([
      { id: 2, sortOrder: 0 },
      { id: 1, sortOrder: 1 },
    ]);
    expect(accountsStore.accounts().map((a) => a.id)).toEqual([2, 1]);
  });

  it('gives a new account the next sortOrder after every existing one, archived included (TICKET-NG-17)', async () => {
    accountsRepository.getAll.mockResolvedValue([
      account({ id: 1, name: 'A', sortOrder: 0 }),
      account({ id: 2, name: 'B', sortOrder: 1, archived: true }),
    ]);
    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    const added = await accountsStore.addAccount(account({ id: undefined, name: 'New' }));

    expect(accountsRepository.add).toHaveBeenCalledWith(expect.objectContaining({ sortOrder: 2 }));
    expect(added.sortOrder).toBe(2);
    expect(accountsStore.accounts().map((a) => a.name)).toEqual(['A', 'B', 'New']);
  });

  it('swaps an active account with the nearest active one, past an archived account (TICKET-NG-18)', async () => {
    accountsRepository.getAll.mockResolvedValue([
      account({ id: 1, name: 'A', sortOrder: 0 }),
      account({ id: 2, name: 'Old', sortOrder: 1, archived: true }),
      account({ id: 3, name: 'C', sortOrder: 2 }),
    ]);
    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    await accountsStore.moveAccount(3, 'up');

    expect(accountsStore.accounts().map((a) => a.name)).toEqual(['C', 'Old', 'A']);
    expect(accountsStore.activeAccounts().map((a) => a.name)).toEqual(['C', 'A']);
  });

  it('moves an archived account only among the archived ones (TICKET-NG-18)', async () => {
    accountsRepository.getAll.mockResolvedValue([
      account({ id: 1, name: 'Old', sortOrder: 0, archived: true }),
      account({ id: 2, name: 'A', sortOrder: 1 }),
      account({ id: 3, name: 'Older', sortOrder: 2, archived: true }),
    ]);
    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    await accountsStore.moveAccount(1, 'down');

    expect(accountsStore.accounts().map((a) => a.name)).toEqual(['Older', 'A', 'Old']);
  });

  it('does nothing when moving the first account up', async () => {
    accountsRepository.getAll.mockResolvedValue([
      account({ id: 1, sortOrder: 0 }),
      account({ id: 2, sortOrder: 10 }),
    ]);
    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    await accountsStore.moveAccount(1, 'up');

    expect(accountsRepository.bulkUpdateSortOrder).not.toHaveBeenCalled();
  });
});

describe('AccountsStore: contribution-based net worth for joint accounts (TICKET-STAT-46)', () => {
  const accountsRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    update: vi.fn().mockResolvedValue(1),
  };
  const transactionsRepository = { getAll: vi.fn().mockResolvedValue([]) };
  const transfersRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    getRejectedPairs: vi.fn().mockResolvedValue([]),
  };
  const categoriesRepository = { getAll: vi.fn().mockResolvedValue([]) };

  const neutralCategory: Category = {
    id: 1,
    name: 'Partner contribution',
    kind: 'neutral',
    color: '#000000',
    icon: 'users',
    archived: false,
    isSystem: true,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    accountsRepository.getAll.mockResolvedValue([]);
    transactionsRepository.getAll.mockResolvedValue([]);
    transfersRepository.getAll.mockResolvedValue([]);
    categoriesRepository.getAll.mockResolvedValue([]);
    TestBed.configureTestingModule({
      providers: [
        ...provideFakeApi(),
        { provide: AccountsRepository, useValue: accountsRepository },
        { provide: TransactionsRepository, useValue: transactionsRepository },
        { provide: TransfersRepository, useValue: transfersRepository },
        { provide: CategoriesRepository, useValue: categoriesRepository },
      ],
    });
  });

  it('counts my stake, not the full balance, for a joint account (worked example: stake €800 vs balance €1600 at s=0.5)', async () => {
    accountsRepository.getAll.mockResolvedValue([
      account({ id: 1, type: 'joint', openingBalance: 0, ownershipShare: 0.5 }),
      account({ id: 2, type: 'checking', openingBalance: 5000 }),
    ]);
    categoriesRepository.getAll.mockResolvedValue([neutralCategory]);
    const transfer: Transfer = {
      id: 100,
      fromTransactionId: 2,
      toTransactionId: 1,
      method: 'manual',
      confidence: 'manual',
      linkedAt: '2026-07-01T00:00:00.000Z',
    };
    transfersRepository.getAll.mockResolvedValue([transfer]);

    transactionsRepository.getAll.mockResolvedValue([
      // I move €1000 from checking into the joint pot (linked transfer) — mineIn at 100%.
      transaction({
        id: 1,
        accountId: 1,
        amount: 1000,
        transferId: 100,
        bookingDate: '2026-07-01',
      }),
      transaction({
        id: 2,
        accountId: 2,
        amount: -1000,
        transferId: 100,
        bookingDate: '2026-07-01',
      }),
      // Partner deposits €1000, tagged as a neutral contribution — counts 0 toward my stake.
      transaction({ id: 3, accountId: 1, amount: 1000, categoryId: 1, bookingDate: '2026-07-02' }),
      // We spend €400 on groceries — my share only (€200).
      transaction({ id: 4, accountId: 1, amount: -400, bookingDate: '2026-07-03' }),
    ]);
    const transactionsStore = TestBed.inject(TransactionsStore);
    await transactionsStore.hydrate();

    await TestBed.inject(CategoriesStore).hydrate();
    await TestBed.inject(TransfersStore).hydrate();
    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    expect(accountsStore.jointAccountStakeById().get(1)).toBe(800);
    expect(accountsStore.balancesById().get(1)).toBe(1600);
    expect(accountsStore.netWorth()).toBe(800 + 4000);
  });

  it('produces byte-identical net worth to today when there are no joint accounts (regression guard)', async () => {
    accountsRepository.getAll.mockResolvedValue([
      account({ id: 1, type: 'checking', openingBalance: 1000 }),
      account({ id: 2, type: 'savings', openingBalance: 500 }),
    ]);

    transactionsRepository.getAll.mockResolvedValue([
      transaction({ id: 1, accountId: 1, amount: -100, bookingDate: '2026-07-01' }),
      transaction({ id: 2, accountId: 2, amount: 200, bookingDate: '2026-07-01' }),
    ]);
    const transactionsStore = TestBed.inject(TransactionsStore);
    await transactionsStore.hydrate();

    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    expect(accountsStore.netWorth()).toBe(900 + 700);
    expect(accountsStore.jointAccountStakeById().size).toBe(0);
  });

  it('exposes a per-contributor breakdown for a joint account', async () => {
    accountsRepository.getAll.mockResolvedValue([
      account({
        id: 1,
        type: 'joint',
        openingBalance: 0,
        ownershipShare: 0.5,
        coOwners: [{ name: 'Partner', ibans: ['BE71096123456769'] }],
      }),
    ]);

    transactionsRepository.getAll.mockResolvedValue([
      transaction({ id: 1, accountId: 1, amount: 300, counterpartyIban: 'BE71096123456769' }),
      transaction({ id: 2, accountId: 1, amount: 1200, counterpartyIban: 'BE00EMPLOYER' }),
    ]);
    const transactionsStore = TestBed.inject(TransactionsStore);
    await transactionsStore.hydrate();

    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    const breakdown = accountsStore.contributorBreakdownById().get(1);
    expect(breakdown?.byCoOwner.get('Partner')).toBe(300);
    expect(breakdown?.unattributed).toBe(1200);
  });
});

describe('AccountsStore: manual attributionOverride reweights net worth (TICKET-TXN-03)', () => {
  const accountsRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    update: vi.fn().mockResolvedValue(1),
  };
  const transactionsRepository = { getAll: vi.fn().mockResolvedValue([]) };
  const transfersRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    getRejectedPairs: vi.fn().mockResolvedValue([]),
  };
  const categoriesRepository = { getAll: vi.fn().mockResolvedValue([]) };

  beforeEach(() => {
    vi.clearAllMocks();
    accountsRepository.getAll.mockResolvedValue([]);
    transactionsRepository.getAll.mockResolvedValue([]);
    transfersRepository.getAll.mockResolvedValue([]);
    categoriesRepository.getAll.mockResolvedValue([]);
    TestBed.configureTestingModule({
      providers: [
        ...provideFakeApi(),
        { provide: AccountsRepository, useValue: accountsRepository },
        { provide: TransactionsRepository, useValue: transactionsRepository },
        { provide: TransfersRepository, useValue: transfersRepository },
        { provide: CategoriesRepository, useValue: categoriesRepository },
      ],
    });
  });

  it('worked example: a shared expense fronted from checking and reimbursed by the joint account drops net worth by only my share', async () => {
    accountsRepository.getAll.mockResolvedValue([
      account({ id: 1, type: 'joint', openingBalance: 0, ownershipShare: 0.5 }),
      account({ id: 2, type: 'checking', openingBalance: 5000 }),
    ]);
    const reimbursementTransfer: Transfer = {
      id: 100,
      fromTransactionId: 2,
      toTransactionId: 3,
      method: 'manual',
      confidence: 'manual',
      linkedAt: '2026-07-02T00:00:00.000Z',
    };
    transfersRepository.getAll.mockResolvedValue([reimbursementTransfer]);

    transactionsRepository.getAll.mockResolvedValue([
      // I front €100 of groceries from checking, flagged shared against the joint account and
      // pointed at the reimbursement transfer below.
      transaction({
        id: 1,
        accountId: 2,
        amount: -100,
        bookingDate: '2026-07-01',
        attributionOverride: { mode: 'shared', jointAccountId: 1, reimbursementTransferId: 100 },
      }),
      // The joint pot pays me back in full — a normal linked transfer.
      transaction({
        id: 2,
        accountId: 1,
        amount: -100,
        transferId: 100,
        bookingDate: '2026-07-02',
      }),
      transaction({ id: 3, accountId: 2, amount: 100, transferId: 100, bookingDate: '2026-07-02' }),
    ]);
    const transactionsStore = TestBed.inject(TransactionsStore);
    await transactionsStore.hydrate();

    await TestBed.inject(TransfersStore).hydrate();
    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    // Real balances are untouched: checking nets 5000-100+100=5000, joint stays 0.
    expect(accountsStore.balancesById().get(2)).toBe(5000);
    // Net worth reflects only my €50 share of the groceries, not the full €100.
    expect(accountsStore.netWorth()).toBe(5000 - 50);
  });

  it('a personal-mode override on a joint expense counts it at 100% in net worth', async () => {
    accountsRepository.getAll.mockResolvedValue([
      account({ id: 1, type: 'joint', openingBalance: 0, ownershipShare: 0.5 }),
    ]);
    transactionsRepository.getAll.mockResolvedValue([
      transaction({
        id: 1,
        accountId: 1,
        amount: -100,
        attributionOverride: { mode: 'personal' },
      }),
    ]);
    const transactionsStore = TestBed.inject(TransactionsStore);
    await transactionsStore.hydrate();

    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    expect(accountsStore.netWorth()).toBe(-100);
  });
});

describe('AccountsStore: nullified transactions do not affect net worth (TICKET-TXN-04)', () => {
  const accountsRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    update: vi.fn().mockResolvedValue(1),
  };
  const transactionsRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    update: vi.fn().mockResolvedValue(1),
  };
  const transfersRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    getRejectedPairs: vi.fn().mockResolvedValue([]),
  };
  const categoriesRepository = { getAll: vi.fn().mockResolvedValue([]) };

  beforeEach(() => {
    vi.clearAllMocks();
    accountsRepository.getAll.mockResolvedValue([]);
    transactionsRepository.getAll.mockResolvedValue([]);
    transfersRepository.getAll.mockResolvedValue([]);
    categoriesRepository.getAll.mockResolvedValue([]);
    TestBed.configureTestingModule({
      providers: [
        ...provideFakeApi(),
        { provide: AccountsRepository, useValue: accountsRepository },
        { provide: TransactionsRepository, useValue: transactionsRepository },
        { provide: TransfersRepository, useValue: transfersRepository },
        { provide: CategoriesRepository, useValue: categoriesRepository },
      ],
    });
  });

  it('produces byte-identical net worth whether a plain transaction is nullified or not', async () => {
    accountsRepository.getAll.mockResolvedValue([account({ id: 1, openingBalance: 1000 })]);
    transactionsRepository.getAll.mockResolvedValue([
      transaction({ id: 1, accountId: 1, amount: -100 }),
    ]);
    const transactionsStore = TestBed.inject(TransactionsStore);
    await transactionsStore.hydrate();

    const withoutNullified = TestBed.inject(AccountsStore);
    await withoutNullified.hydrate();
    expect(withoutNullified.netWorth()).toBe(900);

    await transactionsStore.updateTransaction(1, { nullified: true });
    expect(withoutNullified.netWorth()).toBe(900);
  });

  it('a shared-overridden and nullified joint expense still hits net worth at its weighted amount', async () => {
    accountsRepository.getAll.mockResolvedValue([
      account({ id: 1, type: 'joint', openingBalance: 0, ownershipShare: 0.5 }),
    ]);
    transactionsRepository.getAll.mockResolvedValue([
      transaction({
        id: 1,
        accountId: 1,
        amount: -100,
        attributionOverride: { mode: 'personal' },
        nullified: true,
      }),
    ]);
    const transactionsStore = TestBed.inject(TransactionsStore);
    await transactionsStore.hydrate();

    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    // Same result as the equivalent non-nullified personal-mode override test above: nullified
    // only ever affects income/expense, never net worth.
    expect(accountsStore.netWorth()).toBe(-100);
  });
});

describe('AccountsStore: removeAccount cascades to entities, transactions, and transfers stores (CR-1.1)', () => {
  const accountsRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    update: vi.fn().mockResolvedValue(1),
  };
  const transactionsRepository = { getAll: vi.fn().mockResolvedValue([]) };
  const transfersRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    getRejectedPairs: vi.fn().mockResolvedValue([]),
  };
  const categoriesRepository = { getAll: vi.fn().mockResolvedValue([]) };
  const accountDeletionService = { deleteAccount: vi.fn(), clearTransactions: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    accountsRepository.getAll.mockResolvedValue([]);
    transactionsRepository.getAll.mockResolvedValue([]);
    transfersRepository.getAll.mockResolvedValue([]);
    categoriesRepository.getAll.mockResolvedValue([]);
    TestBed.configureTestingModule({
      providers: [
        ...provideFakeApi(),
        { provide: AccountsRepository, useValue: accountsRepository },
        { provide: TransactionsRepository, useValue: transactionsRepository },
        { provide: TransfersRepository, useValue: transfersRepository },
        { provide: CategoriesRepository, useValue: categoriesRepository },
        { provide: AccountDeletionService, useValue: accountDeletionService },
      ],
    });
  });

  it("removes the account row, its own transactions, and unlinks a cross-account transfer survivor — mirroring the delete-confirmation's promise", async () => {
    accountsRepository.getAll.mockResolvedValue([
      account({ id: 1, name: 'Checking' }),
      account({ id: 2, name: 'Savings' }),
    ]);
    const survivingTransfer: Transfer = {
      id: 5,
      fromTransactionId: 10,
      toTransactionId: 20,
      method: 'manual',
      confidence: 'manual',
      linkedAt: '2026-07-01T00:00:00.000Z',
    };
    transfersRepository.getAll.mockResolvedValue([survivingTransfer]);
    accountDeletionService.deleteAccount.mockResolvedValue({
      removedTransactionIds: [10, 11],
      unlinkedTransferIds: [5],
      clearedTransferTransactionIds: [20],
      clearedAttributionOverrides: [],
    });

    transactionsRepository.getAll.mockResolvedValue([
      transaction({ id: 10, accountId: 1, transferId: 5 }),
      transaction({ id: 11, accountId: 1 }),
      // Cross-account survivor: belongs to account 2, was linked to a transaction on account 1.
      transaction({ id: 20, accountId: 2, transferId: 5 }),
    ]);
    const transactionsStore = TestBed.inject(TransactionsStore);
    await transactionsStore.hydrate();
    const transfersStore = TestBed.inject(TransfersStore);
    await transfersStore.hydrate();
    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    await accountsStore.removeAccount(1);

    expect(accountDeletionService.deleteAccount).toHaveBeenCalledWith(1);
    // Account row gone.
    expect(accountsStore.accounts().map((a) => a.id)).toEqual([2]);
    // Its own transactions gone; the cross-account survivor remains.
    expect(transactionsStore.transactions().map((t) => t.id)).toEqual([20]);
    // The survivor's transferId is cleared rather than left dangling.
    expect(transactionsStore.transactions()[0].transferId).toBeUndefined();
    // The transfer row itself is gone from the store.
    expect(transfersStore.transfers()).toEqual([]);
  });

  it('exposes no raw remove that would skip the cascade, so removeAccount is the only delete (TICKET-NG-19)', () => {
    const accountsStore = TestBed.inject(AccountsStore);

    expect('remove' in accountsStore).toBe(false);
    // @ts-expect-error -- the store's type carries no `remove` either.
    expect(accountsStore.remove).toBeUndefined();
    // @ts-expect-error -- the generic `_remove` is private to the store's own features.
    void accountsStore._remove;
  });

  it('clearing an account drops the reimbursement reference on an expense elsewhere, keeping its category (TICKET-SRV-19)', async () => {
    accountsRepository.getAll.mockResolvedValue([account({ id: 1 }), account({ id: 2 })]);
    accountDeletionService.clearTransactions.mockResolvedValue({
      removedTransactionIds: [10],
      unlinkedTransferIds: [5],
      clearedTransferTransactionIds: [20],
      clearedAttributionOverrides: [
        { id: 30, attributionOverride: { mode: 'shared', jointAccountId: 7 } },
      ],
    });
    transactionsRepository.getAll.mockResolvedValue([
      transaction({ id: 10, accountId: 1, transferId: 5 }),
      transaction({ id: 20, accountId: 2, transferId: 5 }),
      transaction({
        id: 30,
        accountId: 2,
        categoryId: 9,
        categoryManual: true,
        attributionOverride: { mode: 'shared', jointAccountId: 7, reimbursementTransferId: 5 },
      }),
    ]);
    const transactionsStore = TestBed.inject(TransactionsStore);
    await transactionsStore.hydrate();
    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    await accountsStore.clearTransactions(1);

    expect(accountDeletionService.clearTransactions).toHaveBeenCalledWith(1);
    expect(transactionsStore.transactions().find((t) => t.id === 30)).toEqual(
      expect.objectContaining({
        categoryId: 9,
        categoryManual: true,
        attributionOverride: { mode: 'shared', jointAccountId: 7 },
      }),
    );
    expect(transactionsStore.transactions().find((t) => t.id === 20)?.transferId).toBeUndefined();
  });
});

describe('AccountsStore: per-account net-worth contributions (TICKET-FUT-08)', () => {
  const accountsRepository = { getAll: vi.fn().mockResolvedValue([]), update: vi.fn() };
  const transactionsRepository = { getAll: vi.fn().mockResolvedValue([]) };
  const transfersRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    getRejectedPairs: vi.fn().mockResolvedValue([]),
  };
  const categoriesRepository = { getAll: vi.fn().mockResolvedValue([]) };

  beforeEach(() => {
    vi.clearAllMocks();
    // `clearAllMocks` keeps implementations, so each test starts from an empty universe rather than
    // inheriting the previous one's fixture.
    transactionsRepository.getAll.mockResolvedValue([]);
    transfersRepository.getAll.mockResolvedValue([]);
    categoriesRepository.getAll.mockResolvedValue([]);
    TestBed.configureTestingModule({
      providers: [
        ...provideFakeApi(),
        { provide: AccountsRepository, useValue: accountsRepository },
        { provide: TransactionsRepository, useValue: transactionsRepository },
        { provide: TransfersRepository, useValue: transfersRepository },
        { provide: CategoriesRepository, useValue: categoriesRepository },
      ],
    });
  });

  /**
   * Every branch `resolveContribution` has, in one fixture: a joint account at a 50% stake, an
   * `attributionOverride` on a *non-joint* account, and a reimbursed transfer leg.
   */
  const hydrateAll = async () => {
    accountsRepository.getAll.mockResolvedValue([
      account({ id: 1, type: 'checking', openingBalance: 1000 }),
      account({ id: 2, type: 'joint', openingBalance: 4000, ownershipShare: 0.5 }),
      account({ id: 3, type: 'savings', openingBalance: 500 }),
    ]);
    transactionsRepository.getAll.mockResolvedValue([
      // Plain own-account spend.
      transaction({ id: 1, accountId: 1, amount: -200, bookingDate: '2026-07-01' }),
      // Joint spend, weighted to my share.
      transaction({ id: 2, accountId: 2, amount: -400, bookingDate: '2026-07-02' }),
      // A personal-flagged transaction on a *non-joint* account (TICKET-TXN-03).
      transaction({
        id: 3,
        accountId: 1,
        amount: -100,
        bookingDate: '2026-07-03',
        attributionOverride: { mode: 'shared', jointAccountId: 2 },
      }),
      // A reimbursed transfer pair — suppressed on the net-worth walk.
      transaction({ id: 4, accountId: 1, amount: -50, transferId: 7, bookingDate: '2026-07-04' }),
      transaction({ id: 5, accountId: 3, amount: 50, transferId: 7, bookingDate: '2026-07-04' }),
    ]);
    transfersRepository.getAll.mockResolvedValue([
      { id: 7, fromTransactionId: 4, toTransactionId: 5 } as Transfer,
    ]);

    await TestBed.inject(TransactionsStore).hydrate();
    await TestBed.inject(TransfersStore).hydrate();
    await TestBed.inject(CategoriesStore).hydrate();
    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();
    return accountsStore;
  };

  it('sums to exactly netWorth() across every resolveContribution branch', async () => {
    const accountsStore = await hydrateAll();

    const sum = [...accountsStore.netWorthContributionById().values()].reduce(
      (total, value) => total + value,
      0,
    );
    expect(sum).toBe(accountsStore.netWorth());
  });

  it('holds one entry per account, with a joint account carrying only my stake', async () => {
    const accountsStore = await hydrateAll();
    const contributions = accountsStore.netWorthContributionById();

    expect([...contributions.keys()].sort()).toEqual([1, 2, 3]);
    // 4000 opening at 50% = 2000, less my half of the 400 shared spend.
    expect(contributions.get(2)).toBe(2000 - 200);
  });

  it('gives an account with no transactions its weighted opening balance', async () => {
    accountsRepository.getAll.mockResolvedValue([
      account({ id: 1, type: 'checking', openingBalance: 1000 }),
      account({ id: 2, type: 'joint', openingBalance: 4000, ownershipShare: 0.25 }),
    ]);
    const accountsStore = TestBed.inject(AccountsStore);
    await accountsStore.hydrate();

    expect(accountsStore.netWorthContributionById().get(1)).toBe(1000);
    expect(accountsStore.netWorthContributionById().get(2)).toBe(1000);
    expect(accountsStore.netWorth()).toBe(2000);
  });
});
