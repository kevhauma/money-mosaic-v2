import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import {
  AccountsRepository,
  AppSettingsRepository,
  CategoriesRepository,
  LoansRepository,
  TransactionsRepository,
  TransfersRepository,
  type Transaction,
} from '@/core/data-access';
import { TransactionsStore } from '@/core/state';
import { fakeUiPreferences } from '@/core/ui-preferences/ui-preferences.testing';
import { withCleanFormatSettings } from '@/shared/utils/format-settings.testing';
import { WrappedPageComponent } from './wrapped-page.component';

const transaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 1,
  accountId: 1,
  bookingDate: '2025-06-12',
  amount: -50,
  currency: 'EUR',
  rawDescription: 'Bakery 0612',
  counterpartyName: 'Bakery',
  fingerprint: 'fp-1',
  createdAt: '2025-06-12T00:00:00.000Z',
  ...overrides,
});

const YEAR_2025 = [
  transaction({ id: 1, bookingDate: '2025-06-12', amount: 2000, counterpartyName: 'Employer' }),
  transaction({ id: 2, bookingDate: '2025-06-14', amount: -50 }),
  transaction({ id: 3, bookingDate: '2025-07-02', amount: -80 }),
];

type Setup = { transactions: Transaction[]; today: string; privacyMode?: boolean };

/**
 * Every store the page reads self-hydrates on first injection (TICKET-PERF-07), so each repository
 * is faked *before* the component exists.
 */
const createFixture = async ({
  transactions,
  today,
  privacyMode = false,
}: Setup): Promise<{
  fixture: ComponentFixture<WrappedPageComponent>;
  setWrappedLastViewed: ReturnType<typeof fakeUiPreferences>['repository']['setWrappedLastViewed'];
}> => {
  vi.setSystemTime(new Date(`${today}T12:00:00Z`));
  const uiPreferences = fakeUiPreferences();
  const empty = { getAll: vi.fn().mockResolvedValue([]) };
  await TestBed.configureTestingModule({
    imports: [WrappedPageComponent],
    providers: [
      provideRouter([]),
      {
        provide: TransactionsRepository,
        useValue: { getAll: vi.fn().mockResolvedValue(transactions) },
      },
      { provide: AccountsRepository, useValue: empty },
      { provide: CategoriesRepository, useValue: empty },
      { provide: LoansRepository, useValue: empty },
      {
        provide: TransfersRepository,
        useValue: { ...empty, getRejectedPairs: vi.fn().mockResolvedValue([]) },
      },
      {
        provide: AppSettingsRepository,
        useValue: {
          get: vi.fn().mockResolvedValue({ id: 1, privacyMode }),
          setPrivacyMode: vi.fn(),
        },
      },
      ...uiPreferences.providers,
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(WrappedPageComponent);
  await TestBed.inject(TransactionsStore).hydrate();
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, setWrappedLastViewed: uiPreferences.repository.setWrappedLastViewed };
};

const host = (fixture: ComponentFixture<WrappedPageComponent>): HTMLElement =>
  fixture.nativeElement as HTMLElement;
const liveRegion = (fixture: ComponentFixture<WrappedPageComponent>): HTMLElement =>
  host(fixture).querySelector('section[aria-live="polite"]') as HTMLElement;
const button = (fixture: ComponentFixture<WrappedPageComponent>, text: string): HTMLButtonElement =>
  [...host(fixture).querySelectorAll('button')].find(
    (element) => element.textContent?.trim() === text,
  ) as HTMLButtonElement;
const press = (fixture: ComponentFixture<WrappedPageComponent>, key: string): void => {
  document.dispatchEvent(new KeyboardEvent('keydown', { key }));
  fixture.detectChanges();
};
const currentTitle = (fixture: ComponentFixture<WrappedPageComponent>): string =>
  liveRegion(fixture).querySelector('h2')?.textContent?.trim() ?? '';

describe('WrappedPageComponent (TICKET-WRAP-02)', () => {
  withCleanFormatSettings();

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('stamps today as wrappedLastViewed through UiPreferencesService when the page opens', async () => {
    const { setWrappedLastViewed } = await createFixture({
      transactions: YEAR_2025,
      today: '2026-03-10',
    });

    expect(setWrappedLastViewed).toHaveBeenCalledExactlyOnceWith('2026-03-10');
  });

  it('shows the empty state with a link to Import when the wrapped year has no data', async () => {
    const { fixture, setWrappedLastViewed } = await createFixture({
      transactions: [transaction({ bookingDate: '2026-02-01' })],
      today: '2026-03-10',
    });

    expect(host(fixture).querySelector('mm-empty-state')?.textContent).toContain(
      'Nothing to wrap for 2025 yet',
    );
    expect(host(fixture).querySelector('a[href="/import"]')).not.toBeNull();
    expect(liveRegion(fixture)).toBeNull();
    expect(setWrappedLastViewed).toHaveBeenCalledOnce();
  });

  it('walks only the visible cards with Next/Back, announcing each one, and never advances on its own', async () => {
    // No accounts, loans, categories or prior year: net worth, loans, top categories and
    // vs. last year are hidden — five cards remain.
    const { fixture } = await createFixture({ transactions: YEAR_2025, today: '2026-03-10' });

    expect(currentTitle(fixture)).toBe('Your year');
    expect(liveRegion(fixture).textContent).toContain('Card 1 of 5');
    expect(button(fixture, 'Back').disabled).toBe(true);
    expect(button(fixture, 'Back').getAttribute('aria-label')).toBe('Previous card');
    expect(button(fixture, 'Next').getAttribute('aria-label')).toBe('Next card');

    await fixture.whenStable();
    fixture.detectChanges();
    expect(currentTitle(fixture)).toBe('Your year');

    const titles = [currentTitle(fixture)];
    for (let step = 0; step < 4; step++) {
      button(fixture, 'Next').click();
      fixture.detectChanges();
      titles.push(currentTitle(fixture));
    }
    expect(titles).toEqual([
      'Your year',
      'Money in vs. out',
      'Biggest expense',
      'Top merchant',
      'Busiest and quietest month',
    ]);

    button(fixture, 'Back').click();
    fixture.detectChanges();
    expect(currentTitle(fixture)).toBe('Top merchant');
    expect(liveRegion(fixture).textContent).toContain('Card 4 of 5');
  });

  it('moves one card per ←/→ key press', async () => {
    const { fixture } = await createFixture({ transactions: YEAR_2025, today: '2026-03-10' });

    press(fixture, 'ArrowRight');
    expect(currentTitle(fixture)).toBe('Money in vs. out');
    press(fixture, 'ArrowRight');
    expect(currentTitle(fixture)).toBe('Biggest expense');
    press(fixture, 'ArrowLeft');
    expect(currentTitle(fixture)).toBe('Money in vs. out');
    press(fixture, 'ArrowLeft');
    press(fixture, 'ArrowLeft');
    expect(currentTitle(fixture)).toBe('Your year');
  });

  it('"Skip to summary" jumps from any card to every visible card at once', async () => {
    const { fixture } = await createFixture({ transactions: YEAR_2025, today: '2026-03-10' });

    button(fixture, 'Next').click();
    fixture.detectChanges();
    button(fixture, 'Skip to summary').click();
    fixture.detectChanges();

    expect(currentTitle(fixture)).toBe('Summary');
    expect(liveRegion(fixture).querySelectorAll('mm-paper')).toHaveLength(5);
    expect(button(fixture, 'Next').disabled).toBe(true);
    expect(button(fixture, 'Skip to summary')).toBeDefined();

    // Next past the last card lands on the same summary.
    button(fixture, 'Back').click();
    fixture.detectChanges();
    button(fixture, 'Next').click();
    fixture.detectChanges();
    expect(currentTitle(fixture)).toBe('Summary');
  });

  it('fades a card in only under motion-safe, so reduced motion gets no animation', async () => {
    const { fixture } = await createFixture({ transactions: YEAR_2025, today: '2026-03-10' });
    const card = liveRegion(fixture).querySelector('mm-paper .card') as HTMLElement;

    expect(card.className).toContain('motion-safe:transition-opacity');
    expect(card.className).toContain('starting:opacity-0');
    expect(card.className.split(' ')).not.toContain('transition-opacity');
  });

  it('blurs every amount under privacy mode, and no percentage, count or name', async () => {
    const { fixture } = await createFixture({
      transactions: YEAR_2025,
      today: '2026-03-10',
      privacyMode: true,
    });
    button(fixture, 'Skip to summary').click();
    fixture.detectChanges();

    const blurred = [...liveRegion(fixture).querySelectorAll('.mm-privacy-blurred')].map(
      (element) => element.textContent?.trim() ?? '',
    );
    // Money: income, expenses, net · biggest expense · merchant total · busiest + quietest month.
    expect(blurred).toHaveLength(7);
    expect(blurred.every((text) => text.includes('€'))).toBe(true);

    const text = liveRegion(fixture).textContent ?? '';
    for (const visible of ['3', 'Bakery', '0%']) expect(text).toContain(visible);
    expect(blurred.some((value) => value.includes('Bakery') || value.includes('%'))).toBe(false);
  });

  it('notes a mid-year start as "Based on data from …"', async () => {
    const { fixture } = await createFixture({ transactions: YEAR_2025, today: '2026-03-10' });

    expect(host(fixture).textContent).toContain('Based on data from 12 Jun 2025');
    expect(host(fixture).textContent).not.toContain('so far');
  });

  it('labels the December edition "so far — until …"', async () => {
    const { fixture } = await createFixture({
      transactions: [transaction({ bookingDate: '2026-01-05' })],
      today: '2026-12-22',
    });

    expect(host(fixture).querySelector('mm-page-header')?.textContent).toContain('2026 wrapped');
    expect(host(fixture).textContent).toContain('2026 so far — until 22 Dec 2026');
    expect(host(fixture).textContent).not.toContain('Based on data from');
  });
});
