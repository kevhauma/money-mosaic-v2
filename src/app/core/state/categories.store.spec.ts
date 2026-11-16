import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import {
  CategoriesRepository,
  TransactionsRepository,
  type Category,
  type Transaction,
} from '@/core/data-access';
import { TransactionsStore } from './transactions.store';
import { CategoriesStore } from './categories.store';

const category = (overrides: Partial<Category> = {}): Category => ({
  id: 1,
  name: 'Groceries',
  kind: 'expense',
  color: '#ffffff',
  icon: 'cart',
  archived: false,
  isSystem: false,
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

describe('CategoriesStore: archive/unarchive round-trip (TICKET-NG-04)', () => {
  const categoriesRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    update: vi.fn().mockResolvedValue(1),
  };
  const transactionsRepository = { getAll: vi.fn().mockResolvedValue([]) };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: CategoriesRepository, useValue: categoriesRepository },
        { provide: TransactionsRepository, useValue: transactionsRepository },
      ],
    });
  });

  it('persists archiveCategory through the repository and updates the active/archived filters', async () => {
    categoriesRepository.getAll.mockResolvedValue([category({ id: 1, archived: false })]);
    const categoriesStore = TestBed.inject(CategoriesStore);
    await categoriesStore.hydrate();

    await categoriesStore.archiveCategory(1);

    expect(categoriesRepository.update).toHaveBeenCalledWith(1, { archived: true });
    expect(categoriesStore.activeCategories()).toHaveLength(0);
    expect(categoriesStore.archivedCategories()).toHaveLength(1);
  });

  it('persists unarchiveCategory through the repository and updates the active/archived filters', async () => {
    categoriesRepository.getAll.mockResolvedValue([category({ id: 1, archived: true })]);
    const categoriesStore = TestBed.inject(CategoriesStore);
    await categoriesStore.hydrate();

    await categoriesStore.unarchiveCategory(1);

    expect(categoriesRepository.update).toHaveBeenCalledWith(1, { archived: false });
    expect(categoriesStore.activeCategories()).toHaveLength(1);
    expect(categoriesStore.archivedCategories()).toHaveLength(0);
  });
});

describe('CategoriesStore: manual category ordering (TICKET-CAT-03)', () => {
  const categoriesRepository = {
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
        { provide: CategoriesRepository, useValue: categoriesRepository },
        { provide: TransactionsRepository, useValue: transactionsRepository },
      ],
    });
  });

  it('sorts categories by sortOrder, with categories missing one falling after those that have it', async () => {
    categoriesRepository.getAll.mockResolvedValue([
      category({ id: 1, name: 'No order A' }),
      category({ id: 2, name: 'Second', sortOrder: 10 }),
      category({ id: 3, name: 'No order B' }),
      category({ id: 4, name: 'First', sortOrder: 0 }),
    ]);
    const categoriesStore = TestBed.inject(CategoriesStore);
    await categoriesStore.hydrate();

    expect(categoriesStore.categories().map((c) => c.id)).toEqual([4, 2, 1, 3]);
  });

  it('persists moveCategory as one atomic sortOrder swap and reorders the computed list (TICKET-NG-20)', async () => {
    categoriesRepository.getAll.mockResolvedValue([
      category({ id: 1, name: 'A', sortOrder: 0 }),
      category({ id: 2, name: 'B', sortOrder: 10 }),
      category({ id: 3, name: 'C', sortOrder: 20 }),
    ]);
    const categoriesStore = TestBed.inject(CategoriesStore);
    await categoriesStore.hydrate();

    await categoriesStore.moveCategory(3, 'up');

    expect(categoriesRepository.bulkUpdateSortOrder).toHaveBeenCalledTimes(1);
    expect(categoriesRepository.bulkUpdateSortOrder).toHaveBeenCalledWith([
      { id: 3, sortOrder: 10 },
      { id: 2, sortOrder: 20 },
    ]);
    expect(categoriesRepository.update).not.toHaveBeenCalled();
    expect(categoriesStore.categories().map((c) => c.id)).toEqual([1, 3, 2]);
  });

  it('leaves the order untouched when the reorder request is rejected (TICKET-NG-20)', async () => {
    categoriesRepository.getAll.mockResolvedValue([
      category({ id: 1, name: 'A', sortOrder: 0 }),
      category({ id: 2, name: 'B', sortOrder: 1 }),
    ]);
    categoriesRepository.bulkUpdateSortOrder.mockRejectedValueOnce(new Error('offline'));
    const categoriesStore = TestBed.inject(CategoriesStore);
    await categoriesStore.hydrate();

    await expect(categoriesStore.moveCategory(2, 'up')).rejects.toThrow('offline');

    expect(categoriesStore.categories().map((c) => [c.id, c.sortOrder])).toEqual([
      [1, 0],
      [2, 1],
    ]);
  });

  it('moves a new category up twice after the first one was deleted (TICKET-NG-17)', async () => {
    // A=0 was deleted, leaving C=1, B=2; D predates NG-17 and has no sortOrder.
    categoriesRepository.getAll.mockResolvedValue([
      category({ id: 3, name: 'C', sortOrder: 1 }),
      category({ id: 2, name: 'B', sortOrder: 2 }),
      category({ id: 4, name: 'D' }),
    ]);
    const categoriesStore = TestBed.inject(CategoriesStore);
    await categoriesStore.hydrate();
    const names = (): string[] => categoriesStore.categories().map((c) => c.name);

    await categoriesStore.moveCategory(4, 'up');
    expect(names()).toEqual(['C', 'D', 'B']);

    await categoriesStore.moveCategory(4, 'up');
    expect(names()).toEqual(['D', 'C', 'B']);
  });

  it('gives a new category the next sortOrder after every existing one, archived included (TICKET-NG-17)', async () => {
    categoriesRepository.getAll.mockResolvedValue([
      category({ id: 1, name: 'A', sortOrder: 0 }),
      category({ id: 2, name: 'B', sortOrder: 1, archived: true }),
    ]);
    const categoriesStore = TestBed.inject(CategoriesStore);
    await categoriesStore.hydrate();

    const added = await categoriesStore.addCategory(category({ id: undefined, name: 'New' }));

    expect(categoriesRepository.add).toHaveBeenCalledWith(
      expect.objectContaining({ sortOrder: 2 }),
    );
    expect(added).toEqual(expect.objectContaining({ id: 9, sortOrder: 2 }));
    expect(categoriesStore.categories().map((c) => c.name)).toEqual(['A', 'B', 'New']);
  });

  describe('with an archived category between two active ones (TICKET-NG-18)', () => {
    const hydrateFoodOldFuel = async () => {
      categoriesRepository.getAll.mockResolvedValue([
        category({ id: 1, name: 'Food', sortOrder: 0 }),
        category({ id: 2, name: 'Old', sortOrder: 1, archived: true }),
        category({ id: 3, name: 'Fuel', sortOrder: 2 }),
      ]);
      const categoriesStore = TestBed.inject(CategoriesStore);
      await categoriesStore.hydrate();
      return categoriesStore;
    };

    it('archived hidden: up on Fuel swaps it with Food, and Old keeps its place between them', async () => {
      const categoriesStore = await hydrateFoodOldFuel();

      await categoriesStore.moveCategory(3, 'up', false);

      expect(categoriesRepository.bulkUpdateSortOrder).toHaveBeenCalledWith([
        { id: 3, sortOrder: 0 },
        { id: 1, sortOrder: 2 },
      ]);
      expect(categoriesStore.categories().map((c) => c.name)).toEqual(['Fuel', 'Old', 'Food']);
      expect(categoriesStore.activeCategories().map((c) => c.name)).toEqual(['Fuel', 'Food']);
    });

    it('archived shown: up on Fuel swaps it with Old, as before', async () => {
      const categoriesStore = await hydrateFoodOldFuel();

      await categoriesStore.moveCategory(3, 'up', true);

      expect(categoriesStore.categories().map((c) => c.name)).toEqual(['Food', 'Fuel', 'Old']);
    });
  });

  it('does nothing when moving the last category down', async () => {
    categoriesRepository.getAll.mockResolvedValue([
      category({ id: 1, sortOrder: 0 }),
      category({ id: 2, sortOrder: 10 }),
    ]);
    const categoriesStore = TestBed.inject(CategoriesStore);
    await categoriesStore.hydrate();

    await categoriesStore.moveCategory(2, 'down');

    expect(categoriesRepository.bulkUpdateSortOrder).not.toHaveBeenCalled();
  });
});

describe('CategoriesStore: removeCategory deletes on the server before touching local state (TICKET-CAT-12)', () => {
  const categoriesRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    remove: vi.fn().mockResolvedValue(undefined),
  };
  const transactionsRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    update: vi.fn().mockResolvedValue(1),
    bulkUpdate: vi.fn().mockResolvedValue(2),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: CategoriesRepository, useValue: categoriesRepository },
        { provide: TransactionsRepository, useValue: transactionsRepository },
      ],
    });
    transactionsRepository.getAll.mockResolvedValue([
      transaction({ id: 1, categoryId: 7, categoryManual: true }),
      transaction({ id: 2, categoryId: 7, categoryManual: false }),
      transaction({ id: 3, categoryId: 8, categoryManual: true }),
    ]);
    categoriesRepository.getAll.mockResolvedValue([category({ id: 7 }), category({ id: 8 })]);
  });

  it('on success, clears the category off its transactions in memory with no request of its own — even when TransactionsStore has not hydrated yet (TICKET-PERF-05)', async () => {
    const transactionsStore = TestBed.inject(TransactionsStore);
    expect(transactionsStore.hydrated()).toBe(false);
    const categoriesStore = TestBed.inject(CategoriesStore);
    await categoriesStore.hydrate();

    await categoriesStore.removeCategory(7);

    // The server clears the transactions in the same transaction as the delete.
    expect(categoriesRepository.remove).toHaveBeenCalledWith(7);
    expect(transactionsRepository.bulkUpdate).not.toHaveBeenCalled();
    expect(transactionsRepository.update).not.toHaveBeenCalled();

    const byId = new Map(transactionsStore.transactions().map((t) => [t.id, t]));
    expect(byId.get(1)).toMatchObject({ categoryId: undefined, categoryManual: false });
    expect(byId.get(2)).toMatchObject({ categoryId: undefined, categoryManual: false });
    expect(byId.get(3)).toMatchObject({ categoryId: 8, categoryManual: true });
    expect(categoriesStore.categories().map((c) => c.id)).toEqual([8]);
  });

  it('on a refusal, rejects with the server message and changes nothing', async () => {
    categoriesRepository.remove.mockRejectedValueOnce(
      new Error('This category cannot be deleted while the rule "Delhaize" assigns it.'),
    );
    const transactionsStore = TestBed.inject(TransactionsStore);
    await transactionsStore.hydrate();
    const categoriesStore = TestBed.inject(CategoriesStore);
    await categoriesStore.hydrate();
    const before = transactionsStore.transactions();

    await expect(categoriesStore.removeCategory(7)).rejects.toThrow('"Delhaize"');

    expect(transactionsRepository.bulkUpdate).not.toHaveBeenCalled();
    expect(transactionsStore.transactions()).toEqual(before);
    expect(categoriesStore.categories().map((c) => c.id)).toEqual([7, 8]);
  });
});

describe('CategoriesStore: applicability window (TICKET-CAT-10)', () => {
  const categoriesRepository = {
    getAll: vi.fn().mockResolvedValue([category({ id: 1, name: 'Rent' })]),
    update: vi.fn().mockResolvedValue(1),
  };
  const transactionsRepository = { getAll: vi.fn().mockResolvedValue([]) };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: CategoriesRepository, useValue: categoriesRepository },
        { provide: TransactionsRepository, useValue: transactionsRepository },
      ],
    });
  });

  it('persists a window through the repository, not by calling the API directly', async () => {
    const store = TestBed.inject(CategoriesStore);
    await store.hydrate();

    await store.updateCategory(1, { activeFrom: '2020-01-01', activeUntil: '2023-06-30' });

    expect(categoriesRepository.update).toHaveBeenCalledWith(1, {
      activeFrom: '2020-01-01',
      activeUntil: '2023-06-30',
    });
    expect(store.categories()[0]).toMatchObject({
      activeFrom: '2020-01-01',
      activeUntil: '2023-06-30',
    });
  });

  it('leaves the window untouched across an archive/unarchive round trip', async () => {
    const store = TestBed.inject(CategoriesStore);
    await store.hydrate();
    await store.updateCategory(1, { activeFrom: '2020-01-01', activeUntil: '2023-06-30' });

    await store.archiveCategory(1);
    await store.unarchiveCategory(1);

    // Ended and archived are independent axes — neither operation may imply the other.
    expect(store.categories()[0]).toMatchObject({
      archived: false,
      activeFrom: '2020-01-01',
      activeUntil: '2023-06-30',
    });
  });

  it('clears a bound when it is set back to undefined', async () => {
    const store = TestBed.inject(CategoriesStore);
    await store.hydrate();
    await store.updateCategory(1, { activeUntil: '2023-06-30' });

    await store.updateCategory(1, { activeUntil: undefined });

    expect(store.categories()[0].activeUntil).toBeUndefined();
  });
});
