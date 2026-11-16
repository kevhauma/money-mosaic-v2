import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { DashboardLayoutSettingsRepository, type DashboardRowId } from '@/core/data-access';
import { deferred } from '@/shared/utils/optimistic-write.testing';
import { DashboardLayoutSettingsStore } from './dashboard-layout-settings.store';

// Mirrors `DEFAULT_DASHBOARD_ROW_ORDER`, which `resolveDashboardRowOrder` reconciles against —
// a row added there (TICKET-STAT-29's `spending-heatmap`) belongs here too.
const DEFAULT_ORDER: DashboardRowId[] = [
  'stats',
  'weekday-weekend',
  'category-breakdown',
  'category-comparison',
  'trend-chart',
  'top-transactions',
  'action-queue',
  'account-balance',
  'spending-heatmap',
];

describe('DashboardLayoutSettingsStore', () => {
  const repository = { get: vi.fn(), setRowOrder: vi.fn(), setHiddenRowIds: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    repository.get.mockResolvedValue({ id: 1, rowOrder: DEFAULT_ORDER, hiddenRowIds: [] });
    repository.setRowOrder.mockResolvedValue(1);
    repository.setHiddenRowIds.mockResolvedValue(1);

    TestBed.configureTestingModule({
      providers: [{ provide: DashboardLayoutSettingsRepository, useValue: repository }],
    });
  });

  it('defaults to the default row order with nothing hidden before hydrate resolves', () => {
    const store = TestBed.inject(DashboardLayoutSettingsStore);
    expect(store.rowOrder()).toEqual(DEFAULT_ORDER);
    expect(store.hiddenRowIds()).toEqual([]);
  });

  it('hydrate patches state from the repository', async () => {
    repository.get.mockResolvedValue({
      id: 1,
      rowOrder: ['action-queue', 'stats'],
      hiddenRowIds: ['stats'],
    });
    const store = TestBed.inject(DashboardLayoutSettingsStore);

    await store.hydrate();

    expect(store.rowOrder()).toEqual(['action-queue', 'stats']);
    expect(store.hiddenRowIds()).toEqual(['stats']);
  });

  it('reorderRow persists the swapped order through the repository and updates local state', async () => {
    const store = TestBed.inject(DashboardLayoutSettingsStore);

    await store.reorderRow('weekday-weekend', 'up');

    const expected = [
      'weekday-weekend',
      'stats',
      'category-breakdown',
      'category-comparison',
      'trend-chart',
      'top-transactions',
      'action-queue',
      'account-balance',
      'spending-heatmap',
    ];
    expect(repository.setRowOrder).toHaveBeenCalledExactlyOnceWith(expected);
    expect(store.rowOrder()).toEqual(expected);
  });

  it('setRowOrder persists a full drag-and-drop reorder through the repository', async () => {
    const store = TestBed.inject(DashboardLayoutSettingsStore);
    const dropped: DashboardRowId[] = ['account-balance', ...DEFAULT_ORDER.slice(0, -1)];

    await store.setRowOrder(dropped);

    expect(repository.setRowOrder).toHaveBeenCalledExactlyOnceWith(dropped);
    expect(store.rowOrder()).toEqual(dropped);
  });

  it('toggleRowHidden hides a visible row and persists through the repository', async () => {
    const store = TestBed.inject(DashboardLayoutSettingsStore);

    await store.toggleRowHidden('action-queue');

    expect(repository.setHiddenRowIds).toHaveBeenCalledExactlyOnceWith(['action-queue']);
    expect(store.hiddenRowIds()).toEqual(['action-queue']);
  });

  it('toggleRowHidden unhides an already-hidden row', async () => {
    repository.get.mockResolvedValue({
      id: 1,
      rowOrder: DEFAULT_ORDER,
      hiddenRowIds: ['action-queue'],
    });
    const store = TestBed.inject(DashboardLayoutSettingsStore);
    await store.hydrate();

    await store.toggleRowHidden('action-queue');

    expect(repository.setHiddenRowIds).toHaveBeenCalledExactlyOnceWith([]);
    expect(store.hiddenRowIds()).toEqual([]);
  });

  it('hiding two rows within one round trip saves both, in click order (TICKET-NG-22)', async () => {
    const store = TestBed.inject(DashboardLayoutSettingsStore);
    await store.hydrate();
    const first = deferred();
    repository.setHiddenRowIds.mockReturnValueOnce(first.promise);

    const hideX = store.toggleRowHidden('stats');
    const hideY = store.toggleRowHidden('action-queue');

    expect(store.hiddenRowIds()).toEqual(['stats', 'action-queue']);
    await vi.waitFor(() =>
      expect(repository.setHiddenRowIds).toHaveBeenCalledExactlyOnceWith(['stats']),
    );
    first.resolve(1);
    await Promise.all([hideX, hideY]);

    expect(repository.setHiddenRowIds).toHaveBeenLastCalledWith(['stats', 'action-queue']);
    expect(store.hiddenRowIds()).toEqual(['stats', 'action-queue']);
  });

  it('a rejected toggle rolls the hidden rows back to the last saved list (TICKET-NG-22)', async () => {
    const store = TestBed.inject(DashboardLayoutSettingsStore);
    await store.hydrate();
    await store.toggleRowHidden('stats');
    repository.setHiddenRowIds.mockRejectedValueOnce(new Error('500'));

    await expect(store.toggleRowHidden('action-queue')).rejects.toThrow('500');

    expect(store.hiddenRowIds()).toEqual(['stats']);
  });

  it('resetToDefault restores the default order and unhides every row, persisting both', async () => {
    repository.get.mockResolvedValue({
      id: 1,
      rowOrder: ['action-queue', 'stats'],
      hiddenRowIds: ['stats'],
    });
    const store = TestBed.inject(DashboardLayoutSettingsStore);
    await store.hydrate();

    await store.resetToDefault();

    expect(repository.setRowOrder).toHaveBeenCalledExactlyOnceWith(DEFAULT_ORDER);
    expect(repository.setHiddenRowIds).toHaveBeenCalledExactlyOnceWith([]);
    expect(store.rowOrder()).toEqual(DEFAULT_ORDER);
    expect(store.hiddenRowIds()).toEqual([]);
  });

  it('hydrates itself on first injection without a caller invoking hydrate() (TICKET-PERF-07)', async () => {
    const store = TestBed.inject(DashboardLayoutSettingsStore);

    await store.hydrate();

    expect(repository.get).toHaveBeenCalledTimes(1);
    expect(store.rowOrder()).toEqual(DEFAULT_ORDER);
  });

  it('is idempotent: double injection and repeated calls all resolve without re-fetching', async () => {
    const store = TestBed.inject(DashboardLayoutSettingsStore);

    await Promise.all([store.hydrate(), store.hydrate()]);
    await store.hydrate();

    expect(repository.get).toHaveBeenCalledTimes(1);
  });
});
