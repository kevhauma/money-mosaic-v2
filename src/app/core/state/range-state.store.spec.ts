import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import type { Account, Transaction } from '@/core/data-access';
import { StoreResetService } from '@/core/store-reset';
import { AccountsStore } from './accounts.store';
import { AppSettingsStore } from './app-settings.store';
import { RangeStore } from './range-state.store';
import { TransactionsStore } from './transactions.store';
import { provideFakeApi, seedApi } from '@/core/data-access/fake-api.testing';

const account = (overrides: Partial<Account> = {}): Account => ({
  id: 1,
  name: 'Checking',
  type: 'checking',
  currency: 'EUR',
  openingBalance: 0,
  openingBalanceDate: '2020-01-05',
  color: '#000000',
  icon: 'wallet',
  archived: false,
  ...overrides,
});

const transaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 1,
  accountId: 1,
  bookingDate: '2021-06-01',
  amount: 100,
  currency: 'EUR',
  rawDescription: 'Deposit',
  fingerprint: 'fp',
  createdAt: '2021-06-01T00:00:00.000Z',
  ...overrides,
});

// Every case below runs against the `dashboard` page; the page argument is the only thing
// TICKET-UI-23 changed about these behaviours, and the isolation describe at the bottom is what
// proves the second page is a genuinely separate range rather than an alias of the first.
describe('RangeStore', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...provideFakeApi()],
    });
  });

  it('setPreset applies the preset range', () => {
    const rangeStore = TestBed.inject(RangeStore);

    rangeStore.setPreset('dashboard', 'this-year');

    expect(rangeStore.preset('dashboard')).toBe('this-year');
  });

  it('setCustomRange applies the custom preset and range', () => {
    const rangeStore = TestBed.inject(RangeStore);

    rangeStore.setCustomRange('dashboard', '2026-01-01', '2026-01-15');

    expect(rangeStore.preset('dashboard')).toBe('custom');
    expect(rangeStore.from('dashboard')).toBe('2026-01-01');
    expect(rangeStore.to('dashboard')).toBe('2026-01-15');
  });

  it('selectCustomPreset only flips the preset flag, leaving from/to untouched', () => {
    const rangeStore = TestBed.inject(RangeStore);
    rangeStore.setPreset('dashboard', 'this-quarter');
    const originalFrom = rangeStore.from('dashboard');
    const originalTo = rangeStore.to('dashboard');

    rangeStore.selectCustomPreset('dashboard');

    expect(rangeStore.preset('dashboard')).toBe('custom');
    expect(rangeStore.from('dashboard')).toBe(originalFrom);
    expect(rangeStore.to('dashboard')).toBe(originalTo);
  });

  it('shiftRange on a calendar-aligned preset shifts by its calendar unit and flips preset to custom', () => {
    const rangeStore = TestBed.inject(RangeStore);
    rangeStore.setPreset('dashboard', 'this-month');
    const originalFrom = rangeStore.from('dashboard');
    const originalTo = rangeStore.to('dashboard');

    rangeStore.shiftRange('dashboard', -1);

    expect(rangeStore.preset('dashboard')).toBe('custom');
    // "previous" on a calendar-aligned range steps back a whole month, recomputing that
    // month's real length rather than shifting by a fixed day-count.
    expect(rangeStore.from('dashboard')).not.toBe(originalFrom);
    expect(rangeStore.to('dashboard')).not.toBe(originalTo);
    expect(new Date(rangeStore.to('dashboard')).getTime()).toBeLessThan(
      new Date(originalFrom).getTime(),
    );
  });

  it('shiftRange on a rolling-window preset shifts by the current span length and flips preset to custom', () => {
    const rangeStore = TestBed.inject(RangeStore);
    rangeStore.setPreset('dashboard', 'last-30-days');
    const originalFrom = rangeStore.from('dashboard');
    const originalTo = rangeStore.to('dashboard');
    const dayMs = 24 * 60 * 60 * 1000;
    const spanDays = (new Date(originalTo).getTime() - new Date(originalFrom).getTime()) / dayMs;

    rangeStore.shiftRange('dashboard', 1);

    expect(rangeStore.preset('dashboard')).toBe('custom');
    // "next" moves the window forward so it picks up immediately where the old one ended.
    expect(new Date(rangeStore.from('dashboard')).getTime() - dayMs).toBe(
      new Date(originalTo).getTime(),
    );
    const shiftedSpanDays =
      (new Date(rangeStore.to('dashboard')).getTime() -
        new Date(rangeStore.from('dashboard')).getTime()) /
      dayMs;
    expect(shiftedSpanDays).toBe(spanDays);
  });

  it('shiftRange on an already-custom range shifts by its span length and keeps preset as custom', () => {
    const rangeStore = TestBed.inject(RangeStore);
    rangeStore.setCustomRange('dashboard', '2026-01-01', '2026-01-15');

    rangeStore.shiftRange('dashboard', -1);

    expect(rangeStore.preset('dashboard')).toBe('custom');
    expect(rangeStore.from('dashboard')).toBe('2025-12-17');
    expect(rangeStore.to('dashboard')).toBe('2025-12-31');
  });

  it('keeps landing on clean calendar-year boundaries across repeated "previous" clicks, even across a leap year (regression)', () => {
    const rangeStore = TestBed.inject(RangeStore);
    rangeStore.setPreset('dashboard', 'previous-year');
    const startYear = new Date(rangeStore.from('dashboard')).getUTCFullYear();

    // Three clicks flips preset to 'custom' after the first one, and is guaranteed to cross a
    // leap year (every span of 4 consecutive years contains one) — this is exactly the scenario
    // that used to drift onto e.g. 12/31 boundaries instead of clean Jan 1 - Dec 31 ones, because
    // once 'custom', the shift used to fall back to a fixed day-count instead of a calendar-unit.
    rangeStore.shiftRange('dashboard', -1);
    rangeStore.shiftRange('dashboard', -1);
    rangeStore.shiftRange('dashboard', -1);

    expect(rangeStore.preset('dashboard')).toBe('custom');
    expect(rangeStore.from('dashboard')).toBe(`${startYear - 3}-01-01`);
    expect(rangeStore.to('dashboard')).toBe(`${startYear - 3}-12-31`);
  });

  it('keeps landing on clean calendar-month boundaries across repeated "next" clicks', () => {
    const rangeStore = TestBed.inject(RangeStore);
    rangeStore.setPreset('dashboard', 'this-month');

    rangeStore.shiftRange('dashboard', 1);
    rangeStore.shiftRange('dashboard', 1);

    expect(rangeStore.preset('dashboard')).toBe('custom');
    const from = new Date(rangeStore.from('dashboard'));
    const to = new Date(rangeStore.to('dashboard'));
    // Still a clean 1st-of-month to last-of-month span, whatever month it landed on.
    expect(from.getUTCDate()).toBe(1);
    expect(to.getUTCDate()).toBe(
      new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth() + 1, 0)).getUTCDate(),
    );
  });

  it('shiftRange is a no-op while "this-year-so-far" or "all-time" is selected', () => {
    const rangeStore = TestBed.inject(RangeStore);
    rangeStore.setPreset('dashboard', 'this-year-so-far');
    const originalFrom = rangeStore.from('dashboard');
    const originalTo = rangeStore.to('dashboard');

    rangeStore.shiftRange('dashboard', -1);

    expect(rangeStore.preset('dashboard')).toBe('this-year-so-far');
    expect(rangeStore.from('dashboard')).toBe(originalFrom);
    expect(rangeStore.to('dashboard')).toBe(originalTo);
  });
});

describe('RangeStore: one range per page (TICKET-UI-23)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...provideFakeApi()],
    });
  });

  it('every range-owning page starts on this-month', () => {
    const rangeStore = TestBed.inject(RangeStore);

    expect(rangeStore.preset('dashboard')).toBe('this-month');
    expect(rangeStore.preset('accounts')).toBe('this-month');
    expect(rangeStore.preset('explore')).toBe('this-month');
    expect(rangeStore.from('dashboard')).toBe(rangeStore.from('accounts'));
    expect(rangeStore.to('dashboard')).toBe(rangeStore.to('accounts'));
    expect(rangeStore.from('dashboard')).toBe(rangeStore.from('explore'));
    expect(rangeStore.to('dashboard')).toBe(rangeStore.to('explore'));
  });

  it('setting the Explore range leaves the Dashboard range untouched, and vice versa (TICKET-EXP-01)', () => {
    const rangeStore = TestBed.inject(RangeStore);
    const dashboardFrom = rangeStore.from('dashboard');

    rangeStore.setCustomRange('explore', '2023-05-01', '2023-05-31');

    expect(rangeStore.preset('explore')).toBe('custom');
    expect(rangeStore.from('explore')).toBe('2023-05-01');
    expect(rangeStore.preset('dashboard')).toBe('this-month');
    expect(rangeStore.from('dashboard')).toBe(dashboardFrom);

    rangeStore.setPreset('dashboard', 'previous-year');

    expect(rangeStore.from('explore')).toBe('2023-05-01');
    expect(rangeStore.to('explore')).toBe('2023-05-31');
  });

  it('setting the Dashboard range leaves the Accounts range untouched', () => {
    const rangeStore = TestBed.inject(RangeStore);
    const accountsFrom = rangeStore.from('accounts');
    const accountsTo = rangeStore.to('accounts');

    rangeStore.setPreset('dashboard', 'previous-year');

    expect(rangeStore.preset('dashboard')).toBe('previous-year');
    expect(rangeStore.preset('accounts')).toBe('this-month');
    expect(rangeStore.from('accounts')).toBe(accountsFrom);
    expect(rangeStore.to('accounts')).toBe(accountsTo);
  });

  it('setting the Accounts range leaves the Dashboard range untouched', () => {
    const rangeStore = TestBed.inject(RangeStore);
    const dashboardFrom = rangeStore.from('dashboard');
    const dashboardTo = rangeStore.to('dashboard');

    rangeStore.setCustomRange('accounts', '2024-02-01', '2024-02-29');

    expect(rangeStore.preset('accounts')).toBe('custom');
    expect(rangeStore.from('accounts')).toBe('2024-02-01');
    expect(rangeStore.preset('dashboard')).toBe('this-month');
    expect(rangeStore.from('dashboard')).toBe(dashboardFrom);
    expect(rangeStore.to('dashboard')).toBe(dashboardTo);
  });

  it('shifting one page never shifts the other', () => {
    const rangeStore = TestBed.inject(RangeStore);
    const dashboardFrom = rangeStore.from('dashboard');

    rangeStore.shiftRange('accounts', -1);

    expect(rangeStore.preset('accounts')).toBe('custom');
    expect(rangeStore.from('accounts')).not.toBe(dashboardFrom);
    expect(rangeStore.from('dashboard')).toBe(dashboardFrom);
  });

  it('the account-detail range is its own: setting it moves no other page, and no other page moves it (TICKET-ACC-14)', () => {
    const rangeStore = TestBed.inject(RangeStore);
    const defaultFrom = rangeStore.from('dashboard');

    expect(rangeStore.preset('account-detail')).toBe('this-month');
    expect(rangeStore.from('account-detail')).toBe(defaultFrom);

    rangeStore.setCustomRange('account-detail', '2025-01-01', '2025-03-31');

    expect(rangeStore.from('account-detail')).toBe('2025-01-01');
    for (const page of ['dashboard', 'accounts', 'explore'] as const) {
      expect(rangeStore.preset(page)).toBe('this-month');
      expect(rangeStore.from(page)).toBe(defaultFrom);
    }

    rangeStore.setPreset('dashboard', 'previous-year');
    rangeStore.setCustomRange('accounts', '2024-02-01', '2024-02-29');
    rangeStore.shiftRange('explore', -1);

    expect(rangeStore.from('account-detail')).toBe('2025-01-01');
    expect(rangeStore.to('account-detail')).toBe('2025-03-31');
  });

  it('all-time is per page: picking it on one page leaves the others on their own range', async () => {
    seedApi('/api/accounts', [account({ openingBalanceDate: '2015-03-01' })]);
    const rangeStore = TestBed.inject(RangeStore);
    await TestBed.inject(AccountsStore).hydrate();

    rangeStore.setPreset('accounts', 'all-time');

    expect(rangeStore.preset('accounts')).toBe('all-time');
    expect(rangeStore.from('accounts')).toBe('2015-03-01');
    expect(rangeStore.preset('dashboard')).toBe('this-month');
    expect(rangeStore.from('dashboard')).not.toBe('2015-03-01');
  });
});

describe('RangeStore: all-time follows the data and the date (TICKET-STAT-53)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...provideFakeApi()],
    });
    seedApi('/api/accounts', [account({ openingBalanceDate: '2020-01-05' })]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const hydrated = async (): Promise<InstanceType<typeof RangeStore>> => {
    const rangeStore = TestBed.inject(RangeStore);
    await TestBed.inject(AccountsStore).hydrate();
    await TestBed.inject(TransactionsStore).hydrate();
    return rangeStore;
  };

  it('widens to a transaction older than the history it was picked over, without re-picking', async () => {
    const rangeStore = await hydrated();
    rangeStore.setPreset('dashboard', 'all-time');
    expect(rangeStore.from('dashboard')).toBe('2020-01-05');

    TestBed.inject(TransactionsStore).addMany([transaction({ bookingDate: '2018-06-01' })]);

    expect(rangeStore.from('dashboard')).toBe('2018-06-01');
    expect(rangeStore.fromExpr('dashboard')).toBe('2018-06-01');
  });

  it('ends on today as the days pass', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-14T12:00:00Z'));
    const rangeStore = await hydrated();
    rangeStore.setPreset('dashboard', 'all-time');
    expect(rangeStore.to('dashboard')).toBe('2026-11-14');

    vi.setSystemTime(new Date('2026-11-16T12:00:00Z'));

    expect(rangeStore.to('dashboard')).toBe('2026-11-16');
    expect(rangeStore.toExpr('dashboard')).toBe('2026-11-16');
  });

  it('picked before the stores hydrate, resolves to the real history once they do', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-14T12:00:00Z'));
    const rangeStore = TestBed.inject(RangeStore);

    rangeStore.setPreset('dashboard', 'all-time');
    rangeStore.from('dashboard'); // the first read is what injects, and so hydrates, the stores
    await TestBed.inject(AccountsStore).hydrate();
    await TestBed.inject(TransactionsStore).hydrate();

    expect(rangeStore.from('dashboard')).toBe('2020-01-05');
    expect(rangeStore.to('dashboard')).toBe('2026-11-14');
  });

  it('switching to Custom keeps the range all-time resolved to, as editable dates', async () => {
    const rangeStore = await hydrated();
    rangeStore.setPreset('dashboard', 'all-time');
    const to = rangeStore.to('dashboard');

    rangeStore.selectCustomPreset('dashboard');

    expect(rangeStore.preset('dashboard')).toBe('custom');
    expect(rangeStore.from('dashboard')).toBe('2020-01-05');
    expect(rangeStore.to('dashboard')).toBe(to);
  });

  it('registers for the sign-out wipe, which puts every page back on its default range', async () => {
    const rangeStore = await hydrated();
    const defaultFrom = rangeStore.from('dashboard');
    rangeStore.setPreset('dashboard', 'all-time');
    rangeStore.setCustomRange('explore', '2019-03-01', '2019-03-31');
    rangeStore.setPreset('accounts', 'previous-year');

    const storeReset = TestBed.inject(StoreResetService);
    expect(storeReset.registeredStoreNames()).toContain('RangeStore');
    storeReset.resetAll();

    for (const page of ['dashboard', 'accounts', 'account-detail', 'explore'] as const) {
      expect(rangeStore.preset(page)).toBe('this-month');
      expect(rangeStore.from(page)).toBe(defaultFrom);
    }
  });
});

describe('RangeStore: expression-backed state (TICKET-STAT-36)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...provideFakeApi()],
    });
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('re-resolves a relative custom range against today on every read, not just when set', () => {
    const rangeStore = TestBed.inject(RangeStore);

    vi.setSystemTime(new Date('2026-07-01T00:00:00Z'));
    rangeStore.setCustomRange('dashboard', 'now-30d', 'now');
    expect(rangeStore.preset('dashboard')).toBe('custom');
    expect(rangeStore.to('dashboard')).toBe('2026-07-01');
    expect(rangeStore.from('dashboard')).toBe('2026-06-01');

    // No re-trigger in between — reading on a later "today" alone must move the window.
    vi.setSystemTime(new Date('2026-08-15T00:00:00Z'));
    expect(rangeStore.to('dashboard')).toBe('2026-08-15');
    expect(rangeStore.from('dashboard')).toBe('2026-07-16');
  });

  it('a named preset also re-resolves fresh against today, fixing the stale-store bug', () => {
    const rangeStore = TestBed.inject(RangeStore);

    vi.setSystemTime(new Date('2026-07-31T00:00:00Z'));
    rangeStore.setPreset('dashboard', 'this-month');
    expect(rangeStore.to('dashboard')).toBe('2026-07-31');

    // Advancing past midnight with no re-trigger used to leave July's boundaries in place.
    vi.setSystemTime(new Date('2026-08-01T00:00:00Z'));
    expect(rangeStore.from('dashboard')).toBe('2026-08-01');
    expect(rangeStore.to('dashboard')).toBe('2026-08-31');
  });

  it('"this month" at local 1 November 00:30 (Brussels) is November, not October (TICKET-SOLID-08)', () => {
    const rangeStore = TestBed.inject(RangeStore);

    // 2026-10-31T23:30Z — still October in UTC; src/test-setup.ts pins TZ=Europe/Brussels.
    vi.setSystemTime(new Date(2026, 10, 1, 0, 30));
    rangeStore.setPreset('dashboard', 'this-month');

    expect(rangeStore.from('dashboard')).toBe('2026-11-01');
    expect(rangeStore.to('dashboard')).toBe('2026-11-30');
  });

  it('an absolute custom range is unaffected by the injected "today"', () => {
    const rangeStore = TestBed.inject(RangeStore);
    rangeStore.setCustomRange('dashboard', '2026-01-01', '2026-01-15');

    vi.setSystemTime(new Date('2026-09-01T00:00:00Z'));

    expect(rangeStore.from('dashboard')).toBe('2026-01-01');
    expect(rangeStore.to('dashboard')).toBe('2026-01-15');
  });

  it('three "previous" clicks from previous-fiscal-year (April start) keep whole April–March years across 29 Feb 2024 (TICKET-STAT-49)', async () => {
    const rangeStore = TestBed.inject(RangeStore);
    vi.setSystemTime(new Date('2026-11-15T12:00:00Z'));
    await TestBed.inject(AppSettingsStore).setFiscalYearStartMonth(4);
    rangeStore.setPreset('dashboard', 'previous-fiscal-year');
    expect(rangeStore.from('dashboard')).toBe('2025-04-01');
    expect(rangeStore.to('dashboard')).toBe('2026-03-31');

    const landed = [1, 2, 3].map(() => {
      rangeStore.shiftRange('dashboard', -1);
      return [rangeStore.from('dashboard'), rangeStore.to('dashboard')];
    });

    expect(landed).toEqual([
      ['2024-04-01', '2025-03-31'],
      ['2023-04-01', '2024-03-31'],
      ['2022-04-01', '2023-03-31'],
    ]);
  });

  it('shiftRange on a relative custom range resolves it to absolute before shifting', () => {
    const rangeStore = TestBed.inject(RangeStore);
    vi.setSystemTime(new Date('2026-07-15T00:00:00Z'));
    rangeStore.setCustomRange('dashboard', 'now-6d', 'now');
    expect(rangeStore.from('dashboard')).toBe('2026-07-09');
    expect(rangeStore.to('dashboard')).toBe('2026-07-15');

    rangeStore.shiftRange('dashboard', -1);

    expect(rangeStore.preset('dashboard')).toBe('custom');
    expect(rangeStore.from('dashboard')).toBe('2026-07-02');
    expect(rangeStore.to('dashboard')).toBe('2026-07-08');

    // Advancing "today" afterwards must not move the now-absolute shifted window.
    vi.setSystemTime(new Date('2026-09-01T00:00:00Z'));
    expect(rangeStore.from('dashboard')).toBe('2026-07-02');
    expect(rangeStore.to('dashboard')).toBe('2026-07-08');
  });
});
