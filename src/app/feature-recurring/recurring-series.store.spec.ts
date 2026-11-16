import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import {
  AccountsRepository,
  CategoriesRepository,
  RecurringOverridesRepository,
  TransactionsRepository,
  type Account,
  type RecurringOverride,
  type Transaction,
} from '@/core/data-access';
import { AccountsStore, CategoriesStore, TransactionsStore } from '@/core/state';
import { provideFakeApi } from '@/core/data-access/fake-api.testing';
import { RecurringSeriesStore } from './recurring-series.store';

const checking: Account = {
  id: 1,
  name: 'Main account',
  type: 'checking',
  iban: 'NL01BANK0000000001',
  currency: 'EUR',
  openingBalance: 0,
  openingBalanceDate: '2020-01-01',
  color: '#111111',
  icon: 'wallet',
  archived: false,
};

/** A monthly series, last paid two days before `TODAY`, so detection reports it as active. */
const monthly = (firstId: number, counterpartyName: string, amount: number): Transaction[] =>
  ['2026-02-09', '2026-03-09', '2026-04-09', '2026-05-09'].map((bookingDate, index) => ({
    id: firstId + index,
    accountId: 1,
    bookingDate,
    amount,
    currency: 'EUR',
    rawDescription: 'Card payment',
    counterpartyName,
    fingerprint: `fp-${firstId + index}`,
    createdAt: `${bookingDate}T00:00:00.000Z`,
  }));

const TODAY = '2026-05-11T12:00:00.000Z';

describe('RecurringSeriesStore — one override per correction (TICKET-REC-15)', () => {
  let nextId: number;
  const repository = {
    getAll: vi.fn<() => Promise<RecurringOverride[]>>(),
    add: vi.fn<(override: RecurringOverride) => Promise<number>>(),
    remove: vi.fn<(id: number) => Promise<void>>(),
  };

  const setup = async (stored: RecurringOverride[] = []) => {
    nextId = 10;
    repository.getAll.mockReset().mockResolvedValue(stored);
    repository.add.mockReset().mockImplementation(() => Promise.resolve(nextId++));
    repository.remove.mockReset().mockResolvedValue(undefined);

    // The store snapshots `today` on first injection, and whether a series is detected at all
    // depends on it.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(TODAY));

    TestBed.configureTestingModule({
      providers: [
        ...provideFakeApi(),
        {
          provide: TransactionsRepository,
          useValue: {
            getAll: vi
              .fn()
              .mockResolvedValue([...monthly(1, 'Streamly', -12.99), ...monthly(100, 'Gym', -5)]),
          },
        },
        {
          provide: AccountsRepository,
          useValue: { getAll: vi.fn().mockResolvedValue([checking]) },
        },
        { provide: CategoriesRepository, useValue: { getAll: vi.fn().mockResolvedValue([]) } },
        { provide: RecurringOverridesRepository, useValue: repository },
      ],
    });

    await TestBed.inject(TransactionsStore).hydrate();
    await TestBed.inject(AccountsStore).hydrate();
    await TestBed.inject(CategoriesStore).hydrate();
    const store = TestBed.inject(RecurringSeriesStore);
    await store.hydrate();
    return store;
  };

  afterEach(() => {
    vi.useRealTimers();
  });

  const byLabel = (store: InstanceType<typeof RecurringSeriesStore>, label: string) => {
    const found = store.series().find((entry) => entry.label === label);
    if (!found) throw new Error(`no ${label} series detected`);
    return found;
  };

  it('a double-clicked dismissal sends one add and stores one override', async () => {
    const store = await setup();
    const streamly = byLabel(store, 'Streamly');

    await Promise.all([store.dismissSeries(streamly), store.dismissSeries(streamly)]);

    expect(repository.add).toHaveBeenCalledTimes(1);
    expect(store.dismissedSeries()).toHaveLength(1);
  });

  it('a double-clicked merge sends one add', async () => {
    const store = await setup();
    const streamly = byLabel(store, 'Streamly');
    const gym = byLabel(store, 'Gym');

    await Promise.all([store.mergeSeries(streamly, gym), store.mergeSeries(streamly, gym)]);

    expect(repository.add).toHaveBeenCalledTimes(1);
    expect(repository.add).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'merged',
        anchorTransactionId: 100,
        mergedIntoTransactionId: 1,
      }),
    );
  });

  it('one Restore after a double-clicked dismissal brings the series back', async () => {
    const store = await setup();
    const streamly = byLabel(store, 'Streamly');
    await Promise.all([store.dismissSeries(streamly), store.dismissSeries(streamly)]);
    expect(store.series().map((entry) => entry.label)).not.toContain('Streamly');

    await store.restoreOverride(store.dismissedSeries()[0].overrideId);

    expect(store.series().map((entry) => entry.label)).toContain('Streamly');
    expect(store.dismissedSeries()).toEqual([]);
  });

  it('dismissing a series that is already dismissed sends no request', async () => {
    const store = await setup([
      { id: 1, kind: 'dismissed', anchorTransactionId: 1, createdAt: TODAY },
    ]);
    const streamly = store.dismissedSeries()[0].series;

    await store.dismissSeries(streamly);

    expect(repository.add).not.toHaveBeenCalled();
  });

  it('a different correction on the same anchor is still recorded', async () => {
    const store = await setup();
    const streamly = byLabel(store, 'Streamly');
    const gym = byLabel(store, 'Gym');

    await Promise.all([store.dismissSeries(gym), store.mergeSeries(streamly, gym)]);

    expect(repository.add).toHaveBeenCalledTimes(2);
  });

  it('a failed save clears the in-flight mark, so the user can try again', async () => {
    const store = await setup();
    const streamly = byLabel(store, 'Streamly');
    repository.add.mockRejectedValueOnce(new Error('offline'));

    await expect(store.dismissSeries(streamly)).rejects.toThrow('offline');
    await store.dismissSeries(streamly);

    expect(repository.add).toHaveBeenCalledTimes(2);
    expect(store.dismissedSeries()).toHaveLength(1);
  });
});
