import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideEchartsCore } from 'ngx-echarts';
import { vi } from 'vitest';
import {
  AccountsRepository,
  AppSettingsRepository,
  DEFAULT_FORECAST_SETTINGS,
  ForecastSettingsRepository,
  GoalsRepository,
  TransactionsRepository,
  type Account,
  type ForecastSettings,
  type SavingsGoal,
} from '@/core/data-access';
import { ServerUnreachableError } from '@/core/server-status';
import {
  AccountsStore,
  CategoriesStore,
  ForecastSettingsStore,
  GoalsStore,
  RangeStore,
  TransactionsStore,
  TransfersStore,
} from '@/core/state';
import { echarts } from '@/shared/echarts';
import { stubEchartsBrowserApis } from '@/shared/echarts/echarts-jsdom.testing';
import { FutureOverviewComponent } from './future-overview.component';
import { provideFakeApi } from '@/core/data-access/fake-api.testing';

stubEchartsBrowserApis();

const forecastSettingsRepository = {
  get: vi.fn(),
  setLookbackMonths: vi.fn().mockResolvedValue(1),
  setBasis: vi.fn().mockResolvedValue(1),
  setSafetyNetAmount: vi.fn().mockResolvedValue(1),
  setMode: vi.fn().mockResolvedValue(1),
  setScopeAccountIds: vi.fn().mockResolvedValue(1),
};
const goalsRepository = { getAll: vi.fn() };
const transactionsRepository = { getAll: vi.fn() };
const accountsRepository = { getAll: vi.fn() };

const savings = (id: number): Account => ({
  id,
  name: `Savings ${id}`,
  type: 'savings',
  currency: 'EUR',
  openingBalance: 0,
  openingBalanceDate: '2020-01-01',
  color: '#000000',
  icon: 'bank',
  archived: false,
});

const goal: SavingsGoal = {
  id: 1,
  name: 'Camera',
  targetAmount: 1000,
  archived: false,
  createdAt: '2026-01-01',
};

/** What the server holds: three savings accounts, a saved scope of all three, one goal. */
const SAVED_SETTINGS: ForecastSettings = {
  ...DEFAULT_FORECAST_SETTINGS,
  scopeAccountIds: [1, 2, 3],
};

const answerNormally = (): void => {
  vi.clearAllMocks();
  forecastSettingsRepository.get.mockResolvedValue(SAVED_SETTINGS);
  goalsRepository.getAll.mockResolvedValue([goal]);
  transactionsRepository.getAll.mockResolvedValue([]);
  accountsRepository.getAll.mockResolvedValue([savings(1), savings(2), savings(3)]);
};

/** Mounts `/future` without waiting for any store — the repositories answer however they're set up. */
const mount = async (): Promise<ComponentFixture<FutureOverviewComponent>> => {
  await TestBed.configureTestingModule({
    imports: [FutureOverviewComponent],
    providers: [
      ...provideFakeApi(),
      provideRouter([]),
      provideEchartsCore({ echarts }),
      {
        provide: AppSettingsRepository,
        useValue: { get: vi.fn().mockResolvedValue({ id: 1 }), setPrivacyMode: vi.fn() },
      },
      { provide: ForecastSettingsRepository, useValue: forecastSettingsRepository },
      { provide: GoalsRepository, useValue: goalsRepository },
      { provide: TransactionsRepository, useValue: transactionsRepository },
      { provide: AccountsRepository, useValue: accountsRepository },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(FutureOverviewComponent);
  fixture.detectChanges();
  return fixture;
};

/** Every store the page waits for, each allowed to fail — the failure is on the store, not here. */
const settle = async (): Promise<void> => {
  await Promise.all(
    [
      TestBed.inject(TransactionsStore),
      TestBed.inject(TransfersStore),
      TestBed.inject(AccountsStore),
      TestBed.inject(CategoriesStore),
      TestBed.inject(GoalsStore),
      TestBed.inject(ForecastSettingsStore),
    ].map((store) => store.hydrate().catch(() => undefined)),
  );
};

const createFixture = async (): Promise<ComponentFixture<FutureOverviewComponent>> => {
  answerNormally();
  goalsRepository.getAll.mockResolvedValue([]);
  const fixture = await mount();
  await settle();
  fixture.detectChanges();
  return fixture;
};

const tryAgain = (host: HTMLElement): void =>
  [...host.querySelectorAll('button')]
    .find((button) => button.textContent?.trim() === 'Try again')!
    .click();

describe('FutureOverviewComponent (TICKET-FUT-03)', () => {
  it('renders the page header titled "Future"', async () => {
    const fixture = await createFixture();

    expect(
      (fixture.nativeElement as HTMLElement).querySelector('mm-page-header')?.textContent,
    ).toContain('Future');
  });

  it('renders the standfirst and the no-date-range caption', async () => {
    const fixture = await createFixture();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.textContent).toContain('Plan a purchase against what you actually save');
    expect(host.textContent).toContain('looks forward from today, so it takes no date range');
    expect(host.textContent).toContain('set per section, not per page');
  });

  it('shows no range picker at all — this page has no date range (TICKET-FUT-03)', async () => {
    const fixture = await createFixture();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('mm-range-picker')).toBeNull();
    expect(host.querySelector('mm-date-range-input')).toBeNull();
  });

  it('never touches RangeStore — the page has no range key of its own', async () => {
    await TestBed.configureTestingModule({
      imports: [FutureOverviewComponent],
      providers: [
        ...provideFakeApi(),
        provideRouter([]),
        provideEchartsCore({ echarts }),
        {
          provide: AppSettingsRepository,
          useValue: { get: vi.fn().mockResolvedValue({ id: 1 }), setPrivacyMode: vi.fn() },
        },
      ],
    }).compileComponents();
    const rangeStore = TestBed.inject(RangeStore);
    const fromSpy = vi.spyOn(rangeStore, 'from');
    const toSpy = vi.spyOn(rangeStore, 'to');

    const fixture = TestBed.createComponent(FutureOverviewComponent);
    fixture.detectChanges();

    expect(fromSpy).not.toHaveBeenCalled();
    expect(toSpy).not.toHaveBeenCalled();
  });

  it('carries the shared privacy toggle in the header’s end slot — it is an Insights page (TICKET-PRIV-02)', async () => {
    const fixture = await createFixture();
    const header = (fixture.nativeElement as HTMLElement).querySelector(
      'mm-page-header',
    ) as HTMLElement;

    expect(header.querySelector('mm-privacy-toggle')).not.toBeNull();
    expect(
      header
        .querySelector('.mm-page-actions')
        ?.contains(header.querySelector('mm-privacy-toggle')!),
    ).toBe(true);
  });

  it('renders the goals panel as its first section (TICKET-FUT-04)', async () => {
    const fixture = await createFixture();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('app-goals-panel')).not.toBeNull();
    // The section owns its own empty state; the page no longer carries one of its own.
    expect(host.querySelector('app-goals-panel mm-empty-state')).not.toBeNull();
  });
});

describe('FutureOverviewComponent waits for its stores (TICKET-FUT-12)', () => {
  beforeEach(answerNormally);

  const checkboxes = (host: HTMLElement): HTMLInputElement[] => [
    ...host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
  ];

  it('renders no control while the forecast settings are loading — only a skeleton', async () => {
    forecastSettingsRepository.get.mockReturnValue(new Promise<ForecastSettings>(() => undefined));
    const fixture = await mount();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('mm-hydration-boundary > mm-loading-skeleton')).not.toBeNull();
    expect(host.querySelector('app-forecast-controls')).toBeNull();
    expect(host.querySelector('app-goals-panel')).toBeNull();
    expect(host.querySelector('mm-hydration-boundary')?.querySelector('input, select')).toBeNull();
  });

  it('shows the error and Try again when the settings fail, offers no scope checkbox, and leaves the saved scope alone', async () => {
    forecastSettingsRepository.get.mockRejectedValue(new ServerUnreachableError());
    const fixture = await mount();
    await settle();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.textContent).toContain('Cannot reach the server');
    expect(host.querySelector('app-forecast-controls')).toBeNull();
    expect(checkboxes(host)).toHaveLength(0);
    expect(forecastSettingsRepository.setScopeAccountIds).not.toHaveBeenCalled();

    forecastSettingsRepository.get.mockResolvedValue(SAVED_SETTINGS);
    tryAgain(host);
    await TestBed.inject(ForecastSettingsStore).hydrate();
    fixture.detectChanges();

    // Only the store that failed is read again; the saved scope [1, 2, 3] arrives intact.
    expect(forecastSettingsRepository.get).toHaveBeenCalledTimes(2);
    expect(goalsRepository.getAll).toHaveBeenCalledTimes(1);
    expect(checkboxes(host).map((box) => box.checked)).toEqual([true, true, true]);
    expect(forecastSettingsRepository.setScopeAccountIds).not.toHaveBeenCalled();
  });

  it('shows the error instead of an endless skeleton when the goals fail, and the goals once Try again succeeds', async () => {
    goalsRepository.getAll.mockRejectedValue(new ServerUnreachableError());
    const fixture = await mount();
    await settle();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.textContent).toContain('Cannot reach the server');
    expect(host.querySelector('app-goals-panel')).toBeNull();
    expect(host.querySelector('mm-loading-skeleton')).toBeNull();

    goalsRepository.getAll.mockResolvedValue([goal]);
    tryAgain(host);
    await TestBed.inject(GoalsStore).hydrate();
    fixture.detectChanges();

    expect(host.querySelector('app-goals-panel')?.textContent).toContain('Camera');
  });

  it('shows the error instead of an endless "working out" notice when the transactions fail', async () => {
    transactionsRepository.getAll.mockRejectedValue(new ServerUnreachableError());
    const fixture = await mount();
    await settle();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.textContent).toContain('Cannot reach the server');
    expect(host.textContent).not.toContain('Working out');
    expect(host.querySelector('app-net-worth-projection-chart')).toBeNull();
  });

  it('renders every section once all six stores have loaded', async () => {
    const fixture = await mount();
    await settle();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('mm-loading-skeleton')).toBeNull();
    expect(host.querySelector('app-forecast-controls')).not.toBeNull();
    expect(host.querySelector('app-goals-panel')?.textContent).toContain('Camera');
    expect(host.querySelector('app-net-worth-projection-chart')).not.toBeNull();
  });
});
