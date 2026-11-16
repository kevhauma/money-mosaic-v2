import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import {
  TransactionsRepository,
  TransfersRepository,
  type Transaction,
  type Transfer,
} from '@/core/data-access';
import { TransferLinkingService, TransferMatchingService } from '@/core/transfers';
import { TransactionsStore } from './transactions.store';
import { TransferSettingsStore } from './transfer-settings.store';
import { TransfersStore } from './transfers.store';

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

const transfer = (overrides: Partial<Transfer> = {}): Transfer => ({
  id: 1,
  fromTransactionId: 1,
  toTransactionId: 2,
  method: 'manual',
  confidence: 'manual',
  linkedAt: '2026-06-01T00:00:00.000Z',
  ...overrides,
});

describe('TransfersStore: link/unlink mirror transferId into TransactionsStore (TICKET-TEST-01)', () => {
  const transfersRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    getRejectedPairs: vi.fn().mockResolvedValue([]),
  };
  const transferLinkingService = { linkManually: vi.fn(), unlink: vi.fn() };
  const transferMatchingService = { runAndPersist: vi.fn().mockResolvedValue([]) };
  const transferSettingsStore = { matchWindowDays: () => 3, autoLinkMediumConfidence: () => true };
  const transactionsRepository = {
    getAll: vi.fn().mockResolvedValue([]),
    update: vi.fn().mockResolvedValue(1),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: TransfersRepository, useValue: transfersRepository },
        { provide: TransferLinkingService, useValue: transferLinkingService },
        { provide: TransferMatchingService, useValue: transferMatchingService },
        { provide: TransferSettingsStore, useValue: transferSettingsStore },
        { provide: TransactionsRepository, useValue: transactionsRepository },
      ],
    });
  });

  it('link adds the transfer entity and patches both transactions’ transferId', async () => {
    transactionsRepository.getAll.mockResolvedValue([
      transaction({ id: 1 }),
      transaction({ id: 2 }),
    ]);
    const transactionsStore = TestBed.inject(TransactionsStore);
    await transactionsStore.hydrate();

    const from = transaction({ id: 1 });
    const to = transaction({ id: 2 });
    const linked = transfer({ id: 42, fromTransactionId: 1, toTransactionId: 2 });
    transferLinkingService.linkManually.mockResolvedValue({
      transfer: linked,
      updatedTransactions: [
        { ...from, transferId: 42 },
        { ...to, transferId: 42 },
      ],
    });

    // TICKET-TRF-07: a rejection of this pair (in the other orientation) goes with the link;
    // an unrelated one stays.
    transfersRepository.getRejectedPairs.mockResolvedValueOnce([
      { id: 5, fromTransactionId: 2, toTransactionId: 1 },
      { id: 6, fromTransactionId: 1, toTransactionId: 3 },
    ]);
    const store = TestBed.inject(TransfersStore);
    await store.hydrate();
    await store.link(from, to);

    expect(store.transfers().some((t) => t.id === 42)).toBe(true);
    expect(store.rejectedPairs()).toEqual([{ id: 6, fromTransactionId: 1, toTransactionId: 3 }]);
    const byId = new Map(transactionsStore.transactions().map((t) => [t.id, t]));
    expect(byId.get(1)?.transferId).toBe(42);
    expect(byId.get(2)?.transferId).toBe(42);
  });

  it('link clears categoryId/categoryManual on both sides, mirroring the cleared category from the service (TICKET-TRF-01)', async () => {
    transactionsRepository.getAll.mockResolvedValue([
      transaction({ id: 1, categoryId: 7, categoryManual: true }),
      transaction({ id: 2, categoryId: 7 }),
    ]);
    const transactionsStore = TestBed.inject(TransactionsStore);
    await transactionsStore.hydrate();

    const from = transaction({ id: 1, categoryId: 7, categoryManual: true });
    const to = transaction({ id: 2, categoryId: 7 });
    const linked = transfer({ id: 42, fromTransactionId: 1, toTransactionId: 2 });
    transferLinkingService.linkManually.mockResolvedValue({
      transfer: linked,
      updatedTransactions: [
        { ...from, transferId: 42, categoryId: undefined, categoryManual: undefined },
        { ...to, transferId: 42, categoryId: undefined, categoryManual: undefined },
      ],
    });

    const store = TestBed.inject(TransfersStore);
    await store.link(from, to);

    const byId = new Map(transactionsStore.transactions().map((t) => [t.id, t]));
    expect(byId.get(1)?.categoryId).toBeUndefined();
    expect(byId.get(1)?.categoryManual).toBeUndefined();
    expect(byId.get(2)?.categoryId).toBeUndefined();
    expect(byId.get(2)?.categoryManual).toBeUndefined();
  });

  it('unlink clears transferId on both sides and removes the transfer entity', async () => {
    transactionsRepository.getAll.mockResolvedValue([
      transaction({ id: 1, transferId: 42 }),
      transaction({ id: 2, transferId: 42 }),
    ]);
    const transactionsStore = TestBed.inject(TransactionsStore);
    await transactionsStore.hydrate();
    transfersRepository.getAll.mockResolvedValue([
      transfer({ id: 42, fromTransactionId: 1, toTransactionId: 2 }),
    ]);
    const rejectedPair = { id: 5, fromTransactionId: 1, toTransactionId: 2 };
    transferLinkingService.unlink.mockResolvedValue({
      clearedAttributionOverrides: [],
      rejectedPair,
    });

    const store = TestBed.inject(TransfersStore);
    await store.hydrate();

    await store.unlink(42);

    expect(transferLinkingService.unlink).toHaveBeenCalledWith(expect.objectContaining({ id: 42 }));
    expect(store.transfers().some((t) => t.id === 42)).toBe(false);
    // TICKET-TRF-07: the rejection is mirrored so transfer review stops proposing the pair.
    expect(store.rejectedPairs()).toEqual([rejectedPair]);
    const byId = new Map(transactionsStore.transactions().map((t) => [t.id, t]));
    expect(byId.get(1)?.transferId).toBeUndefined();
    expect(byId.get(2)?.transferId).toBeUndefined();
  });

  it('unlink mirrors a cleared dangling reimbursementTransferId into TransactionsStore (TICKET-TXN-03)', async () => {
    transactionsRepository.getAll.mockResolvedValue([
      transaction({ id: 1, transferId: 42 }),
      transaction({ id: 2, transferId: 42 }),
      transaction({
        id: 5,
        attributionOverride: { mode: 'shared', jointAccountId: 1, reimbursementTransferId: 42 },
      }),
    ]);
    const transactionsStore = TestBed.inject(TransactionsStore);
    await transactionsStore.hydrate();
    transfersRepository.getAll.mockResolvedValue([
      transfer({ id: 42, fromTransactionId: 1, toTransactionId: 2 }),
    ]);
    transferLinkingService.unlink.mockResolvedValue({
      clearedAttributionOverrides: [
        { id: 5, attributionOverride: { mode: 'shared', jointAccountId: 1 } },
      ],
    });

    const store = TestBed.inject(TransfersStore);
    await store.hydrate();

    await store.unlink(42);

    const byId = new Map(transactionsStore.transactions().map((t) => [t.id, t]));
    expect(byId.get(5)?.attributionOverride).toEqual({ mode: 'shared', jointAccountId: 1 });
  });

  it('unlink is a safe no-op for an unknown transferId', async () => {
    const store = TestBed.inject(TransfersStore);
    await store.hydrate();

    await store.unlink(999);

    expect(transferLinkingService.unlink).not.toHaveBeenCalled();
  });

  it('runAutoLink patches every linked pair and returns the linked count', async () => {
    // Explicit, not inherited: TransfersStore now self-hydrates on injection (TICKET-PERF-07),
    // so its own mock must be set per-test rather than relying on whatever an earlier test in
    // this block last configured `transfersRepository.getAll` to resolve.
    transfersRepository.getAll.mockResolvedValue([]);
    transactionsRepository.getAll.mockResolvedValue([
      transaction({ id: 1, categoryId: 9 }),
      transaction({ id: 2, categoryId: 9, categoryManual: true }),
      transaction({ id: 3 }),
      transaction({ id: 4 }),
    ]);
    const transactionsStore = TestBed.inject(TransactionsStore);
    transferMatchingService.runAndPersist.mockResolvedValue([
      transfer({ id: 100, fromTransactionId: 1, toTransactionId: 2 }),
      transfer({ id: 101, fromTransactionId: 3, toTransactionId: 4 }),
    ]);

    const store = TestBed.inject(TransfersStore);
    const count = await store.runAutoLink();

    expect(transferMatchingService.runAndPersist).toHaveBeenCalledWith(3, true);
    expect(count).toBe(2);
    expect(store.transfers()).toHaveLength(2);
    const byId = new Map(transactionsStore.transactions().map((t) => [t.id, t]));
    expect(byId.get(1)?.transferId).toBe(100);
    expect(byId.get(2)?.transferId).toBe(100);
    expect(byId.get(3)?.transferId).toBe(101);
    expect(byId.get(4)?.transferId).toBe(101);
    // Auto-linking clears category (TICKET-TRF-01) — checked here alongside side 2, which had categoryManual set.
    expect(byId.get(1)?.categoryId).toBeUndefined();
    expect(byId.get(2)?.categoryId).toBeUndefined();
    expect(byId.get(2)?.categoryManual).toBeUndefined();
  });

  it('runAutoLink still mirrors correctly when TransactionsStore has not hydrated yet (TICKET-PERF-05)', async () => {
    // Explicit, not inherited — see the previous test's comment.
    transfersRepository.getAll.mockResolvedValue([]);
    // Nobody has called TransactionsStore.hydrate() yet — mirrors app bootstrap, where its
    // hydrate is kicked off without being awaited (CR-3.4).
    transactionsRepository.getAll.mockResolvedValue([
      transaction({ id: 1 }),
      transaction({ id: 2 }),
    ]);
    const transactionsStore = TestBed.inject(TransactionsStore);
    expect(transactionsStore.hydrated()).toBe(false);

    transferMatchingService.runAndPersist.mockResolvedValue([
      transfer({ id: 100, fromTransactionId: 1, toTransactionId: 2 }),
    ]);

    const store = TestBed.inject(TransfersStore);
    const count = await store.runAutoLink();

    expect(transactionsStore.hydrated()).toBe(true);
    expect(count).toBe(1);
    const byId = new Map(transactionsStore.transactions().map((t) => [t.id, t]));
    expect(byId.get(1)?.transferId).toBe(100);
    expect(byId.get(2)?.transferId).toBe(100);
  });
});

describe('TransfersStore: hydrate (TICKET-PERF-05)', () => {
  const transfersRepository = { getAll: vi.fn(), getRejectedPairs: vi.fn().mockResolvedValue([]) };
  const transferLinkingService = { linkManually: vi.fn(), unlink: vi.fn() };
  const transferMatchingService = { runAndPersist: vi.fn() };
  const transferSettingsStore = { matchWindowDays: () => 3, autoLinkMediumConfidence: () => true };
  const transactionsRepository = { getAll: vi.fn().mockResolvedValue([]) };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: TransfersRepository, useValue: transfersRepository },
        { provide: TransferLinkingService, useValue: transferLinkingService },
        { provide: TransferMatchingService, useValue: transferMatchingService },
        { provide: TransferSettingsStore, useValue: transferSettingsStore },
        { provide: TransactionsRepository, useValue: transactionsRepository },
      ],
    });
  });

  it('transitions hydrated false -> true once the fetch resolves', async () => {
    transfersRepository.getAll.mockResolvedValue([transfer({ id: 1 })]);
    const store = TestBed.inject(TransfersStore);
    expect(store.hydrated()).toBe(false);

    await store.hydrate();

    expect(store.hydrated()).toBe(true);
    expect(store.transfers()).toHaveLength(1);
  });

  it('is idempotent: concurrent and later calls all resolve without re-fetching', async () => {
    transfersRepository.getAll.mockResolvedValue([]);
    const store = TestBed.inject(TransfersStore);

    await Promise.all([store.hydrate(), store.hydrate()]);
    await store.hydrate();

    expect(transfersRepository.getAll).toHaveBeenCalledTimes(1);
  });

  it('force: true re-fetches even after a prior hydrate already resolved', async () => {
    transfersRepository.getAll
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([transfer({ id: 9 })]);
    const store = TestBed.inject(TransfersStore);

    await store.hydrate();
    expect(store.transfers()).toHaveLength(0);

    await store.hydrate({ force: true });

    expect(transfersRepository.getAll).toHaveBeenCalledTimes(2);
    expect(store.transfers().map((t) => t.id)).toEqual([9]);
  });
});
