import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { TransactionsRepository, type Transaction } from '@/core/data-access';
import { TransactionsStore } from '@/core/state';
import { UiPreferencesService } from '@/core/ui-preferences';
import { fakeUiPreferences } from '@/core/ui-preferences/ui-preferences.testing';
import { WrappedBannerComponent } from './wrapped-banner.component';

const transaction = (bookingDate: string): Transaction => ({
  id: Number(bookingDate.replaceAll('-', '')),
  accountId: 1,
  bookingDate,
  amount: -50,
  currency: 'EUR',
  rawDescription: 'Bakery',
  fingerprint: `fp-${bookingDate}`,
  createdAt: `${bookingDate}T00:00:00.000Z`,
});

/** One booking in each year the specs wrap, so "has data" holds unless a test says otherwise. */
const BOTH_YEARS = [transaction('2025-06-12'), transaction('2026-06-12')];

type Setup = { today: string; wrappedLastViewed?: string; transactions?: Transaction[] };

/**
 * `TransactionsStore` self-hydrates on first injection (TICKET-PERF-07), so its repository is faked
 * first; `wrappedLastViewed` is the account's `uiPreferences` row (TICKET-WRAP-04).
 */
const createFixture = async ({
  today,
  wrappedLastViewed,
  transactions = BOTH_YEARS,
}: Setup): Promise<{
  fixture: ComponentFixture<WrappedBannerComponent>;
  setWrappedLastViewed: ReturnType<typeof fakeUiPreferences>['repository']['setWrappedLastViewed'];
}> => {
  vi.setSystemTime(new Date(`${today}T12:00:00Z`));
  const uiPreferences = fakeUiPreferences({ wrappedLastViewed });
  await TestBed.configureTestingModule({
    imports: [WrappedBannerComponent],
    providers: [
      provideRouter([]),
      {
        provide: TransactionsRepository,
        useValue: { getAll: vi.fn().mockResolvedValue(transactions) },
      },
      ...uiPreferences.providers,
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(WrappedBannerComponent);
  await TestBed.inject(TransactionsStore).hydrate();
  await TestBed.inject(UiPreferencesService).restore();
  fixture.detectChanges();
  return { fixture, setWrappedLastViewed: uiPreferences.repository.setWrappedLastViewed };
};

const link = (fixture: ComponentFixture<WrappedBannerComponent>): HTMLAnchorElement | null =>
  (fixture.nativeElement as HTMLElement).querySelector('a[href="/wrapped"]');
const dismissButton = (fixture: ComponentFixture<WrappedBannerComponent>): HTMLButtonElement =>
  (fixture.nativeElement as HTMLElement).querySelector(
    'button[aria-label="Dismiss the year wrapped banner"]',
  ) as HTMLButtonElement;

describe('WrappedBannerComponent (TICKET-WRAP-03)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ['2026-12-01', true],
    ['2026-12-31', true],
    ['2026-01-01', true],
    ['2026-02-28', true],
    ['2026-03-01', false],
    ['2026-07-15', false],
    ['2026-11-30', false],
  ])('on %s the banner shows: %s', async (today, shown) => {
    const { fixture } = await createFixture({ today });

    expect(link(fixture) !== null).toBe(shown);
  });

  it('calls the December edition a preview of the year so far', async () => {
    const { fixture } = await createFixture({ today: '2026-12-05' });

    expect(link(fixture)?.textContent?.trim()).toBe('Your 2026 so far is wrapped →');
  });

  it('names the finished previous year in the January edition', async () => {
    const { fixture } = await createFixture({ today: '2026-02-10' });

    expect(link(fixture)?.textContent?.trim()).toBe('Your 2025 is wrapped →');
  });

  it('stays hidden once this edition has been viewed', async () => {
    const { fixture } = await createFixture({
      today: '2026-12-20',
      wrappedLastViewed: '2026-12-02',
    });

    expect(link(fixture)).toBeNull();
  });

  it('comes back for the January edition after a December view', async () => {
    const { fixture } = await createFixture({
      today: '2026-01-05',
      wrappedLastViewed: '2025-12-10',
    });

    expect(link(fixture)).not.toBeNull();
  });

  it('stays hidden when the wrapped year has no transactions', async () => {
    const { fixture } = await createFixture({
      today: '2026-01-05',
      transactions: [transaction('2026-01-02')],
    });

    expect(link(fixture)).toBeNull();
  });

  it('is two native, keyboard-reachable controls, and the ✕ carries an accessible label', async () => {
    const { fixture } = await createFixture({ today: '2026-12-05' });

    expect(link(fixture)?.tagName).toBe('A');
    expect(dismissButton(fixture).tagName).toBe('BUTTON');
  });

  it('✕ stamps today as wrappedLastViewed through UiPreferencesService and hides the banner', async () => {
    const { fixture, setWrappedLastViewed } = await createFixture({ today: '2026-12-05' });

    dismissButton(fixture).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(setWrappedLastViewed).toHaveBeenCalledExactlyOnceWith('2026-12-05');
    expect(link(fixture)).toBeNull();
  });
});
