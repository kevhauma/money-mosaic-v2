# TICKET-NG-11 — The dashboard waits for its settings stores, so no write starts from unloaded defaults

- **Area:** Dashboard (feature-dashboard) — hydration gating
- **Released in:** _unreleased_
- **Type:** Bug fix
- **Traceability:** CR6-14 (dashboard part), CR6-A2; extends TICKET-SRV-06's hydration boundary; protects the dashboard layout (TICKET-STAT-14), comparison exclusions (FR-STAT-8) and heatmap exclusions (FR-STAT-15)

## User story

As a user whose dashboard settings failed to load, I want the dashboard to show the load error instead of the defaults, so hiding one row doesn't overwrite my saved layout with "only this row hidden".

## Description

The dashboard's hydration boundary waits only for transactions and accounts. Its layout, category-comparison and app settings stores start on defaults and keep them if their load fails. The next toggle builds a whole new list from those defaults and sends it, replacing what the server had.

## Current situation (as-is)

- [dashboard-overview.component.ts:100](../../../src/app/feature-dashboard/components/dashboard-overview/dashboard-overview.component.ts) — `hydration = hydrationOf(this.transactionsStore, this.accountsStore)`.
- [dashboard-layout-settings.store.ts:49-55](../../../src/app/feature-dashboard/dashboard-layout-settings.store.ts) — `toggleRowHidden` builds `hiddenRowIds` from `store.hiddenRowIds()` and sends the full list via `setHiddenRowIds`. With a failed load, hidden rows `[A, B]` on the server become `[X]` after hiding X.
- Same whole-list writes: `CategoryComparisonSettingsStore.setExcludedCategoryIds` ([category-comparison-settings.store.ts:35-38](../../../src/app/feature-dashboard/category-comparison-settings.store.ts)) and `AppSettingsStore.setHeatmapExcludedCategoryIds` ([app-settings.store.ts:84-90](../../../src/app/core/state/app-settings.store.ts)), each fed from the panel's current (default) list.
- The customize panel is outside the boundary ([dashboard-overview.component.html:227-229](../../../src/app/feature-dashboard/components/dashboard-overview/dashboard-overview.component.html)) and its toggle shows once transactions are loaded, whatever the layout store's state.
- [stats.store.ts:275-282](../../../src/app/feature-dashboard/stats.store.ts) — `statsInputsHydration()` already joins `CategoryComparisonSettingsStore` with the entity stores; the dashboard doesn't use it.

## Desired result (to-be)

- The dashboard's boundary joins `statsInputsHydration()` with `DashboardLayoutSettingsStore` and `AppSettingsStore`. A failed load of any of them shows the boundary's error and Retry, never default-driven content.
- The "Dashboard settings" toggle and the customize panel appear only once `DashboardLayoutSettingsStore` has hydrated.

## Acceptance criteria

- [x] `DashboardLayoutSettingsStore` load rejects: the dashboard shows the boundary error with Retry, no rows, and no "Dashboard settings" button; no `PATCH` to the layout settings is sent. (`dashboard-overview.component.ts` `hydration = hydrationOf(statsInputsHydration(), dashboardLayoutSettingsStore, appSettingsStore)`; the header toggle and the customize panel are gated on the new `hydrated()` in the template; `dashboard-overview.component.spec.ts` › "DashboardOverviewComponent waits for its settings stores (TICKET-NG-11)" "a rejected DashboardLayoutSettingsStore load…" asserts the server-unreachable message, Try again, no `mm-stat-card`, no settings button and zero `PATCH` calls on the fake API)
- [x] Same for a rejected `CategoryComparisonSettingsStore` or `AppSettingsStore` load. (same `it.each` in `dashboard-overview.component.spec.ts` › "DashboardOverviewComponent waits for its settings stores (TICKET-NG-11)", one case per store, same assertions)
- [x] Retry after the load succeeds renders the saved layout (e.g. rows `[A, B]` hidden stay hidden). (`dashboard-overview.component.spec.ts` › "DashboardOverviewComponent waits for its settings stores (TICKET-NG-11)" "Try again, once the load succeeds, renders the saved layout…": seeded `hiddenRowIds: ['stats', 'action-queue']`, first read rejected, Try again clicked; both rows stay absent, top-transactions renders, the settings button appears)
- [x] While those stores are loading, the boundary shows its skeleton. (`dashboard-overview.component.spec.ts` › "DashboardOverviewComponent waits for its settings stores (TICKET-NG-11)" "shows the skeleton and no settings button while a settings store is still loading": a never-resolving layout read leaves `mm-loading-skeleton`, no stat cards, no settings button)
- [x] Persistence stays in the stores/repositories; no component calls the API. (the diff touches only the component's hydration join and template gates, plus `HydratingStore.retry` widened to `() => unknown` in `shared/utils/hydration-status.ts` so a `HydrationStatus` nests inside `hydrationOf`; no store, repository or API code changed)
- [x] Component spec covers the failed-load and retry cases. (`dashboard-overview.component.spec.ts` › "DashboardOverviewComponent waits for its settings stores (TICKET-NG-11)", 5 tests; the existing "shows a skeleton, not a zero, while accounts are still loading" test now expects the whole-page skeleton, since transfers are part of `statsInputsHydration()`)
- [x] `ng lint`, `ng test`, `ng build --configuration development` pass. (2026-11-16: lint clean, 351 files / 4020 tests passed, development build complete)
- [ ] Live browser check: block `/api/settings/dashboardLayoutSettings` in devtools, load `/`, see the error; unblock, Retry, see the saved layout. — not ticked: the user waived the browser check for the v3_code_review_2 batch; ran headless in ticket-worker
- [x] Verified via the fallow skill and coding-conventions skill. (2026-11-16: `fallow dead-code --baseline` and `fallow health --complexity` both exit 0; follows coding-conventions "a page renders its stores' loading and error states" — joined with `hydrationOf`, wrapped in `mm-hydration-boundary`, repository mocked before the component is created)

## Notes

- Loans and future pages get the same gate in [TICKET-LOAN-19](../../loans/tickets/TICKET-LOAN-19-loan-pages-wait-for-data.md) and [TICKET-FUT-12](../../future/tickets/TICKET-FUT-12-future-page-waits-for-data.md) (forecast account scope is there).
- Lost clicks from two toggles within one round trip are [TICKET-NG-22](./TICKET-NG-22-list-toggles-keep-clicks.md); this ticket only stops writes from unloaded defaults.
