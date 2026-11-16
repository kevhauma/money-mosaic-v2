# Dependency graph reference

Full import graph of `src/app`, generated with `dependency-cruiser`, for Claude to consult
when tracing what imports what without re-grepping the tree by hand.

## Scope

Unlike the human-facing overview in [`reports/dependency-graph.html`](../reports/dependency-graph.html)
(which collapses each `feature-*` folder to a single node and stops one folder into
`core`/`shared`), this graph goes three folder levels deeper on both tiers — up to 4 folders
below `src/app` — which is enough to reach individual files in most feature/core/shared
subtrees.

<!-- GENERATED:STATS:START -->
- 493 leaf nodes, 1581 edges.
<!-- GENERATED:STATS:END -->

- `*.spec.ts` and `node_modules` are excluded.
- Node IDs are dependency-cruiser's internal short hashes (`4`, `2K`, `6N`, ...) — read them
  via the `subgraph`/node label text, not the ID itself.
- An edge collapsed at a folder boundary (rare here, since most subtrees fit within 4 levels)
  means _something_ inside that folder imports the target, not necessarily its `index.ts`.

## Regenerate

```bash
depcruise src/app \
  --config .dependency-cruiser.cjs \
  --collapse '^src/app/(?:core|shared)/[^/]+/[^/]+/[^/]+/[^/]+|^src/app/(?:core|shared)/[^/]+/[^/]+/[^/]+|^src/app/(?:core|shared)/[^/]+/[^/]+|^src/app/(?:core|shared)/[^/]+|^src/app/[^/]+/[^/]+/[^/]+/[^/]+|^src/app/[^/]+/[^/]+/[^/]+|^src/app/[^/]+/[^/]+|^src/app/[^/]+' \
  --output-type mermaid \
  --output-to reports/dependency-graph-deep.mmd
```

## Graph

```mermaid
flowchart LR

subgraph 0["src"]
subgraph 1["app"]
subgraph 2["core"]
subgraph 3["accounts"]
4["account-deletion.service.ts"]
5["index.ts"]
6["joint-owner-lookup.ts"]
end
subgraph 7["auth"]
8["admin-users-api.service.ts"]
9["admin.guard.ts"]
A["auth-api.service.ts"]
B["auth-endpoints.ts"]
C["auth-errors.ts"]
D["auth.guard.ts"]
E["auth.interceptor.ts"]
F["index.ts"]
G["public-user.ts"]
H["session.store.ts"]
end
subgraph I["categorisation"]
J["category-applicability.ts"]
K["co-owner-contribution.service.ts"]
L["co-owner-contribution.ts"]
M["index.ts"]
N["rule-matching.ts"]
O["rules-engine.service.ts"]
end
subgraph P["data-access"]
Q["accounts.repository.ts"]
R["api-client.testing.ts"]
S["api-client.ts"]
T["app-settings.repository.ts"]
U["binary-artifact.ts"]
V["categories.repository.ts"]
W["category-comparison-settings.repository.ts"]
X["category-model.repository.ts"]
Y["dashboard-layout-settings.repository.ts"]
Z["data-management.repository.ts"]
10["entities.ts"]
11["fake-api.testing.ts"]
12["forecast-settings.repository.ts"]
13["goals.repository.ts"]
14["import-batches.repository.ts"]
15["index.ts"]
16["loans.repository.ts"]
17["mapping-profiles.repository.ts"]
18["recurring-overrides.repository.ts"]
19["rules.repository.ts"]
1A["salary-metadata.repository.ts"]
1B["seed-data.ts"]
1C["transactions.repository.ts"]
1D["transfer-settings.repository.ts"]
1E["transfers.repository.ts"]
1F["ui-preferences.repository.ts"]
end
subgraph 1G["failure-notice"]
1H["app-error-handler.ts"]
1I["failure-message.ts"]
1J["failure-notice.service.ts"]
1K["index.ts"]
end
subgraph 1L["import"]
1M["account-detection.ts"]
1N["column-guess.ts"]
1O["csv-import.service.ts"]
1P["csv-parse.ts"]
1Q["csv-parse.worker.ts"]
1R["csv-row-mapper.ts"]
1S["csv-worker.types.ts"]
1T["import.service.ts"]
1U["index.ts"]
1V["reading-guess.ts"]
end
subgraph 1W["layout"]
subgraph 1X["app-shell"]
1Y["app-shell.component.ts"]
end
1Z["app-title.strategy.ts"]
subgraph 20["backup-reminder"]
21["backup-reminder.component.ts"]
end
subgraph 22["default-password-notice"]
23["default-password-notice.component.ts"]
end
24["index.ts"]
end
subgraph 25["links"]
26["external-links.ts"]
27["index.ts"]
end
subgraph 28["loans"]
29["amortization.ts"]
2A["index.ts"]
2B["loan-progress.ts"]
2C["what-if.ts"]
end
subgraph 2D["ml"]
2E["category-model.worker.ts"]
2F["category-model.worker.types.ts"]
2G["feature-hashing.ts"]
2H["index.ts"]
2I["model-config.ts"]
2J["rule-proposal-mining.ts"]
2K["training-window.ts"]
end
subgraph 2L["onboarding"]
2M["backup-reminder.service.ts"]
2N["home-redirect.guard.ts"]
2O["index.ts"]
2P["mark-visited.guard.ts"]
2Q["visited.service.ts"]
end
subgraph 2R["qr-sync"]
2S["index.ts"]
2T["qr-camera-scanner.ts"]
2U["qr-code-renderer.ts"]
2V["qr-frames.ts"]
2W["qr-payload-codec.ts"]
2X["qr-sync.service.ts"]
2Y["qr-transfer-payload.ts"]
end
subgraph 2Z["server-status"]
30["index.ts"]
31["server-status.interceptor.ts"]
32["server-status.service.ts"]
subgraph 33["server-unreachable"]
34["server-unreachable.component.ts"]
end
35["transport-failure.ts"]
end
subgraph 36["state"]
37["accounts.store.ts"]
38["app-settings.store.ts"]
39["categories.store.ts"]
3A["chart-options-control.ts"]
3B["chart-options.store.ts"]
3C["forecast-settings.store.ts"]
3D["goals.store.ts"]
3E["import-batches.store.ts"]
3F["index.ts"]
3G["page-range-control.ts"]
3H["range-state.store.ts"]
3I["transactions.store.ts"]
3J["transfer-settings.store.ts"]
3K["transfers.store.ts"]
end
subgraph 3L["stats"]
3M["account-balance-history.ts"]
3N["account-balance-trend.ts"]
3O["annual-lump-sum-smoothing.ts"]
3P["category-breakdown.ts"]
3Q["category-composition-trend.ts"]
3R["category-cycle-heatmap.ts"]
3S["category-expense-transactions.ts"]
3T["category-kind-contribution.ts"]
3U["category-period-comparison.ts"]
3V["chart-zoom-window.ts"]
3W["classify-for-stats.ts"]
3X["classify-joint-leg.ts"]
3Y["day-transactions.ts"]
3Z["embedded-bonus-smoothing.ts"]
40["full-history-range.ts"]
41["goal-affordability.ts"]
42["granularity-for-span.ts"]
43["gross-net-growth.ts"]
44["gross-net-ratio.ts"]
45["income-category-series.ts"]
46["income-events.ts"]
47["income-gap-detection.ts"]
48["income-growth.ts"]
49["income-step-change-detection.ts"]
4A["index.ts"]
4B["joint-account-stake.ts"]
4C["joint-contributor-breakdown.ts"]
4D["money-flow-graph.ts"]
4E["multi-year-income-comparison.ts"]
4F["net-margin.ts"]
4G["net-worth-projection.ts"]
4H["period-stats.ts"]
4I["period-window.ts"]
4J["periodized-rate.ts"]
4K["recurring-payments.ts"]
4L["recurring-projection.ts"]
4M["required-saving-rate.ts"]
4N["saving-velocity.ts"]
4O["spending-mosaic.ts"]
4P["top-transactions.ts"]
4Q["transfer-flows.ts"]
4R["wage-change-detection.ts"]
4S["weekday-weekend-split.ts"]
4T["year-over-year.ts"]
4U["yearly-income-summary.ts"]
end
subgraph 4V["store-reset"]
4W["index.ts"]
4X["store-reset.service.ts"]
4Y["with-hydration.ts"]
end
subgraph 4Z["theme"]
50["accent-colors.ts"]
51["index.ts"]
52["theme-styles.ts"]
53["theme.service.ts"]
end
subgraph 54["transactions"]
55["attribution-override.ts"]
56["index.ts"]
57["nullify-transaction.ts"]
58["transaction-deletion.service.ts"]
end
subgraph 59["transfers"]
5A["index.ts"]
5B["transfer-cleanup-result.ts"]
5C["transfer-counterpart.ts"]
5D["transfer-linking.service.ts"]
5E["transfer-matching.service.ts"]
5F["transfer-matching.ts"]
end
subgraph 5G["ui-preferences"]
5H["index.ts"]
5I["ui-preferences.service.ts"]
5J["ui-preferences.testing.ts"]
end
end
subgraph 5K["feature-accounts"]
5L["account-card-vm.ts"]
5M["account-icons.ts"]
5N["account-list-order.ts"]
5O["account-types.ts"]
5P["accounts.routes.ts"]
5Q["balance-day-tooltip.ts"]
5R["balance-trend-signals.ts"]
subgraph 5S["components"]
subgraph 5T["account-balance-block"]
5U["account-balance-block.component.ts"]
end
subgraph 5V["account-balance-chart"]
5W["account-balance-chart.component.ts"]
end
subgraph 5X["account-balance-history-chart"]
5Y["account-balance-history-chart.component.ts"]
end
subgraph 5Z["account-card"]
60["account-card.component.ts"]
end
subgraph 61["account-form"]
62["account-form.component.ts"]
end
subgraph 63["account-insights"]
64["account-insights.component.ts"]
end
subgraph 65["accounts-detail"]
66["accounts-detail.component.ts"]
end
subgraph 67["accounts-overview"]
68["accounts-overview.component.ts"]
end
69["index.ts"]
end
6A["index.ts"]
6B["last-import-status.ts"]
end
subgraph 6C["feature-auth"]
6D["admin-user-row.ts"]
6E["admin-users.store.ts"]
6F["admin.routes.ts"]
6G["auth.routes.ts"]
subgraph 6H["components"]
subgraph 6I["admin-create-account-dialog"]
6J["admin-create-account-dialog.component.ts"]
end
subgraph 6K["admin-reset-password-dialog"]
6L["admin-reset-password-dialog.component.ts"]
end
subgraph 6M["admin-user-actions"]
6N["admin-user-actions.component.ts"]
end
subgraph 6O["admin-users-page"]
6P["admin-users-page.component.ts"]
end
6Q["index.ts"]
subgraph 6R["login-page"]
6S["login-page.component.ts"]
end
end
6T["index.ts"]
end
subgraph 6U["feature-categories"]
6V["categories.routes.ts"]
6W["category-icons.ts"]
6X["category-model.service.ts"]
6Y["category-model.store.ts"]
6Z["category-row-vm.ts"]
subgraph 70["components"]
subgraph 71["categories-overview"]
72["categories-overview.component.ts"]
end
subgraph 73["category-form"]
74["category-form.component.ts"]
end
75["index.ts"]
subgraph 76["rule-condition-row"]
77["rule-condition-row.component.ts"]
end
subgraph 78["rule-filters"]
79["rule-filters.component.ts"]
end
subgraph 7A["rule-form"]
7B["rule-form.component.ts"]
end
subgraph 7C["rule-share-bar"]
7D["rule-share-bar.component.ts"]
end
subgraph 7E["rules-overview"]
7F["rules-overview.component.ts"]
end
end
7G["index.ts"]
7H["rule-condition-editor.ts"]
7I["rule-filters.ts"]
7J["rule-labels.ts"]
7K["rule-share.ts"]
7L["rule-summary.ts"]
7M["rules.store.ts"]
end
subgraph 7N["feature-changelog"]
7O["changelog.routes.ts"]
subgraph 7P["components"]
subgraph 7Q["changelog-entry-row"]
7R["changelog-entry-row.component.ts"]
end
subgraph 7S["changelog-page"]
7T["changelog-page.component.ts"]
end
7U["index.ts"]
end
subgraph 7V["data"]
7W["changelog-entries.ts"]
7X["roadmap-entries.ts"]
end
7Y["group-changelog-entries.ts"]
7Z["group-roadmap-entries.ts"]
80["index.ts"]
end
subgraph 81["feature-dashboard"]
82["category-comparison-settings.store.ts"]
83["category-comparison-vm.ts"]
subgraph 84["components"]
subgraph 85["account-balance-strip"]
86["account-balance-strip.component.ts"]
end
subgraph 87["action-queue-panel"]
88["action-queue-panel.component.ts"]
end
subgraph 89["category-breakdown-panel"]
8A["category-breakdown-panel.component.ts"]
end
subgraph 8B["category-comparison-panel"]
8C["category-comparison-panel.component.ts"]
end
subgraph 8D["category-exclusion-dropdown"]
8E["category-exclusion-dropdown.component.ts"]
end
subgraph 8F["comparison-category-card"]
8G["comparison-category-card.component.ts"]
end
subgraph 8H["dashboard-customize-panel"]
8I["dashboard-customize-panel.component.ts"]
end
subgraph 8J["dashboard-overview"]
8K["dashboard-overview.component.ts"]
end
8L["index.ts"]
subgraph 8M["spending-heatmap-panel"]
8N["spending-heatmap-panel.component.ts"]
end
subgraph 8O["top-transactions-panel"]
8P["top-transactions-panel.component.ts"]
end
subgraph 8Q["trend-chart-panel"]
8R["trend-chart-panel.component.ts"]
end
subgraph 8S["weekday-weekend-split-panel"]
8T["weekday-weekend-split-panel.component.ts"]
end
end
8U["dashboard-layout-settings.store.ts"]
8V["dashboard-row-order.ts"]
8W["dashboard.routes.ts"]
8X["index.ts"]
8Y["stats-scope.ts"]
8Z["stats.store.ts"]
90["transfer-categories.ts"]
end
subgraph 91["feature-data-management"]
subgraph 92["components"]
subgraph 93["data-management-overview"]
94["data-management-overview.component.ts"]
end
95["index.ts"]
subgraph 96["qr-receive-dialog"]
97["qr-receive-dialog.component.ts"]
end
subgraph 98["qr-send-dialog"]
99["qr-send-dialog.component.ts"]
end
end
9A["index.ts"]
end
subgraph 9B["feature-explore"]
subgraph 9C["components"]
subgraph 9D["explore-overview"]
9E["explore-overview.component.ts"]
end
9F["index.ts"]
subgraph 9G["money-flow-panel"]
9H["money-flow-panel.component.ts"]
end
subgraph 9I["spending-mosaic-panel"]
9J["spending-mosaic-panel.component.ts"]
end
end
9K["explore.routes.ts"]
9L["index.ts"]
end
subgraph 9M["feature-future"]
subgraph 9N["components"]
subgraph 9O["forecast-controls"]
9P["forecast-controls.component.ts"]
end
subgraph 9Q["forecast-notice"]
9R["forecast-notice.component.ts"]
end
subgraph 9S["future-overview"]
9T["future-overview.component.ts"]
end
subgraph 9U["goal-form"]
9V["goal-form.component.ts"]
end
subgraph 9W["goal-row"]
9X["goal-row.component.ts"]
end
subgraph 9Y["goals-panel"]
9Z["goals-panel.component.ts"]
end
A0["index.ts"]
subgraph A1["net-worth-projection-chart"]
A2["net-worth-projection-chart.component.ts"]
end
subgraph A3["projection-figure-table"]
A4["projection-figure-table.component.ts"]
end
end
A5["forecast-chart-copy.ts"]
A6["forecast-controls-vm.ts"]
A7["forecast-notices.ts"]
A8["forecast.store.ts"]
A9["future.routes.ts"]
AA["goal-row-vm.ts"]
AB["index.ts"]
AC["net-worth-projection-chart-option.ts"]
AD["projection-accessible-row.ts"]
end
subgraph AE["feature-help"]
subgraph AF["components"]
subgraph AG["faq-page"]
AH["faq-page.component.ts"]
end
subgraph AI["guide-detail"]
AJ["guide-detail.component.ts"]
end
subgraph AK["guide-steps"]
AL["guide-steps.component.ts"]
end
subgraph AM["guides-index"]
AN["guides-index.component.ts"]
end
AO["index.ts"]
end
subgraph AP["data"]
AQ["faq.ts"]
AR["guides.ts"]
end
AS["help.routes.ts"]
AT["index.ts"]
end
subgraph AU["feature-home"]
subgraph AV["components"]
subgraph AW["home-landing"]
AX["home-landing.component.ts"]
end
AY["index.ts"]
end
AZ["home.routes.ts"]
B0["index.ts"]
end
subgraph B1["feature-import"]
B2["column-mapping.ts"]
B3["column-statements.ts"]
subgraph B4["components"]
subgraph B5["account-draft-editor"]
B6["account-draft-editor.component.ts"]
end
subgraph B7["batch-wait-card"]
B8["batch-wait-card.component.ts"]
end
subgraph B9["import-column-row"]
BA["import-column-row.component.ts"]
end
subgraph BB["import-columns-section"]
BC["import-columns-section.component.ts"]
end
subgraph BD["import-history"]
BE["import-history.component.ts"]
end
subgraph BF["import-map-step"]
BG["import-map-step.component.ts"]
end
subgraph BH["import-preview-step"]
BI["import-preview-step.component.ts"]
end
subgraph BJ["import-reading-lines"]
BK["import-reading-lines.component.ts"]
end
subgraph BL["import-reading-section"]
BM["import-reading-section.component.ts"]
end
subgraph BN["import-select-step"]
BO["import-select-step.component.ts"]
end
subgraph BP["import-what-changed"]
BQ["import-what-changed.component.ts"]
end
subgraph BR["import-wizard"]
BS["import-wizard.component.ts"]
end
BT["index.ts"]
subgraph BU["queued-file-row"]
BV["queued-file-row.component.ts"]
end
end
BW["duplicate-scan.ts"]
BX["import-history-rows.ts"]
BY["import-queue.ts"]
BZ["import-what-changed.ts"]
C0["import-wizard-session.ts"]
C1["import.routes.ts"]
C2["index.ts"]
C3["mapping-profiles.store.ts"]
C4["reading-statements.ts"]
end
subgraph C5["feature-income"]
C6["career-start-date.ts"]
subgraph C7["components"]
subgraph C8["income-career-start"]
C9["income-career-start.component.ts"]
end
subgraph CA["income-category-checklist"]
CB["income-category-checklist.component.ts"]
end
subgraph CC["income-chart-cell"]
CD["income-chart-cell.component.ts"]
end
subgraph CE["income-events-sidebar"]
CF["income-events-sidebar.component.ts"]
end
subgraph CG["income-gross-color"]
CH["income-gross-color.component.ts"]
end
subgraph CI["income-gross-net-section"]
CJ["income-gross-net-section.component.ts"]
end
subgraph CK["income-growth-panel"]
CL["income-growth-panel.component.ts"]
end
subgraph CM["income-inference-note"]
CN["income-inference-note.component.ts"]
end
subgraph CO["income-lump-sum-checklist"]
CP["income-lump-sum-checklist.component.ts"]
end
subgraph CQ["income-main-category"]
CR["income-main-category.component.ts"]
end
subgraph CS["income-overview"]
CT["income-overview.component.ts"]
end
subgraph CU["income-settings-page"]
CV["income-settings-page.component.ts"]
end
subgraph CW["income-yearly-panel"]
CX["income-yearly-panel.component.ts"]
end
CY["index.ts"]
subgraph CZ["salary-details-page"]
D0["salary-details-page.component.ts"]
end
subgraph D1["salary-metadata-table"]
D2["salary-metadata-table.component.ts"]
end
subgraph D3["salary-month-modal"]
D4["salary-month-modal.component.ts"]
end
end
D5["gross-net-chart-options.ts"]
D6["income-category-vm.ts"]
D7["income-event-vm.ts"]
D8["income-granularity.ts"]
D9["income.routes.ts"]
DA["income.store.ts"]
DB["index.ts"]
DC["salary-metadata-edit.ts"]
DD["salary-metadata-rows.ts"]
end
subgraph DE["feature-learning"]
subgraph DF["components"]
DG["index.ts"]
subgraph DH["learning-overview"]
DI["learning-overview.component.ts"]
end
subgraph DJ["model-status-badge"]
DK["model-status-badge.component.ts"]
end
subgraph DL["model-status"]
DM["model-status.component.ts"]
end
subgraph DN["rule-proposals"]
DO["rule-proposals.component.ts"]
end
subgraph DP["suggestions-table"]
DQ["suggestions-table.component.ts"]
end
end
DR["index.ts"]
DS["learning.routes.ts"]
DT["model-status-display.ts"]
end
subgraph DU["feature-loans"]
subgraph DV["components"]
DW["index.ts"]
subgraph DX["loan-amortization-table"]
DY["loan-amortization-table.component.ts"]
end
subgraph DZ["loan-balance-chart"]
E0["loan-balance-chart.component.ts"]
end
subgraph E1["loan-card"]
E2["loan-card.component.ts"]
end
subgraph E3["loan-composition-chart"]
E4["loan-composition-chart.component.ts"]
end
subgraph E5["loan-detail"]
E6["loan-detail.component.ts"]
end
subgraph E7["loan-form"]
E8["loan-form.component.ts"]
end
subgraph E9["loan-payments-list"]
EA["loan-payments-list.component.ts"]
end
subgraph EB["loan-what-if"]
EC["loan-what-if.component.ts"]
end
subgraph ED["loans-overview"]
EE["loans-overview.component.ts"]
end
end
EF["index.ts"]
EG["loan-card-vm.ts"]
EH["loan-schedule-status.ts"]
EI["loan-types.ts"]
EJ["loan-what-if-vm.ts"]
EK["loans.routes.ts"]
EL["loans.store.ts"]
end
subgraph EM["feature-recurring"]
EN["bills-calendar-vm.ts"]
subgraph EO["components"]
subgraph EP["bills-calendar"]
EQ["bills-calendar.component.ts"]
end
subgraph ER["bills-day-list"]
ES["bills-day-list.component.ts"]
end
subgraph ET["bills-month-grid"]
EU["bills-month-grid.component.ts"]
end
EV["index.ts"]
subgraph EW["recurring-dismissed-list"]
EX["recurring-dismissed-list.component.ts"]
end
subgraph EY["recurring-overview"]
EZ["recurring-overview.component.ts"]
end
subgraph F0["recurring-payments-panel"]
F1["recurring-payments-panel.component.ts"]
end
end
F2["index.ts"]
F3["recurring-overrides.ts"]
F4["recurring-payments-row-vm.ts"]
F5["recurring-series.store.ts"]
F6["recurring.routes.ts"]
end
subgraph F7["feature-settings"]
subgraph F8["components"]
subgraph F9["account-password-form"]
FA["account-password-form.component.ts"]
end
FB["index.ts"]
subgraph FC["mapping-profile-form"]
FD["mapping-profile-form.component.ts"]
end
subgraph FE["settings-about-section"]
FF["settings-about-section.component.ts"]
end
subgraph FG["settings-account-section"]
FH["settings-account-section.component.ts"]
end
subgraph FI["settings-currency-locale-section"]
FJ["settings-currency-locale-section.component.ts"]
end
subgraph FK["settings-data-section"]
FL["settings-data-section.component.ts"]
end
subgraph FM["settings-import-mappings-section"]
FN["settings-import-mappings-section.component.ts"]
end
subgraph FO["settings-mcp-tokens-section"]
FP["settings-mcp-tokens-section.component.ts"]
end
subgraph FQ["settings-overview"]
FR["settings-overview.component.ts"]
end
subgraph FS["settings-privacy-section"]
FT["settings-privacy-section.component.ts"]
end
subgraph FU["settings-reporting-section"]
FV["settings-reporting-section.component.ts"]
end
subgraph FW["settings-theme-section"]
FX["settings-theme-section.component.ts"]
end
end
FY["index.ts"]
FZ["settings.routes.ts"]
end
subgraph G0["feature-transactions"]
G1["category-picker.ts"]
subgraph G2["components"]
subgraph G3["attribution-override-fieldset"]
G4["attribution-override-fieldset.component.ts"]
end
subgraph G5["category-select-cell"]
G6["category-select-cell.component.ts"]
end
G7["index.ts"]
subgraph G8["transaction-bulk-bar"]
G9["transaction-bulk-bar.component.ts"]
end
subgraph GA["transaction-card"]
GB["transaction-card.component.ts"]
end
subgraph GC["transaction-edit-form"]
GD["transaction-edit-form.component.ts"]
end
subgraph GE["transaction-filters"]
GF["transaction-filters.component.ts"]
end
subgraph GG["transaction-row"]
GH["transaction-row.component.ts"]
end
subgraph GI["transactions-overview"]
GJ["transactions-overview.component.ts"]
end
subgraph GK["transfer-review"]
GL["transfer-review.component.ts"]
end
end
GM["index.ts"]
GN["transaction-filters.ts"]
GO["transaction-row-vm.ts"]
GP["transactions.routes.ts"]
GQ["transfer-label.ts"]
end
subgraph GR["shared"]
subgraph GS["echarts"]
GT["bucketed-axis-option.ts"]
GU["chart-theme.ts"]
GV["echarts-jsdom.testing.ts"]
GW["echarts-setup.ts"]
GX["index.ts"]
GY["legend-option.ts"]
GZ["tooltip-formatter.ts"]
end
subgraph H0["ui"]
subgraph H1["absolute-range-panel"]
H2["absolute-range-panel.component.ts"]
end
subgraph H3["alert"]
H4["alert.component.ts"]
end
subgraph H5["badge"]
H6["badge.component.ts"]
end
subgraph H7["button"]
H8["button.component.ts"]
end
subgraph H9["collapse"]
HA["collapse.component.ts"]
end
subgraph HB["confirm-dialog"]
HC["confirm-dialog.component.ts"]
end
subgraph HD["cycle-picker"]
HE["cycle-picker.component.ts"]
end
subgraph HF["date-range-input"]
HG["date-range-input.component.ts"]
end
subgraph HH["divider"]
HI["divider.component.ts"]
end
subgraph HJ["dropdown"]
HK["dropdown.component.ts"]
end
subgraph HL["empty-state"]
HM["empty-state.component.ts"]
end
subgraph HN["fieldset"]
HO["fieldset.component.ts"]
end
subgraph HP["flex"]
HQ["flex.component.ts"]
end
subgraph HR["granularity-picker"]
HS["granularity-picker.component.ts"]
end
subgraph HT["hydration-boundary"]
HU["hydration-boundary.component.ts"]
end
HV["index.ts"]
subgraph HW["input"]
HX["input.component.ts"]
end
subgraph HY["label"]
HZ["label.component.ts"]
end
subgraph I0["loading-skeleton"]
I1["loading-skeleton.component.ts"]
end
subgraph I2["modal"]
I3["mm-modal.component.ts"]
end
subgraph I4["page-header"]
I5["page-header.component.ts"]
end
subgraph I6["paginator"]
I7["paginator.component.ts"]
end
subgraph I8["paper"]
I9["paper.component.ts"]
end
subgraph IA["privacy-blur"]
IB["privacy-blur.component.ts"]
end
subgraph IC["privacy-toggle"]
ID["privacy-toggle.component.ts"]
end
subgraph IE["range-picker"]
IF["range-picker.component.ts"]
end
subgraph IG["select"]
IH["select.component.ts"]
end
subgraph II["stat-card"]
IJ["stat-card.component.ts"]
end
subgraph IK["table"]
IL["table.component.ts"]
end
subgraph IM["tabs"]
IN["tabs.component.ts"]
end
subgraph IO["typography"]
IP["typography.component.ts"]
end
end
subgraph IQ["utils"]
IR["calendar-cycles.ts"]
IS["compact-viewport.ts"]
IT["confidence-color.ts"]
IU["confirm-state.ts"]
IV["currency-format.ts"]
IW["currency-symbol-presets.ts"]
IX["daisy-classes.ts"]
IY["date-buckets.ts"]
IZ["date-format.pipe.ts"]
J0["date-format.ts"]
J1["debounced-text.ts"]
J2["download-json.ts"]
J3["fingerprint.ts"]
J4["format-settings.testing.ts"]
J5["format-settings.ts"]
J6["hidden-amount.ts"]
J7["hydration-status.ts"]
J8["iban.ts"]
J9["index.ts"]
JA["link-control-to-setting.ts"]
JB["locale-presets.ts"]
JC["money-color.ts"]
JD["number-format.ts"]
JE["pagination.ts"]
JF["percentage.ts"]
JG["quick-ranges.ts"]
JH["range-expression.ts"]
JI["search-params.ts"]
JJ["selection-model.ts"]
JK["signed-amount.pipe.ts"]
JL["sortable.ts"]
JM["structural-filters.ts"]
JN["theme-hooks.ts"]
JO["unrendered-markup.testing.ts"]
subgraph JP["validators"]
JQ["iban.validator.ts"]
JR["percentage.validator.ts"]
end
JS["with-archivable.ts"]
JT["with-persisted-crud.ts"]
end
end
end
end
4-->15
4-->5A
5-->4
5-->6
6-->15
6-->J9
8-->B
8-->G
9-->H
A-->B
A-->G
D-->H
E-->B
E-->H
F-->8
F-->9
F-->A
F-->C
F-->D
F-->E
F-->G
F-->H
H-->A
H-->C
H-->G
H-->30
H-->4W
J-->15
K-->L
K-->15
L-->5
L-->15
M-->J
M-->L
M-->K
M-->N
M-->O
O-->N
O-->15
Q-->S
Q-->10
S-->30
T-->S
T-->10
T-->1B
T-->51
T-->J9
V-->S
V-->10
W-->S
W-->10
W-->1B
X-->S
X-->U
X-->10
X-->1B
Y-->S
Y-->10
Y-->1B
Z-->S
12-->S
12-->10
12-->1B
12-->4A
13-->S
13-->10
14-->S
14-->10
15-->Q
15-->S
15-->T
15-->V
15-->W
15-->X
15-->Y
15-->Z
15-->10
15-->12
15-->13
15-->14
15-->16
15-->17
15-->18
15-->19
15-->1A
15-->1B
15-->1C
15-->1D
15-->1E
15-->1F
16-->S
16-->10
17-->S
17-->10
18-->S
18-->10
19-->S
19-->10
1A-->S
1A-->10
1C-->S
1C-->10
1D-->S
1D-->10
1D-->1B
1E-->S
1E-->10
1F-->S
1F-->10
1F-->1B
1H-->1I
1H-->1J
1H-->30
1I-->30
1K-->1H
1K-->1I
1K-->1J
1M-->15
1M-->J9
1N-->1R
1N-->1V
1N-->15
1O-->1S
1O-->15
1P-->1R
1P-->1S
1Q-->1P
1Q-->1S
1R-->15
1S-->1R
1S-->15
1T-->1R
1T-->15
1T-->5A
1T-->J9
1U-->1M
1U-->1N
1U-->1O
1U-->1P
1U-->1R
1U-->1S
1U-->1T
1U-->1V
1V-->15
1Y-->21
1Y-->23
1Y-->F
1Y-->1K
1Y-->30
1Y-->3F
1Y-->H4
1Y-->H8
1Y-->IP
21-->F
21-->2O
21-->3F
21-->H4
21-->H8
21-->IP
23-->F
23-->H4
23-->H8
23-->IP
24-->1Y
27-->26
29-->J9
2A-->29
2A-->2B
2A-->2C
2B-->29
2B-->15
2B-->J9
2C-->29
2C-->2B
2C-->15
2E-->2F
2E-->2G
2E-->2I
2F-->2I
2G-->2I
2H-->2F
2H-->2G
2H-->2I
2H-->2J
2H-->2K
2I-->10
2J-->M
2J-->15
2M-->5H
2N-->2Q
2O-->2M
2O-->2N
2O-->2P
2O-->2Q
2P-->2Q
2Q-->5H
2S-->2T
2S-->2U
2S-->2V
2S-->2W
2S-->2X
2S-->2Y
2X-->2V
2X-->2W
2X-->2Y
2X-->15
2Y-->15
30-->31
30-->32
30-->34
30-->35
31-->B
31-->32
31-->35
32-->35
37-->39
37-->3I
37-->3K
37-->5
37-->15
37-->4A
37-->4W
37-->5A
37-->J9
38-->15
38-->4W
38-->51
38-->J9
39-->3I
39-->15
39-->4W
39-->J9
3A-->3B
3A-->4A
3A-->GX
3A-->J9
3B-->4A
3B-->GX
3B-->J9
3C-->15
3C-->4A
3C-->4W
3D-->15
3D-->4W
3D-->J9
3E-->3I
3E-->3K
3E-->M
3E-->15
3E-->1U
3E-->4W
3E-->5A
3F-->37
3F-->38
3F-->39
3F-->3A
3F-->3B
3F-->3C
3F-->3D
3F-->3E
3F-->3G
3F-->3H
3F-->3I
3F-->3J
3F-->3K
3G-->38
3G-->3H
3G-->15
3G-->J9
3H-->37
3H-->38
3H-->3I
3H-->4A
3H-->4W
3H-->J9
3I-->15
3I-->4W
3I-->56
3I-->5A
3J-->15
3J-->4W
3K-->3I
3K-->3J
3K-->15
3K-->4W
3K-->5A
3M-->15
3M-->J9
3N-->3M
3N-->15
3N-->J9
3O-->3Q
3O-->45
3O-->J9
3P-->3W
3P-->15
3Q-->3P
3Q-->3W
3Q-->15
3Q-->J9
3R-->3P
3R-->3W
3R-->15
3R-->J9
3S-->3W
3S-->15
3T-->15
3U-->3P
3U-->3W
3U-->4I
3U-->15
3V-->J9
3W-->3T
3W-->3X
3W-->15
3W-->5A
3X-->5
3X-->15
3Y-->15
3Z-->3Q
3Z-->45
3Z-->15
3Z-->J9
40-->15
41-->15
41-->J9
42-->J9
43-->44
44-->45
44-->15
45-->3Q
45-->15
45-->J9
46-->47
46-->49
46-->4R
46-->15
47-->3Q
47-->45
47-->J9
48-->45
48-->4T
48-->J9
49-->3Q
49-->3Z
49-->45
49-->J9
4A-->3M
4A-->3N
4A-->3O
4A-->3P
4A-->3Q
4A-->3R
4A-->3S
4A-->3T
4A-->3U
4A-->3V
4A-->3W
4A-->3X
4A-->3Y
4A-->3Z
4A-->40
4A-->41
4A-->42
4A-->43
4A-->44
4A-->45
4A-->46
4A-->47
4A-->48
4A-->49
4A-->4B
4A-->4C
4A-->4D
4A-->4E
4A-->4F
4A-->4G
4A-->4H
4A-->4I
4A-->4J
4A-->4K
4A-->4L
4A-->4M
4A-->4N
4A-->4O
4A-->4P
4A-->4Q
4A-->4R
4A-->4S
4A-->4T
4A-->4U
4B-->3X
4B-->15
4C-->3X
4C-->5
4C-->15
4D-->15
4D-->J9
4E-->4U
4G-->J9
4H-->3W
4H-->15
4I-->J9
4J-->J9
4K-->3W
4K-->M
4K-->15
4K-->J9
4L-->4K
4L-->J9
4M-->15
4M-->J9
4N-->4H
4N-->15
4N-->10
4N-->J9
4O-->3P
4O-->3S
4O-->15
4P-->3W
4P-->15
4P-->5A
4Q-->15
4Q-->5A
4R-->44
4S-->3W
4S-->15
4S-->J9
4T-->3W
4T-->4H
4T-->15
4U-->3Q
4U-->15
4U-->J9
4W-->4X
4W-->4Y
4Y-->4X
4Y-->30
50-->52
50-->10
51-->50
51-->52
51-->53
52-->10
53-->52
53-->5H
55-->15
56-->55
56-->57
56-->58
57-->15
58-->15
58-->5A
5A-->5B
5A-->5C
5A-->5D
5A-->5F
5A-->5E
5B-->15
5C-->5F
5C-->15
5C-->J9
5D-->5B
5D-->5F
5D-->15
5E-->5D
5E-->5F
5E-->15
5F-->6
5F-->15
5F-->J9
5H-->5I
5I-->F
5I-->10
5I-->1B
5I-->1F
5I-->30
5I-->4W
5J-->F
5J-->15
5J-->1F
5L-->6B
5L-->15
5M-->15
5N-->15
5O-->15
5P-->66
5P-->68
5P-->GX
5Q-->4A
5Q-->J9
5R-->15
5R-->3F
5R-->4A
5R-->J9
5U-->HV
5U-->J9
5W-->5Q
5W-->5R
5W-->15
5W-->4A
5W-->GX
5W-->HV
5W-->J9
5Y-->5Q
5Y-->5R
5Y-->15
5Y-->3F
5Y-->4A
5Y-->GX
5Y-->HV
60-->5L
60-->5M
60-->5U
60-->HV
62-->5M
62-->5O
62-->15
62-->HV
62-->J9
62-->JQ
62-->JR
64-->5W
64-->15
64-->3F
64-->8X
64-->HV
64-->J9
66-->6B
66-->5U
66-->62
66-->64
66-->3F
66-->8X
66-->HV
66-->J9
68-->5L
68-->5M
68-->5N
68-->6B
68-->5Y
68-->60
68-->62
68-->15
68-->3F
68-->HV
68-->J9
69-->5U
69-->5W
69-->5Y
69-->60
69-->62
69-->66
69-->68
6A-->5M
6A-->5O
6A-->5P
6A-->69
6B-->J9
6D-->F
6D-->HV
6D-->J9
6E-->F
6E-->4W
6F-->6P
6G-->6S
6J-->6E
6J-->F
6J-->HV
6L-->6D
6L-->6E
6L-->HV
6N-->6D
6N-->HV
6P-->6D
6P-->6E
6P-->6J
6P-->6L
6P-->6N
6P-->F
6P-->HV
6Q-->6S
6S-->F
6S-->5H
6S-->H4
6S-->H8
6S-->HO
6S-->HX
6S-->I9
6S-->IP
6T-->6F
6T-->6G
6T-->6Q
6V-->72
6V-->7F
6X-->2H
6Y-->6X
6Y-->7M
6Y-->15
6Y-->2H
6Y-->3F
6Y-->4W
6Z-->15
6Z-->HV
72-->6W
72-->6Z
72-->74
72-->M
72-->15
72-->3F
72-->HV
72-->J9
74-->6W
74-->15
74-->HV
75-->72
75-->74
75-->79
75-->7B
75-->7D
75-->7F
77-->7H
77-->7J
77-->M
77-->15
77-->3F
77-->HV
79-->7I
79-->3F
79-->HV
79-->J9
7B-->7H
7B-->77
7B-->M
7B-->15
7B-->3F
7B-->HV
7D-->7K
7D-->7M
7D-->HV
7D-->J9
7F-->7I
7F-->7L
7F-->7M
7F-->79
7F-->7B
7F-->7D
7F-->15
7F-->3F
7F-->HV
7F-->J9
7G-->6V
7G-->6W
7G-->6X
7G-->6Y
7G-->75
7G-->7I
7G-->7L
7G-->7M
7H-->7J
7H-->15
7I-->7L
7I-->15
7J-->15
7K-->15
7L-->7J
7L-->15
7M-->7K
7M-->M
7M-->15
7M-->3F
7M-->4W
7M-->J9
7O-->7T
7R-->HV
7T-->7W
7T-->7X
7T-->7Y
7T-->7Z
7T-->7R
7T-->HV
7U-->7T
7Y-->7W
7Z-->7X
80-->7O
80-->7U
82-->15
82-->4W
86-->3F
86-->HV
86-->J9
88-->3F
88-->5A
88-->HV
88-->J9
8A-->8Z
8A-->90
8A-->3F
8A-->4A
8A-->GX
8A-->HV
8A-->J9
8C-->82
8C-->83
8C-->8Z
8C-->90
8C-->8E
8C-->8G
8C-->3F
8C-->HV
8C-->J9
8E-->3F
8E-->HV
8G-->83
8G-->HV
8I-->8U
8I-->8V
8I-->15
8I-->HV
8K-->8U
8K-->8V
8K-->8Z
8K-->86
8K-->88
8K-->8A
8K-->8C
8K-->8I
8K-->8N
8K-->8P
8K-->8R
8K-->8T
8K-->3F
8K-->4A
8K-->HV
8K-->J9
8L-->86
8L-->88
8L-->8A
8L-->8C
8L-->8E
8L-->8I
8L-->8K
8L-->8N
8L-->8P
8L-->8R
8L-->8T
8N-->8E
8N-->3F
8N-->4A
8N-->5A
8N-->GX
8N-->HV
8N-->J9
8P-->8Z
8P-->90
8P-->3F
8P-->HV
8P-->J9
8R-->8Y
8R-->8Z
8R-->90
8R-->3F
8R-->4A
8R-->5A
8R-->GX
8R-->HV
8R-->J9
8T-->8Z
8T-->3F
8T-->HV
8T-->J9
8U-->8V
8U-->15
8U-->4W
8V-->15
8W-->8K
8W-->GX
8X-->8L
8X-->8W
8X-->8Z
8Y-->3F
8Y-->4A
8Z-->82
8Z-->8Y
8Z-->90
8Z-->3F
8Z-->4A
8Z-->5A
8Z-->J9
90-->15
90-->5A
90-->J9
94-->97
94-->99
94-->15
94-->2S
94-->4W
94-->HV
94-->J9
95-->94
97-->2S
97-->HV
99-->15
99-->2S
99-->HV
9A-->95
9E-->9H
9E-->9J
9E-->3F
9E-->HV
9F-->9E
9F-->9H
9F-->9J
9H-->3F
9H-->4A
9H-->GX
9H-->HV
9H-->J9
9J-->15
9J-->3F
9J-->4A
9J-->5A
9J-->GX
9J-->HV
9J-->J9
9K-->9E
9K-->GX
9L-->9F
9L-->9K
9P-->A6
9P-->A8
9P-->15
9P-->3F
9P-->4A
9P-->HV
9P-->J9
9R-->A7
9R-->HV
9T-->9P
9T-->9Z
9T-->A2
9T-->3F
9T-->HV
9T-->J9
9V-->15
9V-->1K
9V-->HV
9X-->AA
9X-->HV
9Z-->A7
9Z-->A8
9Z-->AA
9Z-->9R
9Z-->9V
9Z-->9X
9Z-->15
9Z-->3F
9Z-->HV
9Z-->J9
A0-->9P
A0-->9R
A0-->9T
A0-->9V
A0-->9X
A0-->9Z
A0-->A2
A0-->A4
A2-->A5
A2-->A8
A2-->AC
A2-->AD
A2-->A4
A2-->3F
A2-->HV
A2-->J9
A4-->AD
A5-->15
A6-->15
A6-->4A
A6-->HV
A6-->J9
A7-->A5
A7-->15
A7-->4A
A7-->HV
A7-->J9
A8-->15
A8-->3F
A8-->4A
A8-->5A
A9-->9T
A9-->GX
AA-->15
AA-->4A
AA-->HV
AA-->J9
AB-->A0
AB-->A5
AB-->A6
AB-->A7
AB-->A8
AB-->A9
AB-->AA
AB-->AC
AB-->AD
AC-->4A
AC-->GX
AC-->J9
AH-->AQ
AH-->HV
AJ-->AR
AJ-->AL
AJ-->HV
AL-->AR
AL-->HV
AN-->AR
AN-->HV
AO-->AH
AO-->AJ
AO-->AL
AO-->AN
AS-->AH
AS-->AJ
AS-->AN
AS-->AR
AT-->AO
AT-->AR
AT-->AS
AX-->27
AX-->HV
AY-->AX
AZ-->AX
B0-->AY
B0-->AZ
B2-->15
B3-->B2
B3-->15
B3-->1U
B3-->HV
B3-->J9
B6-->BY
B6-->6A
B6-->HV
B8-->HV
BA-->B3
BA-->HV
BC-->B3
BC-->BA
BC-->1U
BC-->HV
BE-->BX
BE-->1U
BE-->3F
BE-->HV
BG-->B2
BG-->B3
BG-->BW
BG-->C3
BG-->C4
BG-->BC
BG-->BI
BG-->BM
BG-->15
BG-->1U
BG-->HV
BI-->BW
BI-->1U
BI-->HV
BI-->J9
BK-->C4
BK-->HV
BM-->C4
BM-->BK
BM-->HV
BO-->BY
BO-->C3
BO-->BE
BO-->BV
BO-->15
BO-->1U
BO-->HV
BQ-->BX
BQ-->BZ
BQ-->1U
BQ-->3F
BQ-->HV
BQ-->J9
BS-->C0
BS-->B8
BS-->BG
BS-->BO
BS-->BQ
BS-->3F
BS-->HV
BT-->BG
BT-->BI
BT-->BO
BT-->BQ
BT-->BS
BV-->BY
BV-->B6
BV-->15
BV-->HV
BW-->1U
BW-->HV
BX-->15
BX-->1U
BX-->J9
BY-->15
BZ-->15
BZ-->1U
BZ-->5A
BZ-->J9
C0-->B2
C0-->BW
C0-->BY
C0-->C3
C0-->15
C0-->1U
C0-->3F
C0-->6A
C1-->BS
C2-->B2
C2-->BT
C2-->BY
C2-->C1
C2-->C3
C3-->15
C3-->4W
C4-->B2
C4-->15
C4-->1U
C4-->HV
C4-->J9
C6-->4A
C9-->C6
C9-->DA
C9-->HV
C9-->J9
CB-->D6
CB-->HV
CD-->HV
CF-->D7
CF-->D8
CF-->DA
CF-->3F
CF-->4A
CF-->HV
CH-->DA
CH-->51
CH-->GX
CH-->HV
CJ-->D5
CJ-->DA
CJ-->CD
CJ-->3F
CJ-->4A
CJ-->GX
CJ-->HV
CJ-->J9
CL-->D8
CL-->DA
CL-->C9
CL-->CN
CL-->3F
CL-->4A
CL-->HV
CL-->J9
CN-->HV
CP-->D6
CP-->DA
CP-->CB
CR-->D6
CR-->DA
CR-->HV
CT-->DA
CT-->DD
CT-->CF
CT-->CJ
CT-->CL
CT-->CN
CT-->CP
CT-->CR
CT-->CX
CT-->D4
CT-->3F
CT-->4A
CT-->GX
CT-->HV
CT-->J9
CV-->D6
CV-->DA
CV-->C9
CV-->CB
CV-->CH
CV-->CP
CV-->CR
CV-->HV
CX-->DA
CX-->3F
CX-->4A
CX-->5A
CX-->GX
CX-->HV
CX-->J9
CY-->C9
CY-->CB
CY-->CD
CY-->CF
CY-->CJ
CY-->CL
CY-->CR
CY-->CT
CY-->CV
CY-->CX
CY-->D0
CY-->D2
CY-->D4
D0-->D2
D0-->HV
D2-->D8
D2-->DA
D2-->DC
D2-->DD
D2-->HV
D2-->J9
D4-->DA
D4-->DC
D4-->DD
D4-->D2
D4-->15
D4-->HV
D5-->4A
D5-->GX
D5-->J9
D6-->15
D7-->D8
D7-->15
D7-->4A
D7-->HV
D7-->J9
D8-->J9
D9-->CT
D9-->CV
D9-->D0
D9-->GX
DA-->C6
DA-->D8
DA-->15
DA-->3F
DA-->4A
DA-->4W
DA-->51
DA-->5A
DB-->CY
DB-->D6
DB-->D8
DB-->D9
DB-->DA
DB-->DC
DB-->DD
DC-->15
DD-->15
DG-->DI
DG-->DM
DG-->DO
DG-->DQ
DI-->DK
DI-->DM
DI-->DO
DI-->DQ
DI-->HV
DK-->DT
DK-->7G
DK-->HV
DM-->DT
DM-->2H
DM-->3F
DM-->7G
DM-->HV
DO-->15
DO-->2H
DO-->3F
DO-->7G
DO-->HV
DO-->J9
DQ-->15
DQ-->3F
DQ-->7G
DQ-->HV
DQ-->J9
DR-->DG
DR-->DS
DS-->DI
DT-->7G
DT-->HV
DW-->DY
DW-->E0
DW-->E2
DW-->E4
DW-->E6
DW-->E8
DW-->EA
DW-->EC
DW-->EE
DY-->E4
DY-->15
DY-->2A
DY-->HV
DY-->J9
E0-->15
E0-->2A
E0-->GX
E0-->HV
E2-->EG
E2-->HV
E4-->15
E4-->2A
E4-->GX
E4-->HV
E4-->J9
E6-->EH
E6-->EL
E6-->DY
E6-->E0
E6-->E8
E6-->EA
E6-->EC
E6-->2A
E6-->3F
E6-->HV
E6-->J9
E8-->EI
E8-->15
E8-->1K
E8-->3F
E8-->HV
E8-->JR
EA-->15
EA-->3F
EA-->HV
EA-->J9
EC-->EJ
EC-->15
EC-->2A
EC-->3F
EC-->GX
EC-->HV
EE-->EG
EE-->EL
EE-->E2
EE-->E8
EE-->15
EE-->3F
EE-->HV
EE-->J9
EF-->DW
EF-->EG
EF-->EH
EF-->EI
EF-->EJ
EF-->EK
EF-->EL
EG-->EH
EG-->EI
EG-->15
EG-->2A
EG-->HV
EG-->J9
EH-->2A
EH-->HV
EH-->J9
EI-->15
EJ-->2A
EJ-->J9
EK-->E6
EK-->EE
EK-->GX
EL-->15
EL-->2A
EL-->3F
EL-->4W
EL-->J9
EN-->HV
EQ-->EN
EQ-->F5
EQ-->ES
EQ-->EU
EQ-->3F
EQ-->4A
EQ-->HV
EQ-->J9
ES-->EN
ES-->HV
EU-->EN
EU-->HV
EV-->EQ
EV-->ES
EV-->EU
EV-->EZ
EV-->F1
EX-->HV
EZ-->EQ
EZ-->F1
EZ-->3F
EZ-->HV
F1-->F4
F1-->F5
F1-->EX
F1-->3F
F1-->4A
F1-->GX
F1-->HV
F1-->J9
F2-->EV
F2-->F6
F3-->15
F3-->4A
F4-->HV
F5-->F3
F5-->15
F5-->3F
F5-->4A
F5-->4W
F5-->5A
F6-->EZ
FA-->F
FA-->HV
FB-->FR
FD-->15
FD-->1U
FD-->3F
FD-->C2
FD-->HV
FF-->27
FF-->HV
FH-->FA
FH-->F
FH-->HV
FJ-->3F
FJ-->HV
FJ-->J9
FL-->9A
FL-->HV
FN-->FD
FN-->15
FN-->3F
FN-->C2
FN-->HV
FN-->J9
FP-->F
FP-->HV
FP-->J9
FR-->FF
FR-->FH
FR-->FJ
FR-->FL
FR-->FN
FR-->FP
FR-->FT
FR-->FV
FR-->FX
FR-->HV
FT-->3F
FT-->HV
FT-->J9
FV-->3F
FV-->HV
FV-->J9
FX-->3F
FX-->51
FX-->HV
FY-->FB
FY-->FZ
FZ-->FR
G1-->15
G4-->15
G4-->3F
G4-->56
G4-->HV
G4-->J9
G6-->G1
G7-->G9
G7-->GD
G7-->GF
G7-->GJ
G7-->GL
G9-->G1
G9-->M
G9-->3F
G9-->HV
GB-->G1
GB-->GO
GB-->G6
GB-->HV
GB-->J9
GD-->G1
GD-->G4
GD-->M
GD-->15
GD-->3F
GD-->56
GD-->7G
GD-->HV
GD-->J9
GF-->G1
GF-->GN
GF-->M
GF-->3F
GF-->HV
GF-->J9
GH-->G1
GH-->GO
GH-->G6
GH-->HV
GH-->J9
GJ-->G1
GJ-->GN
GJ-->GO
GJ-->GQ
GJ-->G9
GJ-->GB
GJ-->GD
GJ-->GF
GJ-->GH
GJ-->GL
GJ-->M
GJ-->15
GJ-->3F
GJ-->5A
GJ-->7G
GJ-->HV
GJ-->J9
GL-->3F
GL-->5A
GL-->HV
GL-->J9
GM-->GP
GN-->15
GN-->5A
GO-->15
GO-->J9
GP-->GJ
GQ-->15
GQ-->5A
GX-->GT
GX-->GU
GX-->GW
GX-->GY
GX-->GZ
GZ-->J9
H2-->H8
H2-->HM
H2-->HO
H2-->HX
H2-->IP
H2-->15
H2-->J9
H4-->J9
H6-->J9
H8-->J9
HA-->J9
HC-->H8
HC-->HZ
HC-->I3
HC-->IP
HE-->J9
HG-->H8
HG-->HK
HG-->J9
HI-->J9
HK-->J9
HM-->HQ
HM-->IP
HO-->J9
HQ-->J9
HU-->H8
HU-->I1
HV-->H2
HV-->H4
HV-->H6
HV-->H8
HV-->HA
HV-->HC
HV-->HE
HV-->HG
HV-->HI
HV-->HK
HV-->HM
HV-->HO
HV-->HQ
HV-->HS
HV-->HU
HV-->HX
HV-->HZ
HV-->I1
HV-->I3
HV-->I5
HV-->I7
HV-->I9
HV-->IB
HV-->ID
HV-->IF
HV-->IH
HV-->IJ
HV-->IL
HV-->IN
HV-->IP
HX-->J9
HZ-->J9
I1-->HQ
I3-->J9
I5-->HQ
I5-->IP
I7-->H8
I7-->HQ
I7-->IP
I7-->J9
I9-->J9
IB-->J9
ID-->H8
ID-->3F
IF-->H2
IF-->H8
IF-->HQ
IF-->I9
IF-->IP
IF-->15
IF-->J9
IH-->J9
IJ-->IB
IJ-->IP
IJ-->J9
IL-->J9
IN-->J9
IP-->J9
IR-->J0
IV-->J5
IY-->J5
IZ-->J0
J0-->J5
J4-->J5
J5-->10
J9-->IR
J9-->IS
J9-->IT
J9-->IU
J9-->IV
J9-->IW
J9-->IX
J9-->IY
J9-->J0
J9-->IZ
J9-->J1
J9-->J2
J9-->J3
J9-->J5
J9-->J6
J9-->J7
J9-->J8
J9-->JA
J9-->JB
J9-->JC
J9-->JD
J9-->JE
J9-->JF
J9-->JG
J9-->JH
J9-->JI
J9-->JJ
J9-->JK
J9-->JL
J9-->JM
J9-->JN
J9-->JS
J9-->JT
JD-->J5
JG-->IY
JG-->JH
JH-->IY
JK-->IV
```
