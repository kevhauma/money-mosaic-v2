import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  AccountsStore,
  CategoriesStore,
  ForecastSettingsStore,
  GoalsStore,
  TransactionsStore,
  TransfersStore,
} from '@/core/state';
import {
  HydrationBoundaryComponent,
  PageHeaderComponent,
  PaperComponent,
  PrivacyToggleComponent,
  TypographyComponent,
} from '@/shared/ui';
import { hydrationOf } from '@/shared/utils';
import { ForecastControlsComponent } from '../forecast-controls/forecast-controls.component';
import { GoalsPanelComponent } from '../goals-panel/goals-panel.component';
import { NetWorthProjectionChartComponent } from '../net-worth-projection-chart/net-worth-projection-chart.component';

/**
 * The `/future` page container (FR-FUT-3, TICKET-FUT-03) — the app's first forward-looking page,
 * and the stage TICKET-FUT-04's goals list, FUT-05's ETAs and FUT-07's projection render into.
 * Each section owns its own empty state, so the page holds none of its own.
 *
 * **This page has no date range, structurally.** It injects no `RangeStore` and renders no
 * switcher, because everything here looks forward from today; the *history* window that the
 * measured saving rate comes from is a per-section setting (TICKET-FUT-06), not a page range. That
 * is said out loud in the standfirst rather than left to be discovered, the way TICKET-REC-02 did
 * for the sections that never obeyed Explore's range.
 *
 * It sits in the sidebar's *Insights* group, so it carries `mm-privacy-toggle` from the start
 * (TICKET-PRIV-02) — the figures it will blur arrive with FUT-05.
 */
@Component({
  selector: 'app-future-overview',
  imports: [
    ForecastControlsComponent,
    GoalsPanelComponent,
    HydrationBoundaryComponent,
    NetWorthProjectionChartComponent,
    PageHeaderComponent,
    PaperComponent,
    PrivacyToggleComponent,
    TypographyComponent,
  ],
  templateUrl: './future-overview.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FutureOverviewComponent {
  /**
   * Every section reads these six (TICKET-FUT-12). The controls start on the built-in defaults, and
   * a click saves a whole value built from them, so no section renders until all six have answered.
   */
  protected readonly hydration = hydrationOf(
    inject(TransactionsStore),
    inject(TransfersStore),
    inject(AccountsStore),
    inject(CategoriesStore),
    inject(GoalsStore),
    inject(ForecastSettingsStore),
  );
}
