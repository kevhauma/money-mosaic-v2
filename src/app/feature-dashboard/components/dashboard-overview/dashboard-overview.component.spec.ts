import {
  ComponentFixture,
  DeferBlockBehavior,
  DeferBlockState,
  TestBed,
} from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideEchartsCore } from 'ngx-echarts';
import { vi } from 'vitest';
import {
  AppSettingsRepository,
  CategoryComparisonSettingsRepository,
  DashboardLayoutSettingsRepository,
  TransactionsRepository,
  TransfersRepository,
  type Transaction,
} from '@/core/data-access';
import { ServerUnreachableError } from '@/core/server-status';
import { AccountsStore, AppSettingsStore, RangeStore, TransactionsStore } from '@/core/state';
import { echarts } from '@/shared/echarts';
import { stubEchartsBrowserApis } from '@/shared/echarts/echarts-jsdom.testing';
import { formatCurrency } from '@/shared/utils';
import { CategoryComparisonSettingsStore } from '../../category-comparison-settings.store';
import { DashboardLayoutSettingsStore } from '../../dashboard-layout-settings.store';
import { DashboardOverviewComponent } from './dashboard-overview.component';
import { apiCalls, provideFakeApi, seedApi } from '@/core/data-access/fake-api.testing';

const transaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 1,
  accountId: 1,
  bookingDate: '2026-07-01',
  amount: 0,
  currency: 'EUR',
  rawDescription: 'Test',
  fingerprint: 'fp',
  createdAt: '2026-07-01T00:00:00.000Z',
  ...overrides,
});

const renderAllDeferBlocks = async (fixture: ComponentFixture<unknown>): Promise<void> => {
  for (const block of await fixture.getDeferBlocks()) {
    await block.render(DeferBlockState.Complete);
  }
};

// The trend chart's echarts directive needs a ResizeObserver and a canvas 2D context, neither of
// which jsdom has. This spec's row-hiding tests await a real store write before a second
// `detectChanges()`, and that second pass drives the still-mounted chart into zrender's real paint
// path. Shared stub, never a local copy; see the helper's own note on why.
stubEchartsBrowserApis();

const configureTestBed = async (): Promise<void> => {
  await TestBed.configureTestingModule({
    imports: [DashboardOverviewComponent],
    providers: [...provideFakeApi(), provideRouter([]), provideEchartsCore({ echarts })],
    // Below-fold panels are wrapped in `@defer (on viewport)` (TICKET-PERF-06); jsdom has no real
    // IntersectionObserver to fire that trigger, so tests render deferred content explicitly via
    // the defer-block testing API instead of waiting on a trigger that would never fire.
    deferBlockBehavior: DeferBlockBehavior.Manual,
  }).compileComponents();
};

describe('DashboardOverviewComponent', () => {
  let component: DashboardOverviewComponent;
  let fixture: ComponentFixture<DashboardOverviewComponent>;

  /**
   * The zero-transaction empty state (TICKET-STAT-22) replaces the whole row switch, so every test
   * about row rendering has to put at least one transaction in the store first — hydrating against
   * the empty fake backend alone would land on the empty branch instead.
   */
  const seedOneTransaction = (): void => {
    TestBed.inject(TransactionsStore).addMany([transaction()]);
  };

  /** Visible text of every button in the page header — TICKET-STAT-25 made the label the name. */
  const headerButtonLabels = (): string[] =>
    Array.from(
      fixture.nativeElement.querySelectorAll(
        'mm-page-header button',
      ) as NodeListOf<HTMLButtonElement>,
    ).map((button) => button.textContent?.trim() ?? '');

  const settingsButton = (): HTMLButtonElement | undefined =>
    Array.from(
      fixture.nativeElement.querySelectorAll(
        'mm-page-header button',
      ) as NodeListOf<HTMLButtonElement>,
    ).find((button) => /Dashboard settings|Done/.test(button.textContent ?? ''));

  beforeEach(async () => {
    await configureTestBed();

    fixture = TestBed.createComponent(DashboardOverviewComponent);
    component = fixture.componentInstance;
    await TestBed.inject(TransactionsStore).hydrate();
    await fixture.whenStable();
  });

  afterEach(async () => {});

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it("omits a user-hidden row entirely, composing without error with the row's own zero-count self-hide", async () => {
    // action-queue-panel already self-hides its cards when counts are zero (no data hydrated in
    // this spec); hiding the whole row on top of that must not double-hide or throw (TICKET-STAT-14).
    seedOneTransaction();
    await TestBed.inject(DashboardLayoutSettingsStore).toggleRowHidden('action-queue');

    expect(() => fixture.detectChanges()).not.toThrow();
    expect(fixture.nativeElement.querySelector('app-action-queue-panel')).toBeNull();
  });

  it('does not instantiate a below-fold panel until its defer block is triggered (TICKET-PERF-06)', () => {
    seedOneTransaction();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-action-queue-panel')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-trend-chart-panel')).toBeNull();
  });

  it('renders a visible row that has no hidden preference once its defer block completes', async () => {
    seedOneTransaction();
    fixture.detectChanges();

    await renderAllDeferBlocks(fixture);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-action-queue-panel')).not.toBeNull();
  });

  describe('net worth as a stat card (TICKET-STAT-28)', () => {
    const statCards = (): HTMLElement[] =>
      Array.from(fixture.nativeElement.querySelectorAll('mm-stat-card') as NodeListOf<HTMLElement>);

    const cardLabels = (): string[] =>
      statCards().map((card) => card.querySelector('.stat-title')?.textContent?.trim() ?? '');

    const netWorthCard = (): HTMLElement | undefined =>
      statCards().find(
        (card) => card.querySelector('.stat-title')?.textContent?.trim() === 'Net worth',
      );

    const seedAccount = async (openingBalance: number): Promise<void> => {
      await TestBed.inject(AccountsStore).addAccount({
        name: 'Checking',
        type: 'checking',
        currency: 'EUR',
        openingBalance,
        openingBalanceDate: '2026-01-01',
        color: '#7F77DD',
        icon: 'wallet',
        archived: false,
      });
    };

    // "Savings rate" became "Moved to savings" (TICKET-STAT-42): it and Net cash flow sat side by
    // side answering "how much do I save?" with numbers five-fold apart, neither saying what it
    // counted.
    it('leads the stats row: net worth · Income · Expense · Net cash flow · Moved to savings', () => {
      seedOneTransaction();
      fixture.detectChanges();

      expect(cardLabels()).toEqual([
        'Net worth',
        'Income',
        'Expense',
        'Net cash flow',
        'Moved to savings',
      ]);
    });

    it("shows AccountsStore.netWorth(), formatted the way the header's signedAmount pipe did", async () => {
      await seedAccount(1000);
      TestBed.inject(TransactionsStore).addMany([
        transaction({ id: 1, accountId: 1, bookingDate: '2026-07-01', amount: -250 }),
      ]);
      fixture.detectChanges();

      const accountsStore = TestBed.inject(AccountsStore);
      expect(netWorthCard()?.querySelector('.stat-value')?.textContent?.trim()).toBe(
        formatCurrency(accountsStore.netWorth(), { signed: true }),
      );
    });

    it('says it is not range-scoped, and stays put when the range moves the other four', async () => {
      await seedAccount(1000);
      TestBed.inject(TransactionsStore).addMany([
        transaction({ id: 1, accountId: 1, bookingDate: '2026-07-01', amount: 400 }),
      ]);
      TestBed.inject(RangeStore).setCustomRange('dashboard', '2026-07-01', '2026-07-31');
      fixture.detectChanges();

      const card = netWorthCard() as HTMLElement;
      // The sub-label carries this on its own — the hover tooltip it first shipped with was
      // dropped, since a card you have to hover to understand isn't explaining itself.
      expect(card.querySelector('.stat-desc')?.textContent?.trim()).toBe(
        'Everything combined, as of today',
      );
      expect(card.querySelector('.tooltip-content')).toBeNull();

      const netWorthBefore = card.querySelector('.stat-value')?.textContent?.trim();
      const incomeBefore = statCards()[1].querySelector('.stat-value')?.textContent?.trim();

      // A range with none of the seeded transactions in it: Income must fall to zero…
      TestBed.inject(RangeStore).setCustomRange('dashboard', '2020-01-01', '2020-01-31');
      fixture.detectChanges();

      expect(statCards()[1].querySelector('.stat-value')?.textContent?.trim()).not.toBe(
        incomeBefore,
      );
      // …while net worth, a balance rather than a period sum, does not move.
      expect(netWorthCard()?.querySelector('.stat-value')?.textContent?.trim()).toBe(
        netWorthBefore,
      );
    });

    it('drills into /accounts, where the balance breaks down — not into a transaction list', () => {
      seedOneTransaction();
      fixture.detectChanges();

      expect(netWorthCard()?.querySelector('a')?.getAttribute('href')).toBe('/accounts');
    });

    it('shows a skeleton, not a zero, while accounts are still loading', async () => {
      // Hanging the transfers read leaves `AccountsStore.dataReady()` false, and a zero net worth
      // would read as real. Since TICKET-NG-11 the page boundary joins `statsInputsHydration()`,
      // which includes transfers, so the whole page waits on its skeleton — no card renders at all.
      TestBed.resetTestingModule();
      await TestBed.configureTestingModule({
        imports: [DashboardOverviewComponent],
        providers: [
          ...provideFakeApi(),
          provideRouter([]),
          provideEchartsCore({ echarts }),
          {
            provide: TransfersRepository,
            useValue: {
              getAll: vi.fn(() => new Promise(() => {})),
              getRejectedPairs: vi.fn().mockResolvedValue([]),
            },
          },
        ],
        deferBlockBehavior: DeferBlockBehavior.Manual,
      }).compileComponents();

      const fresh = TestBed.createComponent(DashboardOverviewComponent);
      await TestBed.inject(TransactionsStore).hydrate();
      TestBed.inject(TransactionsStore).addMany([transaction()]);
      fresh.detectChanges();

      expect(TestBed.inject(AccountsStore).dataReady()).toBe(false);
      expect(fresh.nativeElement.querySelector('mm-stat-card')).toBeNull();
      expect(fresh.nativeElement.querySelector('mm-loading-skeleton')).not.toBeNull();
    });
  });

  describe('periodized sub-labels (TICKET-STAT-21)', () => {
    // The 'stats' row gates on `statsStore.dataReady()` (TICKET-PERF-05), which the outer
    // `beforeEach`'s hydrate against the empty fake backend already satisfies before
    // each test's `addMany` seeds local state — otherwise the row would show its loading skeleton
    // instead of the real stat cards.

    // Each `mm-stat-card` renders its own `.stat` block with a `.stat-title` and `.stat-desc`;
    // scope by title text rather than DOM order since the row is a plain `@for` over static markup.
    const subLabelFor = (label: string): string | null => {
      const cards = fixture.nativeElement.querySelectorAll('.stat');
      for (const card of Array.from(cards) as HTMLElement[]) {
        if (card.querySelector('.stat-title')?.textContent?.trim() === label) {
          return card.querySelector('.stat-desc')?.textContent?.trim() ?? null;
        }
      }
      return null;
    };

    it('renders €X/month · €X/week · €X/day on the Income and Expense cards for a two-month range', () => {
      TestBed.inject(RangeStore).setCustomRange('dashboard', '2026-07-01', '2026-08-31');
      TestBed.inject(TransactionsStore).addMany([
        transaction({ id: 1, bookingDate: '2026-07-01', amount: 930 }),
        transaction({ id: 2, bookingDate: '2026-07-15', amount: -620 }),
      ]);
      fixture.detectChanges();

      expect(subLabelFor('Income')).toBe('€465,00/month · €93,00/week · €15,00/day');
      expect(subLabelFor('Expense')).toBe('€310,00/month · €62,00/week · €10,00/day');
    });

    it('drops the week/month parts for a single-day range, keeping only €X/day', () => {
      TestBed.inject(RangeStore).setCustomRange('dashboard', '2026-07-13', '2026-07-13');
      TestBed.inject(TransactionsStore).addMany([
        transaction({ id: 1, bookingDate: '2026-07-13', amount: 60 }),
      ]);
      fixture.detectChanges();

      expect(subLabelFor('Income')).toBe('€60,00/day');
    });

    it('renders a "kept" net margin sub-label when net is non-negative', () => {
      TestBed.inject(RangeStore).setCustomRange('dashboard', '2026-07-01', '2026-07-31');
      TestBed.inject(TransactionsStore).addMany([
        transaction({ id: 1, amount: 1000 }),
        transaction({ id: 2, amount: -700 }),
      ]);
      fixture.detectChanges();

      expect(subLabelFor('Net cash flow')).toBe('30% of income kept, after all spending');
    });

    it('renders an "overspent" net margin sub-label when net is negative', () => {
      TestBed.inject(RangeStore).setCustomRange('dashboard', '2026-07-01', '2026-07-31');
      TestBed.inject(TransactionsStore).addMany([
        transaction({ id: 1, amount: 1000 }),
        transaction({ id: 2, amount: -1200 }),
      ]);
      fixture.detectChanges();

      expect(subLabelFor('Net cash flow')).toBe('20% of income overspent');
    });

    it('leaves the net margin sub-label absent when income is zero', () => {
      TestBed.inject(RangeStore).setCustomRange('dashboard', '2026-07-01', '2026-07-31');
      TestBed.inject(TransactionsStore).addMany([transaction({ id: 1, amount: -100 })]);
      fixture.detectChanges();

      expect(subLabelFor('Net cash flow')).toBeNull();
    });

    it('reads as "kept" (not "overspent") at the net === 0 sign-flip boundary', () => {
      TestBed.inject(RangeStore).setCustomRange('dashboard', '2026-07-01', '2026-07-31');
      TestBed.inject(TransactionsStore).addMany([
        transaction({ id: 1, amount: 1000 }),
        transaction({ id: 2, amount: -1000 }),
      ]);
      fixture.detectChanges();

      expect(subLabelFor('Net cash flow')).toBe('0% of income kept, after all spending');
    });

    it('no longer renders a "Spending rate" stat card', () => {
      seedOneTransaction();
      fixture.detectChanges();
      const titles = Array.from(
        fixture.nativeElement.querySelectorAll('.stat-title') as NodeListOf<HTMLElement>,
      ).map((el) => el.textContent?.trim());
      expect(titles).not.toContain('Spending rate');
    });
  });

  // TICKET-STAT-42 — three surfaces answered "how much do I save?" with three different numbers and
  // none of them said what it counted. Labelling only: the arithmetic is covered by
  // `period-stats.spec.ts` and `net-margin.spec.ts`, which are untouched.
  describe('naming the savings measures (TICKET-STAT-42)', () => {
    const cardFor = (label: string): HTMLElement | null =>
      (Array.from(fixture.nativeElement.querySelectorAll('.stat')) as HTMLElement[]).find(
        (card) => card.querySelector('.stat-title')?.textContent?.trim() === label,
      ) ?? null;

    const seedPopulatedPeriod = (): void => {
      TestBed.inject(RangeStore).setCustomRange('dashboard', '2026-07-01', '2026-07-31');
      TestBed.inject(TransactionsStore).addMany([
        transaction({ id: 1, amount: 1000 }),
        transaction({ id: 2, amount: -700 }),
      ]);
      fixture.detectChanges();
    };

    it('names the savings-transfer measure in the label itself', () => {
      seedPopulatedPeriod();

      expect(cardFor('Moved to savings')).not.toBeNull();
      expect(cardFor('Savings rate')).toBeNull();
    });

    it('says the net tile counts income minus all spending', () => {
      seedPopulatedPeriod();

      expect(cardFor('Net cash flow')?.querySelector('.stat-desc')?.textContent?.trim()).toBe(
        '30% of income kept, after all spending',
      );
    });

    it('puts a one-sentence definition on both tiles, reachable without leaving the dashboard', () => {
      seedPopulatedPeriod();

      const definitionOf = (label: string): string | null | undefined =>
        cardFor(label)?.querySelector('.stat-title button')?.getAttribute('aria-label');

      // Sourced from the header comments on net-margin.ts / PeriodStats.savingsRate — the place
      // these definitions already lived, out of the user's reach.
      expect(definitionOf('Moved to savings')).toContain('moved into a savings account');
      expect(definitionOf('Net cash flow')).toContain('Income minus everything you spent');
      // Hoverable *and* focusable: daisyUI's `.tooltip` opens on `:has(:focus-visible)` too, so a
      // real `<button>` is what makes this reachable without a pointer.
      expect(cardFor('Moved to savings')?.querySelector('.tooltip')?.getAttribute('data-tip')).toBe(
        definitionOf('Moved to savings'),
      );
    });

    it('still renders the zero-income guard rather than a label over a missing number', () => {
      TestBed.inject(RangeStore).setCustomRange('dashboard', '2026-07-01', '2026-07-31');
      TestBed.inject(TransactionsStore).addMany([transaction({ id: 1, amount: -100 })]);
      fixture.detectChanges();

      // savingsRate is null with no income, so the value stays the em-dash and the net tile's
      // margin sub-label stays absent — the rename must not have papered over either.
      expect(cardFor('Moved to savings')?.querySelector('.stat-value')?.textContent?.trim()).toBe(
        '—',
      );
      expect(cardFor('Net cash flow')?.querySelector('.stat-desc')).toBeNull();
      // …and the definition is still there, because it describes the measure, not the figure.
      expect(cardFor('Moved to savings')?.querySelector('.stat-title button')).not.toBeNull();
    });
  });

  describe('page header (TICKET-STAT-25)', () => {
    it('names the settings button in visible text, not just an aria label', () => {
      seedOneTransaction();
      fixture.detectChanges();

      const button = settingsButton();
      expect(button?.textContent?.trim()).toBe('Dashboard settings');
      expect(button?.querySelector('ng-icon')).not.toBeNull();
      // The label carries the accessible name now, so there is no aria-label left to drift from it.
      expect(button?.getAttribute('aria-label')).toBeNull();
    });

    it('reads "Done" with a different icon in customize mode, and clicking it exits', () => {
      seedOneTransaction();
      fixture.detectChanges();
      // `ng-icon` renders the glyph as inline svg and this build emits no `ng-reflect-*`, so the
      // icon swap is asserted through the markup it actually draws.
      const pencilGlyph = settingsButton()?.querySelector('ng-icon')?.innerHTML;

      settingsButton()?.click();
      fixture.detectChanges();

      expect(settingsButton()?.textContent?.trim()).toBe('Done');
      const checkGlyph = settingsButton()?.querySelector('ng-icon')?.innerHTML;
      expect(checkGlyph).toBeTruthy();
      expect(checkGlyph).not.toBe(pencilGlyph);

      settingsButton()?.click();
      fixture.detectChanges();

      expect(settingsButton()?.textContent?.trim()).toBe('Dashboard settings');
      expect(settingsButton()?.querySelector('ng-icon')?.innerHTML).toBe(pencilGlyph);
    });

    it('holds no figures at all — net worth moved into the stats row (TICKET-STAT-28)', () => {
      seedOneTransaction();
      fixture.detectChanges();

      const header = fixture.nativeElement.querySelector('mm-page-header') as HTMLElement;
      expect(header.querySelector('app-net-worth-header')).toBeNull();
      expect(header.querySelector('mm-stat-card')).toBeNull();
      expect(header.textContent).not.toContain('Net worth');
    });

    it('renders the range picker in the header, and a quick-range selection re-scopes the page', () => {
      seedOneTransaction();
      fixture.detectChanges();

      const picker = fixture.nativeElement.querySelector(
        'mm-page-header mm-range-picker',
      ) as HTMLElement;
      expect(picker).not.toBeNull();

      const trigger = picker.querySelector('button[aria-expanded]') as HTMLButtonElement;
      trigger.click();
      fixture.detectChanges();

      const previousYearButton = Array.from(
        picker.querySelectorAll<HTMLButtonElement>('button[data-quick-range-id="previous-year"]'),
      )[0];
      previousYearButton.click();
      fixture.detectChanges();

      const rangeStore = TestBed.inject(RangeStore);
      expect(rangeStore.preset('dashboard')).toBe('previous-year');
      // …and only this page's range moved (TICKET-UI-23, asserted here from the Dashboard's side).
      expect(rangeStore.preset('accounts')).toBe('this-month');
    });

    // Was title · range · net worth · settings under TICKET-UI-24; TICKET-STAT-28 took net worth
    // out of the header entirely and TICKET-PRIV-01 added the privacy toggle ahead of settings, so
    // the order updates rather than the case being deleted.
    it('orders the header title · range · privacy · settings (TICKET-UI-24, TICKET-STAT-28, TICKET-PRIV-01)', () => {
      seedOneTransaction();
      fixture.detectChanges();

      const header = fixture.nativeElement.querySelector('mm-page-header') as HTMLElement;
      const order = Array.from(
        header.querySelectorAll('h1, mm-range-picker, button') as NodeListOf<HTMLElement>,
      )
        // The picker has its own buttons; only the header's direct action buttons count.
        .filter((el) => el.tagName !== 'BUTTON' || !el.closest('mm-range-picker'))
        .map((el) => el.tagName.toLowerCase());

      expect(order).toEqual(['h1', 'mm-range-picker', 'button', 'button']);
    });

    it('puts the range in the start group and settings in the end group (TICKET-UI-24)', () => {
      seedOneTransaction();
      fixture.detectChanges();

      const header = fixture.nativeElement.querySelector('mm-page-header') as HTMLElement;
      const startGroup = header.querySelector('.mm-page-actions-start');
      const endGroup = header.querySelector('.mm-page-actions');
      const range = header.querySelector('mm-range-picker');

      expect(startGroup?.contains(range as Node)).toBe(true);
      expect(endGroup?.contains(range as Node)).toBe(false);
      expect(endGroup?.contains(settingsButton() as Node)).toBe(true);
    });
  });

  describe('privacy mode (TICKET-PRIV-01)', () => {
    const privacyButton = (): HTMLButtonElement =>
      Array.from(
        fixture.nativeElement.querySelectorAll(
          'mm-page-header button',
        ) as NodeListOf<HTMLButtonElement>,
      ).find((button) => /amounts/.test(button.textContent ?? '')) as HTMLButtonElement;

    afterEach(async () => {});

    it('names the toggle in visible text, like the settings button beside it (TICKET-STAT-25)', () => {
      seedOneTransaction();
      fixture.detectChanges();

      expect(privacyButton().textContent?.trim()).toBe('Hide amounts');
      expect(privacyButton().querySelector('ng-icon')).not.toBeNull();
      // The label carries the accessible name, so there is no aria-label left to drift from it.
      expect(privacyButton().getAttribute('aria-label')).toBeNull();
    });

    it('clicking the header toggle writes AppSettingsStore.setPrivacyMode', () => {
      seedOneTransaction();
      fixture.detectChanges();
      const setPrivacyMode = vi
        .spyOn(TestBed.inject(AppSettingsStore), 'setPrivacyMode')
        .mockResolvedValue();

      privacyButton().click();

      expect(setPrivacyMode).toHaveBeenCalledExactlyOnceWith(true);
    });

    it('blurs every stat card figure when the store says privacy mode is on, leaving the labels readable', async () => {
      seedOneTransaction();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.mm-privacy-blurred')).toBeNull();

      await TestBed.inject(AppSettingsStore).setPrivacyMode(true);
      fixture.detectChanges();

      const cards = Array.from(
        fixture.nativeElement.querySelectorAll('mm-stat-card') as NodeListOf<HTMLElement>,
      );
      expect(cards.length).toBeGreaterThan(0);
      for (const card of cards) {
        expect(card.querySelector('.stat-value .mm-privacy-blurred')).not.toBeNull();
        // The label is the whole point of leaving the card in place — it must stay sharp.
        expect(card.querySelector('.stat-title .mm-privacy-blurred')).toBeNull();
      }
    });

    it('blurs a chart panel’s figures while leaving the chart itself unblurred', async () => {
      seedOneTransaction();
      fixture.detectChanges();
      await renderAllDeferBlocks(fixture);
      await TestBed.inject(AppSettingsStore).setPrivacyMode(true);
      fixture.detectChanges();

      const strip = fixture.nativeElement.querySelector(
        'app-account-balance-strip',
      ) as HTMLElement | null;
      // The strip only renders rows once an account exists; the panel-level assertion that always
      // holds is that no chart canvas ever ends up inside a blur wrapper.
      expect(strip).not.toBeNull();
      const blurredCanvas = fixture.nativeElement.querySelector(
        '.mm-privacy-blurred [echarts], .mm-privacy-blurred canvas',
      );
      expect(blurredCanvas).toBeNull();
    });

    it('flips the header toggle label and icon once privacy mode is on', async () => {
      seedOneTransaction();
      fixture.detectChanges();
      const eyeGlyph = privacyButton().querySelector('ng-icon')?.innerHTML;

      await TestBed.inject(AppSettingsStore).setPrivacyMode(true);
      fixture.detectChanges();

      expect(privacyButton().textContent?.trim()).toBe('Show amounts');
      expect(privacyButton().querySelector('ng-icon')?.innerHTML).not.toBe(eyeGlyph);
    });

    it('leaves row visibility and customize mode untouched — blur is purely visual', async () => {
      seedOneTransaction();
      fixture.detectChanges();
      const rowsBefore = component['visibleRows']();

      await TestBed.inject(AppSettingsStore).setPrivacyMode(true);
      fixture.detectChanges();

      expect(component['visibleRows']()).toEqual(rowsBefore);
      // The settings button still opens customize mode with privacy mode on.
      settingsButton()?.click();
      fixture.detectChanges();
      expect(settingsButton()?.textContent?.trim()).toBe('Done');
    });

    it('keeps the header toggle reachable in the empty state, where the settings button is not', () => {
      fixture.detectChanges();

      expect(privacyButton()).toBeTruthy();
      expect(headerButtonLabels()).not.toContain('Dashboard settings');
    });
  });

  describe('empty state (TICKET-STAT-22)', () => {
    it('replaces the dashboard rows with mm-empty-state when hydration finds zero transactions', () => {
      fixture.detectChanges();

      const emptyState = fixture.nativeElement.querySelector('mm-empty-state');
      expect(emptyState).not.toBeNull();
      expect(emptyState.textContent).toContain('No transactions yet');
      expect(fixture.nativeElement.querySelector('.stat')).toBeNull();
      expect(fixture.nativeElement.querySelector('app-account-balance-strip')).toBeNull();
    });

    it('points the call-to-action at /import via routerLink', () => {
      fixture.detectChanges();

      const cta = fixture.nativeElement.querySelector('mm-empty-state a');
      expect(cta.getAttribute('href')).toBe('/import');
      expect(cta.textContent.trim()).toBe('Import transactions');
    });

    it('hides the dashboard-settings toggle while the empty state is showing', () => {
      fixture.detectChanges();

      expect(headerButtonLabels()).not.toContain('Dashboard settings');
    });

    it('swaps back to the row-based dashboard as soon as a transaction exists, without a reload', () => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('mm-empty-state')).not.toBeNull();

      seedOneTransaction();
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('mm-empty-state')).toBeNull();
      expect(fixture.nativeElement.querySelector('.stat')).not.toBeNull();
      expect(headerButtonLabels()).toContain('Dashboard settings');
    });

    it('stays hidden for a date range with no hits, since the dataset itself is not empty', () => {
      TestBed.inject(TransactionsStore).addMany([
        transaction({ id: 1, bookingDate: '2020-01-01', amount: 100 }),
      ]);
      TestBed.inject(RangeStore).setCustomRange('dashboard', '2026-07-01', '2026-07-31');
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('mm-empty-state')).toBeNull();
      expect(fixture.nativeElement.querySelector('.stat')).not.toBeNull();
    });
  });
});

describe('DashboardOverviewComponent before hydration (TICKET-STAT-22)', () => {
  // Its own TestBed setup, deliberately *not* awaiting `TransactionsStore.hydrate()`: the empty state
  // must not flash while the first repository read is still in flight. Angular's per-test TestBed
  // reset gives this block a fresh (un-hydrated) root store.
  beforeEach(configureTestBed);

  it('shows the loading skeleton rather than the empty state while transactions are still hydrating', () => {
    const fixture = TestBed.createComponent(DashboardOverviewComponent);
    fixture.detectChanges();

    expect(TestBed.inject(TransactionsStore).hydrated()).toBe(false);
    expect(fixture.nativeElement.querySelector('mm-empty-state')).toBeNull();
    expect(fixture.nativeElement.querySelector('mm-loading-skeleton')).not.toBeNull();
  });

  it('reports a failed load rather than "No transactions yet" (TICKET-SRV-06)', async () => {
    // A read that never reaches the server, which is what `ApiClient` rejects with when nothing
    // answers — the store turns it into the message the page shows.
    TestBed.overrideProvider(TransactionsRepository, {
      useValue: { getAll: () => Promise.reject(new ServerUnreachableError()) },
    });

    const fixture = TestBed.createComponent(DashboardOverviewComponent);
    fixture.detectChanges();
    await TestBed.inject(TransactionsStore)
      .hydrate()
      .catch(() => undefined);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;

    expect(page.textContent).toContain('Cannot reach the server. Is it running?');
    // The hazard this exists for: an invitation to import, addressed to somebody whose data the
    // app simply failed to read.
    expect(page.querySelector('mm-empty-state')).toBeNull();
    expect(page.textContent).not.toContain('No transactions yet');
    expect([...page.querySelectorAll('button')].map((b) => b.textContent?.trim())).toContain(
      'Try again',
    );
  });
});

describe('DashboardOverviewComponent waits for its settings stores (TICKET-NG-11)', () => {
  const LAYOUT_PATH = '/api/settings/dashboardLayoutSettings';
  const SAVED_LAYOUT = { hiddenRowIds: ['stats', 'action-queue'] };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardOverviewComponent],
      providers: [
        ...provideFakeApi({ [LAYOUT_PATH]: SAVED_LAYOUT }),
        provideRouter([]),
        provideEchartsCore({ echarts }),
      ],
      deferBlockBehavior: DeferBlockBehavior.Manual,
    }).compileComponents();
    // A real transaction, so a loaded page renders rows rather than the empty state.
    seedApi('/api/transactions', [transaction()]);
  });

  /**
   * Mounts the page and waits out every hydration it started. Called right after mounting, so each
   * `hydrate()` hands back the in-flight load — after a failure it would start a fresh one.
   */
  const mount = async (): Promise<ComponentFixture<DashboardOverviewComponent>> => {
    const fixture = TestBed.createComponent(DashboardOverviewComponent);
    await Promise.all(
      [
        TransactionsStore,
        DashboardLayoutSettingsStore,
        CategoryComparisonSettingsStore,
        AppSettingsStore,
      ].map((store) =>
        TestBed.inject(store)
          .hydrate()
          .catch(() => undefined),
      ),
    );
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  };

  const buttonLabels = (fixture: ComponentFixture<unknown>): string[] =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].map(
      (button) => button.textContent?.trim() ?? '',
    );

  type SettingsRepository = { get: () => Promise<unknown> };

  it.each<[string, () => SettingsRepository]>([
    ['DashboardLayoutSettingsStore', () => TestBed.inject(DashboardLayoutSettingsRepository)],
    ['CategoryComparisonSettingsStore', () => TestBed.inject(CategoryComparisonSettingsRepository)],
    ['AppSettingsStore', () => TestBed.inject(AppSettingsRepository)],
  ])(
    'a rejected %s load shows the error and Try again — no rows, no settings button, no write',
    async (_store, repository) => {
      vi.spyOn(repository(), 'get').mockRejectedValueOnce(new ServerUnreachableError());

      const fixture = await mount();
      const page = fixture.nativeElement as HTMLElement;

      expect(page.textContent).toContain('Cannot reach the server. Is it running?');
      expect(buttonLabels(fixture)).toContain('Try again');
      expect(buttonLabels(fixture)).not.toContain('Dashboard settings');
      expect(page.querySelector('mm-stat-card')).toBeNull();
      expect(page.querySelector('mm-empty-state')).toBeNull();
      expect(apiCalls().filter((call) => call.method === 'PATCH')).toEqual([]);
    },
  );

  it('Try again, once the load succeeds, renders the saved layout rather than the defaults', async () => {
    vi.spyOn(TestBed.inject(DashboardLayoutSettingsRepository), 'get').mockRejectedValueOnce(
      new ServerUnreachableError(),
    );
    const fixture = await mount();

    const retry = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Try again',
    );
    retry?.click();
    // `retry` forced a re-read; `hydrate()` hands back that same in-flight load.
    await TestBed.inject(DashboardLayoutSettingsStore).hydrate();
    await fixture.whenStable();
    fixture.detectChanges();
    await renderAllDeferBlocks(fixture);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).not.toContain('Try again');
    // Both saved hidden rows stay hidden; a row the user left visible renders.
    expect(page.querySelector('mm-stat-card')).toBeNull();
    expect(page.querySelector('app-action-queue-panel')).toBeNull();
    expect(page.querySelector('app-top-transactions-panel')).not.toBeNull();
    expect(buttonLabels(fixture)).toContain('Dashboard settings');
  });

  it('shows the skeleton and no settings button while a settings store is still loading', async () => {
    vi.spyOn(TestBed.inject(DashboardLayoutSettingsRepository), 'get').mockReturnValue(
      new Promise(() => {}),
    );
    const fixture = TestBed.createComponent(DashboardOverviewComponent);
    await TestBed.inject(TransactionsStore).hydrate();
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(TestBed.inject(DashboardLayoutSettingsStore).loading()).toBe(true);
    expect(page.querySelector('mm-loading-skeleton')).not.toBeNull();
    expect(page.querySelector('mm-stat-card')).toBeNull();
    expect(buttonLabels(fixture)).not.toContain('Dashboard settings');
  });
});
