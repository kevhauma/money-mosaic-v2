import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { DashboardLayoutSettingsRepository, type DashboardRowId } from '@/core/data-access';
import { DashboardCustomizePanelComponent } from './dashboard-customize-panel.component';

// Mirrors `DEFAULT_DASHBOARD_ROW_ORDER`, which the store resolves saved layouts against — a row
// added there (TICKET-STAT-29's `spending-heatmap`) belongs here too.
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

describe('DashboardCustomizePanelComponent', () => {
  let component: DashboardCustomizePanelComponent;
  let fixture: ComponentFixture<DashboardCustomizePanelComponent>;
  const repository = { get: vi.fn(), setRowOrder: vi.fn(), setHiddenRowIds: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    repository.get.mockResolvedValue({ id: 1, rowOrder: DEFAULT_ORDER, hiddenRowIds: [] });
    repository.setRowOrder.mockResolvedValue(1);
    repository.setHiddenRowIds.mockResolvedValue(1);

    await TestBed.configureTestingModule({
      imports: [DashboardCustomizePanelComponent],
      providers: [{ provide: DashboardLayoutSettingsRepository, useValue: repository }],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardCustomizePanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('lists every row, including hidden ones, in resolved order', () => {
    expect(component['rows']()).toEqual(DEFAULT_ORDER);
  });

  it('moveRow persists a swapped order through the store', async () => {
    component['moveRow']('weekday-weekend', 'up');
    await Promise.resolve();

    expect(repository.setRowOrder).toHaveBeenCalledExactlyOnceWith([
      'weekday-weekend',
      'stats',
      'category-breakdown',
      'category-comparison',
      'trend-chart',
      'top-transactions',
      'action-queue',
      'account-balance',
      'spending-heatmap',
    ]);
  });

  it('toggleHidden persists the hidden-row set through the store', async () => {
    component['toggleHidden']('action-queue');
    await Promise.resolve();

    expect(repository.setHiddenRowIds).toHaveBeenCalledExactlyOnceWith(['action-queue']);
  });

  it('reset restores the default order and unhides every row', async () => {
    component['reset']();

    // The hidden-rows write queues behind any toggle in flight (TICKET-NG-22), so it lands a tick later.
    await vi.waitFor(() => expect(repository.setHiddenRowIds).toHaveBeenCalledExactlyOnceWith([]));
    expect(repository.setRowOrder).toHaveBeenCalledExactlyOnceWith(DEFAULT_ORDER);
  });

  it('onDrop reorders rows by the dragged-to index and persists through the store', async () => {
    component['onDrop']({ previousIndex: 0, currentIndex: 2 } as never);
    await Promise.resolve();

    expect(repository.setRowOrder).toHaveBeenCalledExactlyOnceWith([
      'weekday-weekend',
      'category-breakdown',
      'stats',
      'category-comparison',
      'trend-chart',
      'top-transactions',
      'action-queue',
      'account-balance',
      'spending-heatmap',
    ]);
  });
});
