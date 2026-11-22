import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AppSettingsRepository } from '@/core/data-access';
import { ThemeService } from '@/core/theme';
import {
  DEFAULT_CURRENCY_SYMBOL,
  DEFAULT_CURRENCY_SYMBOL_POSITION,
  DEFAULT_LOCALE,
  formatCurrency,
  formatDate,
  syncFormatSettings,
} from '@/shared/utils';
import { AppSettingsStore } from './app-settings.store';

describe('AppSettingsStore', () => {
  const repository = {
    get: vi.fn(),
    setPrimaryColor: vi.fn(),
    setCurrencySymbol: vi.fn(),
    setCurrencySymbolPosition: vi.fn(),
    setLocale: vi.fn(),
    setExcludedIncomeCategoryIds: vi.fn(),
    setRecentRanges: vi.fn(),
    setWrappedLastViewed: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    repository.get.mockResolvedValue({ id: 1 });
    repository.setPrimaryColor.mockResolvedValue(1);
    repository.setCurrencySymbol.mockResolvedValue(1);
    repository.setCurrencySymbolPosition.mockResolvedValue(1);
    repository.setLocale.mockResolvedValue(1);
    repository.setExcludedIncomeCategoryIds.mockResolvedValue(1);
    repository.setRecentRanges.mockResolvedValue(1);
    repository.setWrappedLastViewed.mockResolvedValue(1);

    TestBed.configureTestingModule({
      providers: [{ provide: AppSettingsRepository, useValue: repository }],
    });
  });

  // The currency-format/date-format module signals are process-global (Vitest isolate:false), and
  // this store's onInit effect writes to them — reset after every test so other spec files see
  // the default symbol/position/locale regardless of run order (TICKET-SET-03/TICKET-SET-04).
  afterEach(() => {
    syncFormatSettings({
      currencySymbol: DEFAULT_CURRENCY_SYMBOL,
      currencySymbolPosition: DEFAULT_CURRENCY_SYMBOL_POSITION,
      locale: DEFAULT_LOCALE,
    });
  });

  it('defaults to the empty settings before hydrate resolves', () => {
    const store = TestBed.inject(AppSettingsStore);
    expect(store.id()).toBe(1);
  });

  it('hydrate patches state from the repository', async () => {
    repository.get.mockResolvedValue({ id: 1 });
    const store = TestBed.inject(AppSettingsStore);

    await store.hydrate();

    expect(store.id()).toBe(1);
  });

  it('hydrates itself on first injection without a caller invoking hydrate() (TICKET-PERF-07)', async () => {
    const store = TestBed.inject(AppSettingsStore);

    await store.hydrate();

    expect(repository.get).toHaveBeenCalledTimes(1);
  });

  it('is idempotent: double injection and repeated calls all resolve without re-fetching', async () => {
    const store = TestBed.inject(AppSettingsStore);

    await Promise.all([store.hydrate(), store.hydrate()]);
    await store.hydrate();

    expect(repository.get).toHaveBeenCalledTimes(1);
  });

  it('setPrimaryColor persists through the repository and updates local state', async () => {
    const store = TestBed.inject(AppSettingsStore);

    await store.setPrimaryColor('sky');

    expect(repository.setPrimaryColor).toHaveBeenCalledExactlyOnceWith('sky');
    expect(store.primaryColor()).toBe('sky');
  });

  it('setCurrencySymbol persists through the repository, updates local state, and reformats formatCurrency', async () => {
    const store = TestBed.inject(AppSettingsStore);

    await store.setCurrencySymbol('$');
    TestBed.tick();

    expect(repository.setCurrencySymbol).toHaveBeenCalledExactlyOnceWith('$');
    expect(store.currencySymbol()).toBe('$');
    expect(formatCurrency(10)).toBe('$10,00');
  });

  it('setCurrencySymbolPosition persists through the repository, updates local state, and reformats formatCurrency', async () => {
    const store = TestBed.inject(AppSettingsStore);

    await store.setCurrencySymbolPosition('after');
    TestBed.tick();

    expect(repository.setCurrencySymbolPosition).toHaveBeenCalledExactlyOnceWith('after');
    expect(store.currencySymbolPosition()).toBe('after');
    expect(formatCurrency(10)).toBe('10,00€');
  });

  it('hydrating a stored symbol/position syncs formatCurrency without an explicit setter call', async () => {
    repository.get.mockResolvedValue({
      id: 1,
      currencySymbol: '£',
      currencySymbolPosition: 'after',
    });
    const store = TestBed.inject(AppSettingsStore);

    await store.hydrate();
    TestBed.tick();

    expect(formatCurrency(10)).toBe('10,00£');
  });

  it('setLocale persists through the repository, updates local state, and reformats both formatCurrency and formatDate', async () => {
    const store = TestBed.inject(AppSettingsStore);

    await store.setLocale('en-BE');
    TestBed.tick();

    expect(repository.setLocale).toHaveBeenCalledExactlyOnceWith('en-BE');
    expect(store.locale()).toBe('en-BE');
    expect(formatCurrency(1234.56)).toBe('€1.234,56');
    expect(formatDate('2026-07-26')).toBe('26/07/2026');
  });

  it('hydrating a stored locale syncs formatCurrency/formatDate without an explicit setter call', async () => {
    repository.get.mockResolvedValue({ id: 1, locale: 'en-BE' });
    const store = TestBed.inject(AppSettingsStore);

    await store.hydrate();
    TestBed.tick();

    expect(formatCurrency(1234.56)).toBe('€1.234,56');
    expect(formatDate('2026-07-26')).toBe('26/07/2026');
  });

  it('setExcludedIncomeCategoryIds persists through the repository and updates local state (TICKET-INC-03)', async () => {
    const store = TestBed.inject(AppSettingsStore);

    await store.setExcludedIncomeCategoryIds([4, 7]);

    expect(repository.setExcludedIncomeCategoryIds).toHaveBeenCalledExactlyOnceWith([4, 7]);
    expect(store.excludedIncomeCategoryIds()).toEqual([4, 7]);
  });

  it('excludedIncomeCategoryIds is undefined until the user excludes something (TICKET-INC-03)', () => {
    const store = TestBed.inject(AppSettingsStore);

    expect(store.excludedIncomeCategoryIds()).toBeUndefined();
  });

  it('setWrappedLastViewed persists through the repository and updates local state (TICKET-WRAP-02)', async () => {
    const store = TestBed.inject(AppSettingsStore);

    await store.setWrappedLastViewed('2026-01-04');

    expect(repository.setWrappedLastViewed).toHaveBeenCalledExactlyOnceWith('2026-01-04');
    expect(store.wrappedLastViewed()).toBe('2026-01-04');
  });

  it('recordRecentRange persists through the repository and updates local state (TICKET-STAT-40)', async () => {
    const store = TestBed.inject(AppSettingsStore);

    await store.recordRecentRange('now-30d', 'now');

    expect(repository.setRecentRanges).toHaveBeenCalledExactlyOnceWith([
      { fromExpr: 'now-30d', toExpr: 'now' },
    ]);
    expect(store.recentRanges()).toEqual([{ fromExpr: 'now-30d', toExpr: 'now' }]);
  });

  it('recordRecentRange adds new ranges most-recent-first', async () => {
    const store = TestBed.inject(AppSettingsStore);

    await store.recordRecentRange('now-30d', 'now');
    await store.recordRecentRange('2026-01-01', '2026-01-31');

    expect(store.recentRanges()).toEqual([
      { fromExpr: '2026-01-01', toExpr: '2026-01-31' },
      { fromExpr: 'now-30d', toExpr: 'now' },
    ]);
  });

  it('recordRecentRange moves an already-listed relative pair to the top instead of duplicating it', async () => {
    const store = TestBed.inject(AppSettingsStore);
    await store.recordRecentRange('now-30d', 'now');
    await store.recordRecentRange('2026-01-01', '2026-01-31');

    await store.recordRecentRange('now-30d', 'now');

    expect(store.recentRanges()).toEqual([
      { fromExpr: 'now-30d', toExpr: 'now' },
      { fromExpr: '2026-01-01', toExpr: '2026-01-31' },
    ]);
  });

  it('recordRecentRange moves an already-listed absolute pair to the top instead of duplicating it', async () => {
    const store = TestBed.inject(AppSettingsStore);
    await store.recordRecentRange('2026-01-01', '2026-01-31');
    await store.recordRecentRange('now-30d', 'now');

    await store.recordRecentRange('2026-01-01', '2026-01-31');

    expect(store.recentRanges()).toEqual([
      { fromExpr: '2026-01-01', toExpr: '2026-01-31' },
      { fromExpr: 'now-30d', toExpr: 'now' },
    ]);
  });

  it('recordRecentRange caps the list at 10, dropping the oldest', async () => {
    const store = TestBed.inject(AppSettingsStore);
    for (let day = 1; day <= 10; day++) {
      await store.recordRecentRange(`2026-01-${String(day).padStart(2, '0')}`, 'now');
    }

    await store.recordRecentRange('2026-02-01', 'now');

    expect(store.recentRanges()).toHaveLength(10);
    expect(store.recentRanges()?.[0]).toEqual({ fromExpr: '2026-02-01', toExpr: 'now' });
    expect(store.recentRanges()?.some((range) => range.fromExpr === '2026-01-01')).toBe(false);
  });
});

describe('AppSettingsStore: --color-primary override (TICKET-SET-02)', () => {
  const repository = { get: vi.fn(), setPrimaryColor: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    repository.get.mockResolvedValue({ id: 1 });
    repository.setPrimaryColor.mockResolvedValue(1);

    TestBed.configureTestingModule({
      providers: [{ provide: AppSettingsRepository, useValue: repository }],
    });
  });

  afterEach(() => {
    localStorage.removeItem('mm-theme-style');
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.removeProperty('--color-primary');
    document.documentElement.style.removeProperty('--color-primary-content');
  });

  it('applies the selected swatch while the Default Light theme is active', async () => {
    const store = TestBed.inject(AppSettingsStore);
    TestBed.inject(ThemeService).select('deformable');

    await store.setPrimaryColor('sky');
    TestBed.tick();

    expect(document.documentElement.style.getPropertyValue('--color-primary')).toBe(
      'oklch(60% 0.15 230)',
    );
  });

  it('applies the dark-mode pair while the Default Dark theme is active', async () => {
    const store = TestBed.inject(AppSettingsStore);
    TestBed.inject(ThemeService).select('deformable-dark');

    await store.setPrimaryColor('sky');
    TestBed.tick();

    expect(document.documentElement.style.getPropertyValue('--color-primary')).toBe(
      'oklch(75% 0.1425 230)',
    );
  });

  it('leaves --color-primary unset while a non-default theme is active', async () => {
    const store = TestBed.inject(AppSettingsStore);
    TestBed.inject(ThemeService).select('cyberpunk');

    await store.setPrimaryColor('sky');
    TestBed.tick();

    expect(document.documentElement.style.getPropertyValue('--color-primary')).toBe('');
  });

  it('clears the override when the color is unset back to Default', async () => {
    const store = TestBed.inject(AppSettingsStore);
    TestBed.inject(ThemeService).select('deformable');
    await store.setPrimaryColor('sky');
    TestBed.tick();

    await store.setPrimaryColor(undefined);
    TestBed.tick();

    expect(document.documentElement.style.getPropertyValue('--color-primary')).toBe('');
  });

  it('switching from a default theme to another theme clears the override', async () => {
    const themeService = TestBed.inject(ThemeService);
    const store = TestBed.inject(AppSettingsStore);
    themeService.select('deformable');
    await store.setPrimaryColor('rose');
    TestBed.tick();
    expect(document.documentElement.style.getPropertyValue('--color-primary')).not.toBe('');

    themeService.select('anti-polish');
    TestBed.tick();

    expect(document.documentElement.style.getPropertyValue('--color-primary')).toBe('');
  });
});
