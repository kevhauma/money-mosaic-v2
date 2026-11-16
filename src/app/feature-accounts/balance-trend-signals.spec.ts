import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import {
  AccountsRepository,
  CategoriesRepository,
  TransactionsRepository,
  TransfersRepository,
  type Account,
  type Transaction,
} from '@/core/data-access';
import {
  AccountsStore,
  CategoriesStore,
  RangeStore,
  TransactionsStore,
  TransfersStore,
} from '@/core/state';
import { computeZoomWindow, pickGranularityForSpan } from '@/core/stats';
import { balanceTrendSignals, BALANCE_GRANULARITY } from './balance-trend-signals';
import { provideFakeApi } from '@/core/data-access/fake-api.testing';

const account = (overrides: Partial<Account> = {}): Account => ({
  id: 1,
  name: 'Checking',
  type: 'checking',
  currency: 'EUR',
  openingBalance: 1000,
  openingBalanceDate: '2026-01-01',
  color: '#3366ff',
  icon: 'wallet',
  archived: false,
  ...overrides,
});

const transaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 1,
  accountId: 1,
  bookingDate: '2026-01-15',
  amount: 100,
  currency: 'EUR',
  rawDescription: 'Deposit',
  fingerprint: 'fp',
  createdAt: '2026-01-15T00:00:00.000Z',
  ...overrides,
});

describe('balanceTrendSignals', () => {
  const accountsRepository = { getAll: vi.fn().mockResolvedValue([]) };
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

  it('buckets by day whatever the shared range is, and exposes no way to change that (TICKET-ACC-10)', () => {
    TestBed.runInInjectionContext(() => {
      const rangeStore = TestBed.inject(RangeStore);
      // A year-wide range is exactly where the retired `pickGranularityForSpan` seeding (TICKET-STAT-15)
      // used to open these charts on a coarser bucket, discarding every intra-bucket movement.
      rangeStore.setCustomRange('accounts', '2026-01-01', '2026-12-31');
      expect(pickGranularityForSpan('2026-01-01', '2026-12-31')).not.toBe('day');

      const trend = balanceTrendSignals(signal([account()]), 'accounts');

      expect(trend.granularity).toBe(BALANCE_GRANULARITY);
      expect(trend.granularity).toBe('day');
      expect(
        trend.series()[0]?.points.every((point) => /^\d{4}-\d{2}-\d{2}$/.test(point.bucketKey)),
      ).toBe(true);
    });
  });

  it("maps the shared range onto the series' own bucket keys for the zoom window", () => {
    TestBed.runInInjectionContext(() => {
      const rangeStore = TestBed.inject(RangeStore);
      const trend = balanceTrendSignals(signal([account()]), 'accounts');

      const expected = computeZoomWindow(
        trend.series()[0]?.points.map((point) => point.bucketKey) ?? [],
        rangeStore.from('accounts'),
        rangeStore.to('accounts'),
        trend.granularity,
      );
      expect(trend.zoomWindow()).toEqual(expected);
    });
  });

  it("scrubs from the range page it is given, not the Accounts page's (TICKET-ACC-14)", () => {
    TestBed.runInInjectionContext(() => {
      const rangeStore = TestBed.inject(RangeStore);
      rangeStore.setCustomRange('account-detail', '2026-02-01', '2026-02-28');
      const trend = balanceTrendSignals(signal([account()]), 'account-detail');
      const bucketKeys = trend.series()[0]?.points.map((point) => point.bucketKey) ?? [];

      expect(trend.zoomWindow()).toEqual(
        computeZoomWindow(bucketKeys, '2026-02-01', '2026-02-28', trend.granularity),
      );
      expect(trend.zoomWindow()).not.toEqual(
        computeZoomWindow(
          bucketKeys,
          rangeStore.from('accounts'),
          rangeStore.to('accounts'),
          trend.granularity,
        ),
      );
    });
  });

  it('gives a joint account’s series its full real balance, not its ownership-weighted stake (TICKET-ACC-07)', async () => {
    const jointAccount = account({
      id: 1,
      type: 'joint',
      name: 'Joint',
      ownershipShare: 0.5,
      openingBalance: 0,
    });
    accountsRepository.getAll.mockResolvedValue([jointAccount]);

    const groceries = transaction({ id: 1, accountId: 1, amount: -200, bookingDate: '2026-01-10' });
    transactionsRepository.getAll.mockResolvedValue([groceries]);

    await TestBed.inject(AccountsStore).hydrate();
    await TestBed.inject(TransactionsStore).hydrate();
    await TestBed.inject(TransfersStore).hydrate();
    await TestBed.inject(CategoriesStore).hydrate();

    TestBed.runInInjectionContext(() => {
      const trend = balanceTrendSignals(signal([jointAccount]), 'accounts');

      // The whole €200 left the account; the 0.5 ownership share belongs to net worth, not here.
      expect(trend.series()[0]?.points.at(-1)?.balance).toBe(-200);
    });
  });

  it('double-injection returns independent, correctly-scoped series for different account lists', () => {
    const accountA = account({ id: 1, openingBalance: 1000 });
    const accountB = account({ id: 2, openingBalance: 500 });
    accountsRepository.getAll.mockResolvedValue([accountA, accountB]);
    transactionsRepository.getAll.mockResolvedValue([]);

    TestBed.runInInjectionContext(() => {
      const trendA = balanceTrendSignals(signal([accountA]), 'accounts');
      const trendB = balanceTrendSignals(signal([accountA, accountB]), 'accounts');

      expect(trendA.series()).toHaveLength(1);
      expect(trendB.series()).toHaveLength(2);
    });
  });
});
