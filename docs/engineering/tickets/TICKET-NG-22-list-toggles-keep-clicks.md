# TICKET-NG-22 — Settings list toggles never lose a click

- **Area:** State (core/state, feature stores) — whole-list settings writes
- **Released in:** _unreleased_
- **Type:** Bug fix
- **Traceability:** CR6-27 (list-toggle part), CR6-A2; affects the dashboard layout (TICKET-STAT-14), income category selection (FR-INC-1), comparison and heatmap exclusions (FR-STAT-8, FR-STAT-15) and forecast account scope (TICKET-FUT-08)

## User story

As a user ticking two checkboxes quickly, I want both ticks saved, so the second click doesn't undo the first.

## Description

Every list toggle reads the whole list from client state, adds or removes one id, and sends the whole list. The store only updates after the reply, so a second click within one round trip starts from the same old list and its write drops the first click.

## Current situation (as-is)

- [dashboard-layout-settings.store.ts:49-55](../../../src/app/feature-dashboard/dashboard-layout-settings.store.ts) — `toggleRowHidden`: list from `store.hiddenRowIds()`, `await setHiddenRowIds(list)`, then `patchState`.
- [income.store.ts:245-260](../../../src/app/feature-income/income.store.ts) — `toggleIncomeCategory` builds `excluded` from `appSettingsStore.excludedIncomeCategoryIds()`; the smoothing toggle below it does the same.
- [forecast-controls.component.ts:119-124](../../../src/app/feature-future/components/forecast-controls/forecast-controls.component.ts) — the forecast scope checkbox builds the next set from `forecastStore.scopeAccountIds()`.
- Exclusion lists: [category-comparison-panel.component.ts:127-128](../../../src/app/feature-dashboard/components/category-comparison-panel/category-comparison-panel.component.ts) and [spending-heatmap-panel.component.ts:313-314](../../../src/app/feature-dashboard/components/spending-heatmap-panel/spending-heatmap-panel.component.ts) send the list the picker computed from the store's current value.
- Failure: hide rows X then Y within one round trip. Both writes start from `[]`; the server ends with `[Y]` and the store with `[Y]`.

## Desired result (to-be)

- A toggle applies to the latest list, including toggles still in flight: the store patches optimistically before the write (rolling back on failure), or the store serialises its writes so each starts from the previous one's result. One mechanism, shared by every list toggle above — not one per store.
- A failed write leaves the store matching the server and the failure visible (see TICKET-NG-13).

## Acceptance criteria

- [x] Hiding rows X then Y with the first write still pending ends with `[X, Y]` on the server and in the store. (Optimistic patch plus serialised writes, the to-be's two options combined: `src/app/shared/utils/optimistic-write.ts`, used by `DashboardLayoutSettingsStore.toggleRowHidden`. `dashboard-layout-settings.store.spec.ts` › "hiding two rows within one round trip saves both, in click order": the second PATCH waits for the first reply and sends `['stats', 'action-queue']`; the store holds the same list.)
- [x] Same for two income-category toggles, two forecast scope checkboxes, and two exclusion-picker changes. (The same `optimisticWrite` backs `AppSettingsStore.setExcludedIncomeCategoryIds` / `setSmoothedBonusCategoryIds` / `setHeatmapExcludedCategoryIds`, `CategoryComparisonSettingsStore.setExcludedCategoryIds` and `ForecastSettingsStore.setScopeAccountIds`; `IncomeStore.toggleIncomeCategory` now starts all its writes before awaiting any, so its list patches land before a second click reads. Specs: `income.store.spec.ts` › "two category toggles…" and "two smoothing toggles…", `forecast-settings.store.spec.ts` › "two scope ticks…", `category-comparison-settings.store.spec.ts` › "two picker changes…", `app-settings.store.spec.ts` › "two heatmap exclusions…". The components still build the next list from the store, which now already holds the pending click.)
- [x] A rejected write rolls the store back to the last server-confirmed list. (`optimisticWrite` restores the last confirmed value and drops writes queued behind the failed one, which were built on it; the rejection still reaches the caller and so `AppErrorHandler`'s notice (TICKET-NG-13). `optimistic-write.spec.ts` › "rolls back to the last confirmed list…" and "drops the writes queued behind a rejected one…"; a rollback case per store spec ("a rejected … rolls back…" in the dashboard-layout, category-comparison, forecast-settings, app-settings and income specs).)
- [x] Specs for each listed store cover the two-clicks-one-round-trip case with deferred repository promises. (The five store specs named above hold the first reply open with `deferred()` from `src/app/shared/utils/optimistic-write.testing.ts`; the helper's own spec also covers a hydration landing mid-flight being overwritten by the last reply.)
- [x] Persistence stays in stores/repositories; no component calls the API. (No component changed; the helper takes the repository method as `persist` from inside each store's `withMethods`; no `ApiClient`/`HttpClient` in the diff.)
- [x] `ng lint`, `ng test`, `ng build --configuration development` pass. (2026-11-16: lint "All files pass linting"; `ng test` 355 files / 4236 tests passed; dev build complete, only the pre-existing NG8113 warning on `IncomeSettingsPageComponent`. `dashboard-customize-panel.component.spec.ts` › "reset restores…" now `vi.waitFor`s the hidden-rows write, which queues one microtask later.)
- [ ] Live browser check: throttle to "Slow 3G", tick two dashboard rows hidden in quick succession, reload, both stay hidden. — not ticked: the user waived the browser check for this batch (v3 code review 2); ran headless in ticket-worker. The scenario is covered by the `dashboard-layout-settings.store.spec.ts` two-clicks case.
- [x] Verified via the fallow skill and coding-conventions skill. (2026-11-16: `fallow dead-code --baseline .fallow-baseline.json --fail-on-issues` and `fallow health --complexity … --fail-on-issues` both exit 0. Checked against coding-conventions by hand; the new rule — whole-list toggled settings use `optimisticWrite` — is recorded in `.claude/skills/coding-conventions/SKILL.md` (Settings) and the helper in `project-map`.)

## Notes

- CR6-A2 also suggests toggling on the server (send "add X"/"remove X" instead of the list). That needs new endpoints and is the bigger change; pick it only if the client fix can't be made reliable.
- Writes from unloaded defaults are a separate failure, fixed by gating: [TICKET-NG-11](./TICKET-NG-11-dashboard-waits-for-settings.md), LOAN-19, FUT-12.
