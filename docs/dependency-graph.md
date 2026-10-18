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
- 442 leaf nodes, 1380 edges.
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
subgraph 7["categorisation"]
8["category-applicability.ts"]
9["co-owner-contribution.service.ts"]
A["co-owner-contribution.ts"]
B["index.ts"]
C["rule-matching.ts"]
D["rules-engine.service.ts"]
end
subgraph E["data-access"]
F["accounts.repository.ts"]
G["app-db.ts"]
H["app-settings.repository.ts"]
I["categories.repository.ts"]
J["category-comparison-settings.repository.ts"]
K["category-model.repository.ts"]
L["dashboard-layout-settings.repository.ts"]
M["data-management.repository.ts"]
N["forecast-settings.repository.ts"]
O["goals.repository.ts"]
P["import-batches.repository.ts"]
Q["index.ts"]
R["loans.repository.ts"]
S["mapping-profiles.repository.ts"]
T["recurring-overrides.repository.ts"]
U["rules.repository.ts"]
V["salary-metadata.repository.ts"]
W["transactions.repository.ts"]
X["transfer-settings.repository.ts"]
Y["transfers.repository.ts"]
end
subgraph Z["import"]
10["account-detection.ts"]
11["csv-import.service.ts"]
12["csv-parse.ts"]
13["csv-parse.worker.ts"]
14["csv-row-mapper.ts"]
15["csv-worker.types.ts"]
16["delimiter-guess.ts"]
17["import.service.ts"]
18["index.ts"]
end
subgraph 19["layout"]
subgraph 1A["app-shell"]
1B["app-shell.component.ts"]
end
1C["app-title.strategy.ts"]
1D["index.ts"]
end
subgraph 1E["links"]
1F["external-links.ts"]
1G["index.ts"]
end
subgraph 1H["loans"]
1I["amortization.ts"]
1J["index.ts"]
1K["loan-progress.ts"]
1L["what-if.ts"]
end
subgraph 1M["ml"]
1N["category-model.worker.ts"]
1O["category-model.worker.types.ts"]
1P["feature-hashing.ts"]
1Q["index.ts"]
1R["model-config.ts"]
1S["rule-proposal-mining.ts"]
1T["training-window.ts"]
end
subgraph 1U["onboarding"]
1V["home-redirect.guard.ts"]
1W["index.ts"]
1X["mark-visited.guard.ts"]
1Y["visited.service.ts"]
end
subgraph 1Z["qr-sync"]
20["index.ts"]
21["qr-camera-scanner.ts"]
22["qr-code-renderer.ts"]
23["qr-frames.ts"]
24["qr-payload-codec.ts"]
25["qr-sync.service.ts"]
26["qr-transfer-payload.ts"]
end
subgraph 27["state"]
28["accounts.store.ts"]
29["app-settings.store.ts"]
2A["categories.store.ts"]
2B["chart-options-control.ts"]
2C["chart-options.store.ts"]
2D["forecast-settings.store.ts"]
2E["goals.store.ts"]
2F["import-batches.store.ts"]
2G["index.ts"]
2H["page-range-control.ts"]
2I["range-state.store.ts"]
2J["transactions.store.ts"]
2K["transfer-settings.store.ts"]
2L["transfers.store.ts"]
end
subgraph 2M["stats"]
2N["account-balance-history.ts"]
2O["account-balance-trend.ts"]
2P["annual-lump-sum-smoothing.ts"]
2Q["category-breakdown.ts"]
2R["category-composition-trend.ts"]
2S["category-cycle-heatmap.ts"]
2T["category-expense-transactions.ts"]
2U["category-kind-contribution.ts"]
2V["category-period-comparison.ts"]
2W["chart-zoom-window.ts"]
2X["classify-for-stats.ts"]
2Y["classify-joint-leg.ts"]
2Z["day-transactions.ts"]
30["embedded-bonus-smoothing.ts"]
31["full-history-range.ts"]
32["goal-affordability.ts"]
33["granularity-for-span.ts"]
34["gross-net-growth.ts"]
35["gross-net-ratio.ts"]
36["income-category-series.ts"]
37["income-events.ts"]
38["income-gap-detection.ts"]
39["income-growth.ts"]
3A["income-step-change-detection.ts"]
3B["index.ts"]
3C["joint-account-stake.ts"]
3D["joint-contributor-breakdown.ts"]
3E["money-flow-graph.ts"]
3F["multi-year-income-comparison.ts"]
3G["net-margin.ts"]
3H["net-worth-projection.ts"]
3I["period-stats.ts"]
3J["period-window.ts"]
3K["periodized-rate.ts"]
3L["recurring-payments.ts"]
3M["recurring-projection.ts"]
3N["required-saving-rate.ts"]
3O["saving-velocity.ts"]
3P["spending-mosaic.ts"]
3Q["top-transactions.ts"]
3R["transfer-flows.ts"]
3S["wage-change-detection.ts"]
3T["weekday-weekend-split.ts"]
3U["year-over-year.ts"]
3V["yearly-income-summary.ts"]
end
subgraph 3W["storage"]
3X["index.ts"]
3Y["storage-status.service.ts"]
end
subgraph 3Z["theme"]
40["accent-colors.ts"]
41["index.ts"]
42["theme-styles.ts"]
43["theme.service.ts"]
end
subgraph 44["transactions"]
45["attribution-override.ts"]
46["index.ts"]
47["nullify-transaction.ts"]
48["transaction-deletion.service.ts"]
end
subgraph 49["transfers"]
4A["index.ts"]
4B["transfer-cleanup.service.ts"]
4C["transfer-counterpart.ts"]
4D["transfer-linking.service.ts"]
4E["transfer-matching.service.ts"]
4F["transfer-matching.ts"]
end
end
subgraph 4G["feature-accounts"]
4H["account-card-vm.ts"]
4I["account-icons.ts"]
4J["account-list-order.ts"]
4K["account-types.ts"]
4L["accounts.routes.ts"]
4M["balance-day-tooltip.ts"]
4N["balance-trend-signals.ts"]
subgraph 4O["components"]
subgraph 4P["account-balance-block"]
4Q["account-balance-block.component.ts"]
end
subgraph 4R["account-balance-chart"]
4S["account-balance-chart.component.ts"]
end
subgraph 4T["account-balance-history-chart"]
4U["account-balance-history-chart.component.ts"]
end
subgraph 4V["account-card"]
4W["account-card.component.ts"]
end
subgraph 4X["account-form"]
4Y["account-form.component.ts"]
end
subgraph 4Z["account-insights"]
50["account-insights.component.ts"]
end
subgraph 51["accounts-detail"]
52["accounts-detail.component.ts"]
end
subgraph 53["accounts-overview"]
54["accounts-overview.component.ts"]
end
55["index.ts"]
end
56["index.ts"]
57["last-import-status.ts"]
end
subgraph 58["feature-categories"]
59["categories.routes.ts"]
5A["category-icons.ts"]
5B["category-model.service.ts"]
5C["category-model.store.ts"]
5D["category-row-vm.ts"]
subgraph 5E["components"]
subgraph 5F["categories-overview"]
5G["categories-overview.component.ts"]
end
subgraph 5H["category-form"]
5I["category-form.component.ts"]
end
5J["index.ts"]
subgraph 5K["rule-condition-row"]
5L["rule-condition-row.component.ts"]
end
subgraph 5M["rule-filters"]
5N["rule-filters.component.ts"]
end
subgraph 5O["rule-form"]
5P["rule-form.component.ts"]
end
subgraph 5Q["rule-share-bar"]
5R["rule-share-bar.component.ts"]
end
subgraph 5S["rules-overview"]
5T["rules-overview.component.ts"]
end
end
5U["index.ts"]
5V["rule-condition-editor.ts"]
5W["rule-filters.ts"]
5X["rule-labels.ts"]
5Y["rule-share.ts"]
5Z["rule-summary.ts"]
60["rules.store.ts"]
end
subgraph 61["feature-changelog"]
62["changelog.routes.ts"]
subgraph 63["components"]
subgraph 64["changelog-entry-row"]
65["changelog-entry-row.component.ts"]
end
subgraph 66["changelog-page"]
67["changelog-page.component.ts"]
end
68["index.ts"]
end
subgraph 69["data"]
6A["changelog-entries.ts"]
6B["roadmap-entries.ts"]
end
6C["group-changelog-entries.ts"]
6D["group-roadmap-entries.ts"]
6E["index.ts"]
end
subgraph 6F["feature-dashboard"]
6G["category-comparison-settings.store.ts"]
6H["category-comparison-vm.ts"]
subgraph 6I["components"]
subgraph 6J["account-balance-strip"]
6K["account-balance-strip.component.ts"]
end
subgraph 6L["action-queue-panel"]
6M["action-queue-panel.component.ts"]
end
subgraph 6N["category-breakdown-panel"]
6O["category-breakdown-panel.component.ts"]
end
subgraph 6P["category-comparison-panel"]
6Q["category-comparison-panel.component.ts"]
end
subgraph 6R["category-exclusion-dropdown"]
6S["category-exclusion-dropdown.component.ts"]
end
subgraph 6T["comparison-category-card"]
6U["comparison-category-card.component.ts"]
end
subgraph 6V["dashboard-customize-panel"]
6W["dashboard-customize-panel.component.ts"]
end
subgraph 6X["dashboard-overview"]
6Y["dashboard-overview.component.ts"]
end
6Z["index.ts"]
subgraph 70["spending-heatmap-panel"]
71["spending-heatmap-panel.component.ts"]
end
subgraph 72["top-transactions-panel"]
73["top-transactions-panel.component.ts"]
end
subgraph 74["trend-chart-panel"]
75["trend-chart-panel.component.ts"]
end
subgraph 76["weekday-weekend-split-panel"]
77["weekday-weekend-split-panel.component.ts"]
end
end
78["dashboard-layout-settings.store.ts"]
79["dashboard-row-order.ts"]
7A["dashboard.routes.ts"]
7B["index.ts"]
7C["stats-scope.ts"]
7D["stats.store.ts"]
7E["transfer-categories.ts"]
end
subgraph 7F["feature-data-management"]
subgraph 7G["components"]
subgraph 7H["data-management-overview"]
7I["data-management-overview.component.ts"]
end
7J["index.ts"]
subgraph 7K["qr-receive-dialog"]
7L["qr-receive-dialog.component.ts"]
end
subgraph 7M["qr-send-dialog"]
7N["qr-send-dialog.component.ts"]
end
end
7O["index.ts"]
end
subgraph 7P["feature-explore"]
subgraph 7Q["components"]
subgraph 7R["explore-overview"]
7S["explore-overview.component.ts"]
end
7T["index.ts"]
subgraph 7U["money-flow-panel"]
7V["money-flow-panel.component.ts"]
end
subgraph 7W["spending-mosaic-panel"]
7X["spending-mosaic-panel.component.ts"]
end
end
7Y["explore.routes.ts"]
7Z["index.ts"]
end
subgraph 80["feature-future"]
subgraph 81["components"]
subgraph 82["forecast-controls"]
83["forecast-controls.component.ts"]
end
subgraph 84["forecast-notice"]
85["forecast-notice.component.ts"]
end
subgraph 86["future-overview"]
87["future-overview.component.ts"]
end
subgraph 88["goal-form"]
89["goal-form.component.ts"]
end
subgraph 8A["goal-row"]
8B["goal-row.component.ts"]
end
subgraph 8C["goals-panel"]
8D["goals-panel.component.ts"]
end
8E["index.ts"]
subgraph 8F["net-worth-projection-chart"]
8G["net-worth-projection-chart.component.ts"]
end
subgraph 8H["projection-figure-table"]
8I["projection-figure-table.component.ts"]
end
end
8J["forecast-chart-copy.ts"]
8K["forecast-controls-vm.ts"]
8L["forecast-notices.ts"]
8M["forecast.store.ts"]
8N["future.routes.ts"]
8O["goal-row-vm.ts"]
8P["index.ts"]
8Q["net-worth-projection-chart-option.ts"]
8R["projection-accessible-row.ts"]
end
subgraph 8S["feature-help"]
subgraph 8T["components"]
subgraph 8U["faq-page"]
8V["faq-page.component.ts"]
end
subgraph 8W["guide-detail"]
8X["guide-detail.component.ts"]
end
subgraph 8Y["guide-steps"]
8Z["guide-steps.component.ts"]
end
subgraph 90["guides-index"]
91["guides-index.component.ts"]
end
92["index.ts"]
end
subgraph 93["data"]
94["faq.ts"]
95["guides.ts"]
end
96["help.routes.ts"]
97["index.ts"]
end
subgraph 98["feature-home"]
subgraph 99["components"]
subgraph 9A["home-landing"]
9B["home-landing.component.ts"]
end
9C["index.ts"]
end
9D["home.routes.ts"]
9E["index.ts"]
end
subgraph 9F["feature-import"]
9G["column-mapping.ts"]
subgraph 9H["components"]
subgraph 9I["account-draft-editor"]
9J["account-draft-editor.component.ts"]
end
subgraph 9K["batch-wait-card"]
9L["batch-wait-card.component.ts"]
end
subgraph 9M["column-map-amount-field"]
9N["column-map-amount-field.component.ts"]
end
subgraph 9O["column-map-counterparty-field"]
9P["column-map-counterparty-field.component.ts"]
end
subgraph 9Q["column-map-sample-caption"]
9R["column-map-sample-caption.component.ts"]
end
subgraph 9S["column-map-simple-field"]
9T["column-map-simple-field.component.ts"]
end
subgraph 9U["column-map-stepper"]
9V["column-map-stepper.component.ts"]
end
subgraph 9W["column-map-summary-step"]
9X["column-map-summary-step.component.ts"]
end
subgraph 9Y["import-history"]
9Z["import-history.component.ts"]
end
subgraph A0["import-map-step"]
A1["import-map-step.component.ts"]
end
subgraph A2["import-preview-step"]
A3["import-preview-step.component.ts"]
end
subgraph A4["import-select-step"]
A5["import-select-step.component.ts"]
end
subgraph A6["import-summary-step"]
A7["import-summary-step.component.ts"]
end
subgraph A8["import-wizard"]
A9["import-wizard.component.ts"]
end
AA["index.ts"]
subgraph AB["queued-file-row"]
AC["queued-file-row.component.ts"]
end
end
AD["duplicate-scan.ts"]
AE["import-history-rows.ts"]
AF["import-queue.ts"]
AG["import-wizard-session.ts"]
AH["import.routes.ts"]
AI["index.ts"]
AJ["mapper-steps.ts"]
AK["mapping-profiles.store.ts"]
end
subgraph AL["feature-income"]
AM["career-start-date.ts"]
subgraph AN["components"]
subgraph AO["income-career-start"]
AP["income-career-start.component.ts"]
end
subgraph AQ["income-category-checklist"]
AR["income-category-checklist.component.ts"]
end
subgraph AS["income-chart-cell"]
AT["income-chart-cell.component.ts"]
end
subgraph AU["income-events-sidebar"]
AV["income-events-sidebar.component.ts"]
end
subgraph AW["income-gross-color"]
AX["income-gross-color.component.ts"]
end
subgraph AY["income-gross-net-section"]
AZ["income-gross-net-section.component.ts"]
end
subgraph B0["income-growth-panel"]
B1["income-growth-panel.component.ts"]
end
subgraph B2["income-inference-note"]
B3["income-inference-note.component.ts"]
end
subgraph B4["income-lump-sum-checklist"]
B5["income-lump-sum-checklist.component.ts"]
end
subgraph B6["income-main-category"]
B7["income-main-category.component.ts"]
end
subgraph B8["income-overview"]
B9["income-overview.component.ts"]
end
subgraph BA["income-settings-page"]
BB["income-settings-page.component.ts"]
end
subgraph BC["income-yearly-panel"]
BD["income-yearly-panel.component.ts"]
end
BE["index.ts"]
subgraph BF["salary-details-page"]
BG["salary-details-page.component.ts"]
end
subgraph BH["salary-metadata-table"]
BI["salary-metadata-table.component.ts"]
end
subgraph BJ["salary-month-modal"]
BK["salary-month-modal.component.ts"]
end
end
BL["gross-net-chart-options.ts"]
BM["income-category-vm.ts"]
BN["income-event-vm.ts"]
BO["income-granularity.ts"]
BP["income.routes.ts"]
BQ["income.store.ts"]
BR["index.ts"]
BS["salary-metadata-edit.ts"]
BT["salary-metadata-rows.ts"]
end
subgraph BU["feature-learning"]
subgraph BV["components"]
BW["index.ts"]
subgraph BX["learning-overview"]
BY["learning-overview.component.ts"]
end
subgraph BZ["model-status-badge"]
C0["model-status-badge.component.ts"]
end
subgraph C1["model-status"]
C2["model-status.component.ts"]
end
subgraph C3["rule-proposals"]
C4["rule-proposals.component.ts"]
end
subgraph C5["suggestions-table"]
C6["suggestions-table.component.ts"]
end
end
C7["index.ts"]
C8["learning.routes.ts"]
C9["model-status-display.ts"]
end
subgraph CA["feature-loans"]
subgraph CB["components"]
CC["index.ts"]
subgraph CD["loan-amortization-table"]
CE["loan-amortization-table.component.ts"]
end
subgraph CF["loan-balance-chart"]
CG["loan-balance-chart.component.ts"]
end
subgraph CH["loan-card"]
CI["loan-card.component.ts"]
end
subgraph CJ["loan-composition-chart"]
CK["loan-composition-chart.component.ts"]
end
subgraph CL["loan-detail"]
CM["loan-detail.component.ts"]
end
subgraph CN["loan-form"]
CO["loan-form.component.ts"]
end
subgraph CP["loan-payments-list"]
CQ["loan-payments-list.component.ts"]
end
subgraph CR["loan-what-if"]
CS["loan-what-if.component.ts"]
end
subgraph CT["loans-overview"]
CU["loans-overview.component.ts"]
end
end
CV["index.ts"]
CW["loan-card-vm.ts"]
CX["loan-schedule-status.ts"]
CY["loan-types.ts"]
CZ["loan-what-if-vm.ts"]
D0["loans.routes.ts"]
D1["loans.store.ts"]
end
subgraph D2["feature-recurring"]
D3["bills-calendar-vm.ts"]
subgraph D4["components"]
subgraph D5["bills-calendar"]
D6["bills-calendar.component.ts"]
end
subgraph D7["bills-day-list"]
D8["bills-day-list.component.ts"]
end
subgraph D9["bills-month-grid"]
DA["bills-month-grid.component.ts"]
end
DB["index.ts"]
subgraph DC["recurring-dismissed-list"]
DD["recurring-dismissed-list.component.ts"]
end
subgraph DE["recurring-overview"]
DF["recurring-overview.component.ts"]
end
subgraph DG["recurring-payments-panel"]
DH["recurring-payments-panel.component.ts"]
end
end
DI["index.ts"]
DJ["recurring-overrides.ts"]
DK["recurring-payments-row-vm.ts"]
DL["recurring-series.store.ts"]
DM["recurring.routes.ts"]
end
subgraph DN["feature-settings"]
subgraph DO["components"]
DP["index.ts"]
subgraph DQ["settings-about-section"]
DR["settings-about-section.component.ts"]
end
subgraph DS["settings-currency-locale-section"]
DT["settings-currency-locale-section.component.ts"]
end
subgraph DU["settings-data-section"]
DV["settings-data-section.component.ts"]
end
subgraph DW["settings-overview"]
DX["settings-overview.component.ts"]
end
subgraph DY["settings-privacy-section"]
DZ["settings-privacy-section.component.ts"]
end
subgraph E0["settings-reporting-section"]
E1["settings-reporting-section.component.ts"]
end
subgraph E2["settings-theme-section"]
E3["settings-theme-section.component.ts"]
end
end
E4["index.ts"]
E5["settings.routes.ts"]
end
subgraph E6["feature-transactions"]
E7["category-picker.ts"]
subgraph E8["components"]
subgraph E9["attribution-override-fieldset"]
EA["attribution-override-fieldset.component.ts"]
end
subgraph EB["category-select-cell"]
EC["category-select-cell.component.ts"]
end
ED["index.ts"]
subgraph EE["transaction-bulk-bar"]
EF["transaction-bulk-bar.component.ts"]
end
subgraph EG["transaction-card"]
EH["transaction-card.component.ts"]
end
subgraph EI["transaction-edit-form"]
EJ["transaction-edit-form.component.ts"]
end
subgraph EK["transaction-filters"]
EL["transaction-filters.component.ts"]
end
subgraph EM["transaction-row"]
EN["transaction-row.component.ts"]
end
subgraph EO["transactions-overview"]
EP["transactions-overview.component.ts"]
end
subgraph EQ["transfer-review"]
ER["transfer-review.component.ts"]
end
end
ES["index.ts"]
ET["transaction-filters.ts"]
EU["transaction-row-vm.ts"]
EV["transactions.routes.ts"]
EW["transfer-label.ts"]
end
subgraph EX["shared"]
subgraph EY["echarts"]
EZ["bucketed-axis-option.ts"]
F0["chart-theme.ts"]
F1["echarts-jsdom.testing.ts"]
F2["echarts-setup.ts"]
F3["index.ts"]
F4["legend-option.ts"]
F5["tooltip-formatter.ts"]
end
subgraph F6["ui"]
subgraph F7["absolute-range-panel"]
F8["absolute-range-panel.component.ts"]
end
subgraph F9["alert"]
FA["alert.component.ts"]
end
subgraph FB["badge"]
FC["badge.component.ts"]
end
subgraph FD["button"]
FE["button.component.ts"]
end
subgraph FF["collapse"]
FG["collapse.component.ts"]
end
subgraph FH["confirm-dialog"]
FI["confirm-dialog.component.ts"]
end
subgraph FJ["cycle-picker"]
FK["cycle-picker.component.ts"]
end
subgraph FL["date-range-input"]
FM["date-range-input.component.ts"]
end
subgraph FN["divider"]
FO["divider.component.ts"]
end
subgraph FP["dropdown"]
FQ["dropdown.component.ts"]
end
subgraph FR["empty-state"]
FS["empty-state.component.ts"]
end
subgraph FT["fieldset"]
FU["fieldset.component.ts"]
end
subgraph FV["flex"]
FW["flex.component.ts"]
end
subgraph FX["granularity-picker"]
FY["granularity-picker.component.ts"]
end
FZ["index.ts"]
subgraph G0["input"]
G1["input.component.ts"]
end
subgraph G2["label"]
G3["label.component.ts"]
end
subgraph G4["loading-skeleton"]
G5["loading-skeleton.component.ts"]
end
subgraph G6["modal"]
G7["mm-modal.component.ts"]
end
subgraph G8["page-header"]
G9["page-header.component.ts"]
end
subgraph GA["paginator"]
GB["paginator.component.ts"]
end
subgraph GC["paper"]
GD["paper.component.ts"]
end
subgraph GE["privacy-blur"]
GF["privacy-blur.component.ts"]
end
subgraph GG["privacy-toggle"]
GH["privacy-toggle.component.ts"]
end
subgraph GI["range-picker"]
GJ["range-picker.component.ts"]
end
subgraph GK["select"]
GL["select.component.ts"]
end
subgraph GM["stat-card"]
GN["stat-card.component.ts"]
end
subgraph GO["table"]
GP["table.component.ts"]
end
subgraph GQ["tabs"]
GR["tabs.component.ts"]
end
subgraph GS["typography"]
GT["typography.component.ts"]
end
end
subgraph GU["utils"]
GV["calendar-cycles.ts"]
GW["compact-viewport.ts"]
GX["confidence-color.ts"]
GY["confirm-state.ts"]
GZ["currency-format.ts"]
H0["currency-symbol-presets.ts"]
H1["daisy-classes.ts"]
H2["date-buckets.ts"]
H3["date-format.pipe.ts"]
H4["date-format.ts"]
H5["debounced-text.ts"]
H6["download-json.ts"]
H7["fingerprint.ts"]
H8["format-settings.testing.ts"]
H9["format-settings.ts"]
HA["hidden-amount.ts"]
HB["iban.ts"]
HC["index.ts"]
HD["link-control-to-setting.ts"]
HE["locale-presets.ts"]
HF["money-color.ts"]
HG["number-format.ts"]
HH["pagination.ts"]
HI["percentage.ts"]
HJ["quick-ranges.ts"]
HK["range-expression.ts"]
HL["search-params.ts"]
HM["selection-model.ts"]
HN["signed-amount.pipe.ts"]
HO["sortable.ts"]
HP["structural-filters.ts"]
HQ["theme-hooks.ts"]
HR["unrendered-markup.testing.ts"]
subgraph HS["validators"]
HT["iban.validator.ts"]
HU["percentage.validator.ts"]
end
HV["with-archivable.ts"]
HW["with-persisted-crud.ts"]
end
end
end
end
4-->Q
4-->4A
5-->4
5-->6
6-->Q
6-->HC
8-->Q
9-->A
9-->Q
A-->5
A-->Q
B-->8
B-->A
B-->9
B-->C
B-->D
C-->Q
D-->C
D-->Q
F-->G
G-->1R
G-->3O
G-->40
G-->H7
G-->H9
H-->G
H-->41
H-->HC
I-->G
J-->G
K-->G
L-->G
M-->G
N-->G
N-->3B
O-->G
P-->G
Q-->F
Q-->G
Q-->H
Q-->I
Q-->J
Q-->K
Q-->L
Q-->M
Q-->N
Q-->O
Q-->P
Q-->R
Q-->S
Q-->T
Q-->U
Q-->V
Q-->W
Q-->X
Q-->Y
R-->G
S-->G
T-->G
U-->G
V-->G
W-->G
X-->G
Y-->G
10-->Q
10-->HC
11-->15
11-->Q
12-->14
12-->15
13-->12
13-->15
14-->Q
15-->14
15-->Q
17-->14
17-->Q
17-->4A
17-->HC
18-->10
18-->11
18-->12
18-->14
18-->15
18-->16
18-->17
1B-->2G
1B-->FE
1B-->GT
1D-->1B
1G-->1F
1I-->HC
1J-->1I
1J-->1K
1J-->1L
1K-->1I
1K-->Q
1K-->HC
1L-->1I
1L-->1K
1L-->Q
1N-->1O
1N-->1P
1N-->1R
1O-->1R
1P-->1R
1Q-->1O
1Q-->1P
1Q-->1R
1Q-->1S
1Q-->1T
1S-->B
1S-->Q
1V-->1Y
1W-->1V
1W-->1X
1W-->1Y
1X-->1Y
20-->21
20-->22
20-->23
20-->24
20-->25
20-->26
25-->23
25-->24
25-->26
25-->Q
26-->Q
28-->2A
28-->2J
28-->2L
28-->5
28-->Q
28-->3B
28-->4A
28-->HC
29-->Q
29-->41
29-->HC
2A-->2J
2A-->Q
2A-->HC
2B-->2C
2B-->3B
2B-->F3
2B-->HC
2C-->3B
2C-->F3
2C-->HC
2D-->Q
2D-->3B
2E-->Q
2E-->HC
2F-->2J
2F-->2L
2F-->B
2F-->Q
2F-->18
2G-->28
2G-->29
2G-->2A
2G-->2B
2G-->2C
2G-->2D
2G-->2E
2G-->2F
2G-->2H
2G-->2I
2G-->2J
2G-->2K
2G-->2L
2H-->28
2H-->29
2H-->2I
2H-->2J
2H-->Q
2H-->3B
2H-->HC
2I-->29
2I-->HC
2J-->Q
2J-->46
2J-->4A
2K-->Q
2L-->2J
2L-->2K
2L-->Q
2L-->4A
2N-->Q
2N-->HC
2O-->2N
2O-->Q
2O-->HC
2P-->2R
2P-->36
2P-->HC
2Q-->2X
2Q-->Q
2R-->2Q
2R-->2X
2R-->Q
2R-->HC
2S-->2Q
2S-->2X
2S-->Q
2S-->HC
2T-->2X
2T-->Q
2U-->Q
2V-->2Q
2V-->2X
2V-->3J
2V-->Q
2W-->HC
2X-->2U
2X-->2Y
2X-->Q
2X-->4A
2Y-->5
2Y-->Q
2Z-->Q
30-->2R
30-->36
30-->Q
30-->HC
31-->Q
32-->Q
32-->HC
33-->HC
34-->35
35-->36
35-->Q
36-->2R
36-->Q
36-->HC
37-->38
37-->3A
37-->3S
37-->Q
38-->2R
38-->36
38-->HC
39-->36
39-->3U
39-->HC
3A-->2R
3A-->30
3A-->36
3A-->HC
3B-->2N
3B-->2O
3B-->2P
3B-->2Q
3B-->2R
3B-->2S
3B-->2T
3B-->2U
3B-->2V
3B-->2W
3B-->2X
3B-->2Y
3B-->2Z
3B-->30
3B-->31
3B-->32
3B-->33
3B-->34
3B-->35
3B-->36
3B-->37
3B-->38
3B-->39
3B-->3A
3B-->3C
3B-->3D
3B-->3E
3B-->3F
3B-->3G
3B-->3H
3B-->3I
3B-->3J
3B-->3K
3B-->3L
3B-->3M
3B-->3N
3B-->3O
3B-->3P
3B-->3Q
3B-->3R
3B-->3S
3B-->3T
3B-->3U
3B-->3V
3C-->2Y
3C-->Q
3D-->2Y
3D-->5
3D-->Q
3E-->Q
3E-->HC
3F-->3V
3H-->HC
3I-->2X
3I-->Q
3J-->HC
3K-->HC
3L-->2X
3L-->B
3L-->Q
3L-->HC
3M-->3L
3M-->HC
3N-->Q
3N-->HC
3O-->3I
3O-->Q
3O-->HC
3P-->2Q
3P-->2T
3P-->Q
3Q-->2X
3Q-->Q
3Q-->4A
3R-->Q
3R-->4A
3S-->35
3T-->2X
3T-->Q
3T-->HC
3U-->2X
3U-->3I
3U-->Q
3V-->2R
3V-->Q
3V-->HC
3X-->3Y
40-->42
41-->40
41-->42
41-->43
43-->42
45-->Q
46-->45
46-->47
46-->48
47-->Q
48-->Q
48-->4A
4A-->4B
4A-->4C
4A-->4D
4A-->4F
4A-->4E
4B-->Q
4C-->4F
4C-->Q
4C-->HC
4D-->4F
4D-->Q
4E-->4D
4E-->4F
4E-->Q
4F-->6
4F-->Q
4F-->HC
4H-->57
4H-->Q
4I-->Q
4J-->Q
4K-->Q
4L-->52
4L-->54
4L-->F3
4M-->3B
4M-->HC
4N-->Q
4N-->2G
4N-->3B
4N-->HC
4Q-->FZ
4Q-->HC
4S-->4M
4S-->4N
4S-->Q
4S-->3B
4S-->F3
4S-->FZ
4S-->HC
4U-->4M
4U-->4N
4U-->Q
4U-->2G
4U-->3B
4U-->F3
4U-->FZ
4W-->4H
4W-->4I
4W-->4Q
4W-->FZ
4Y-->4I
4Y-->4K
4Y-->Q
4Y-->FZ
4Y-->HC
4Y-->HT
4Y-->HU
50-->4S
50-->Q
50-->2G
50-->7B
50-->FZ
50-->HC
52-->57
52-->4Q
52-->4Y
52-->50
52-->2G
52-->7B
52-->FZ
52-->HC
54-->4H
54-->4I
54-->4J
54-->57
54-->4U
54-->4W
54-->4Y
54-->Q
54-->2G
54-->FZ
54-->HC
55-->4Q
55-->4S
55-->4U
55-->4W
55-->4Y
55-->52
55-->54
56-->4I
56-->4K
56-->4L
56-->55
57-->HC
59-->5G
59-->5T
5B-->1Q
5C-->5B
5C-->60
5C-->Q
5C-->1Q
5C-->2G
5D-->Q
5D-->FZ
5G-->5A
5G-->5D
5G-->5I
5G-->B
5G-->Q
5G-->2G
5G-->FZ
5G-->HC
5I-->5A
5I-->Q
5I-->FZ
5J-->5G
5J-->5I
5J-->5N
5J-->5P
5J-->5R
5J-->5T
5L-->5V
5L-->5X
5L-->B
5L-->Q
5L-->2G
5L-->FZ
5N-->5W
5N-->2G
5N-->FZ
5N-->HC
5P-->5V
5P-->5L
5P-->B
5P-->Q
5P-->2G
5P-->FZ
5R-->5Y
5R-->60
5R-->FZ
5R-->HC
5T-->5W
5T-->5Z
5T-->60
5T-->5N
5T-->5P
5T-->5R
5T-->Q
5T-->2G
5T-->FZ
5T-->HC
5U-->59
5U-->5A
5U-->5B
5U-->5C
5U-->5J
5U-->5W
5U-->5Z
5U-->60
5V-->5X
5V-->Q
5W-->5Z
5W-->Q
5X-->Q
5Y-->Q
5Z-->5X
5Z-->Q
60-->5Y
60-->B
60-->Q
60-->2G
60-->HC
62-->67
65-->FZ
67-->6A
67-->6B
67-->6C
67-->6D
67-->65
67-->FZ
68-->67
6C-->6A
6D-->6B
6E-->62
6E-->68
6G-->Q
6K-->2G
6K-->FZ
6K-->HC
6M-->2G
6M-->4A
6M-->FZ
6M-->HC
6O-->7D
6O-->7E
6O-->2G
6O-->3B
6O-->F3
6O-->FZ
6O-->HC
6Q-->6G
6Q-->6H
6Q-->7D
6Q-->7E
6Q-->6S
6Q-->6U
6Q-->2G
6Q-->FZ
6Q-->HC
6S-->2G
6S-->FZ
6U-->6H
6U-->FZ
6W-->78
6W-->79
6W-->Q
6W-->FZ
6Y-->78
6Y-->79
6Y-->7D
6Y-->6K
6Y-->6M
6Y-->6O
6Y-->6Q
6Y-->6W
6Y-->71
6Y-->73
6Y-->75
6Y-->77
6Y-->2G
6Y-->3B
6Y-->FZ
6Y-->HC
6Z-->6K
6Z-->6M
6Z-->6O
6Z-->6Q
6Z-->6S
6Z-->6W
6Z-->6Y
6Z-->71
6Z-->73
6Z-->75
6Z-->77
71-->6S
71-->2G
71-->3B
71-->4A
71-->F3
71-->FZ
71-->HC
73-->7D
73-->7E
73-->2G
73-->FZ
73-->HC
75-->7C
75-->7D
75-->7E
75-->2G
75-->3B
75-->4A
75-->F3
75-->FZ
75-->HC
77-->7D
77-->2G
77-->FZ
77-->HC
78-->79
78-->Q
79-->Q
7A-->6Y
7A-->F3
7B-->6Z
7B-->7A
7B-->7D
7C-->2G
7C-->3B
7D-->6G
7D-->7C
7D-->7E
7D-->2G
7D-->3B
7D-->4A
7D-->HC
7E-->Q
7E-->4A
7E-->HC
7I-->7L
7I-->7N
7I-->Q
7I-->20
7I-->3X
7I-->FZ
7I-->HC
7J-->7I
7L-->20
7L-->FZ
7N-->Q
7N-->20
7N-->FZ
7O-->7J
7S-->7V
7S-->7X
7S-->2G
7S-->FZ
7T-->7S
7T-->7V
7T-->7X
7V-->2G
7V-->3B
7V-->F3
7V-->FZ
7V-->HC
7X-->Q
7X-->2G
7X-->3B
7X-->4A
7X-->F3
7X-->FZ
7X-->HC
7Y-->7S
7Y-->F3
7Z-->7T
7Z-->7Y
83-->8K
83-->8M
83-->Q
83-->2G
83-->3B
83-->FZ
83-->HC
85-->8L
85-->FZ
87-->83
87-->8D
87-->8G
87-->FZ
89-->Q
89-->FZ
8B-->8O
8B-->FZ
8D-->8L
8D-->8M
8D-->8O
8D-->85
8D-->89
8D-->8B
8D-->Q
8D-->2G
8D-->FZ
8D-->HC
8E-->83
8E-->85
8E-->87
8E-->89
8E-->8B
8E-->8D
8E-->8G
8E-->8I
8G-->8J
8G-->8M
8G-->8Q
8G-->8R
8G-->8I
8G-->2G
8G-->FZ
8G-->HC
8I-->8R
8J-->Q
8K-->Q
8K-->3B
8K-->FZ
8K-->HC
8L-->8J
8L-->Q
8L-->3B
8L-->FZ
8L-->HC
8M-->Q
8M-->2G
8M-->3B
8M-->4A
8N-->87
8N-->F3
8O-->Q
8O-->3B
8O-->FZ
8O-->HC
8P-->8E
8P-->8J
8P-->8K
8P-->8L
8P-->8M
8P-->8N
8P-->8O
8P-->8Q
8P-->8R
8Q-->3B
8Q-->F3
8Q-->HC
8V-->94
8V-->FZ
8X-->95
8X-->8Z
8X-->FZ
8Z-->95
8Z-->FZ
91-->95
91-->FZ
92-->8V
92-->8X
92-->8Z
92-->91
96-->8V
96-->8X
96-->91
96-->95
97-->92
97-->95
97-->96
9B-->1G
9B-->FZ
9C-->9B
9D-->9B
9E-->9C
9E-->9D
9G-->Q
9J-->AF
9J-->56
9J-->FZ
9L-->FZ
9N-->9R
9N-->FZ
9P-->9R
9P-->FZ
9R-->FZ
9T-->9G
9T-->9R
9T-->FZ
9V-->AJ
9V-->FZ
9X-->9G
9X-->FZ
9Z-->AE
9Z-->18
9Z-->2G
9Z-->FZ
A1-->9G
A1-->AD
A1-->AJ
A1-->AK
A1-->9N
A1-->9P
A1-->9T
A1-->9V
A1-->9X
A1-->A3
A1-->Q
A1-->18
A1-->FZ
A3-->AD
A3-->18
A3-->FZ
A3-->HC
A5-->AF
A5-->AK
A5-->9Z
A5-->AC
A5-->Q
A5-->18
A5-->FZ
A7-->AE
A7-->Q
A7-->18
A7-->2G
A7-->FZ
A9-->AG
A9-->9L
A9-->A1
A9-->A5
A9-->A7
A9-->2G
A9-->FZ
AA-->A1
AA-->A3
AA-->A5
AA-->A7
AA-->A9
AC-->AF
AC-->9J
AC-->Q
AC-->FZ
AD-->18
AD-->FZ
AE-->Q
AE-->18
AE-->HC
AF-->Q
AG-->9G
AG-->AD
AG-->AF
AG-->AK
AG-->Q
AG-->18
AG-->2G
AG-->56
AH-->A9
AI-->9G
AI-->AA
AI-->AF
AI-->AH
AI-->AJ
AI-->AK
AJ-->9G
AK-->Q
AM-->3B
AP-->AM
AP-->BQ
AP-->FZ
AP-->HC
AR-->BM
AR-->FZ
AT-->FZ
AV-->BN
AV-->BO
AV-->BQ
AV-->2G
AV-->3B
AV-->FZ
AX-->BQ
AX-->41
AX-->F3
AX-->FZ
AZ-->BL
AZ-->BQ
AZ-->AT
AZ-->2G
AZ-->3B
AZ-->F3
AZ-->FZ
AZ-->HC
B1-->BO
B1-->BQ
B1-->AP
B1-->B3
B1-->2G
B1-->3B
B1-->FZ
B1-->HC
B3-->FZ
B5-->BM
B5-->BQ
B5-->AR
B7-->BM
B7-->BQ
B7-->FZ
B9-->BQ
B9-->BT
B9-->AV
B9-->AZ
B9-->B1
B9-->B3
B9-->B5
B9-->B7
B9-->BD
B9-->BK
B9-->2G
B9-->3B
B9-->F3
B9-->FZ
B9-->HC
BB-->BM
BB-->BQ
BB-->AP
BB-->AR
BB-->AX
BB-->B5
BB-->B7
BB-->FZ
BD-->BQ
BD-->2G
BD-->3B
BD-->4A
BD-->F3
BD-->FZ
BD-->HC
BE-->AP
BE-->AR
BE-->AT
BE-->AV
BE-->AZ
BE-->B1
BE-->B7
BE-->B9
BE-->BB
BE-->BD
BE-->BG
BE-->BI
BE-->BK
BG-->BI
BG-->FZ
BI-->BO
BI-->BQ
BI-->BS
BI-->BT
BI-->FZ
BI-->HC
BK-->BQ
BK-->BS
BK-->BT
BK-->BI
BK-->Q
BK-->FZ
BL-->3B
BL-->F3
BL-->HC
BM-->Q
BN-->BO
BN-->Q
BN-->3B
BN-->FZ
BN-->HC
BO-->HC
BP-->B9
BP-->BB
BP-->BG
BP-->F3
BQ-->AM
BQ-->BO
BQ-->Q
BQ-->2G
BQ-->3B
BQ-->41
BQ-->4A
BR-->BE
BR-->BM
BR-->BO
BR-->BP
BR-->BQ
BR-->BS
BR-->BT
BS-->Q
BT-->Q
BW-->BY
BW-->C2
BW-->C4
BW-->C6
BY-->C0
BY-->C2
BY-->C4
BY-->C6
BY-->FZ
C0-->C9
C0-->5U
C0-->FZ
C2-->C9
C2-->1Q
C2-->2G
C2-->5U
C2-->FZ
C4-->Q
C4-->1Q
C4-->2G
C4-->5U
C4-->FZ
C4-->HC
C6-->Q
C6-->2G
C6-->5U
C6-->FZ
C6-->HC
C7-->BW
C7-->C8
C8-->BY
C9-->5U
C9-->FZ
CC-->CE
CC-->CG
CC-->CI
CC-->CK
CC-->CM
CC-->CO
CC-->CQ
CC-->CS
CC-->CU
CE-->CK
CE-->Q
CE-->1J
CE-->FZ
CE-->HC
CG-->Q
CG-->1J
CG-->F3
CG-->FZ
CI-->CW
CI-->FZ
CK-->Q
CK-->1J
CK-->F3
CK-->FZ
CK-->HC
CM-->CX
CM-->D1
CM-->CE
CM-->CG
CM-->CO
CM-->CQ
CM-->CS
CM-->1J
CM-->2G
CM-->FZ
CO-->CY
CO-->Q
CO-->2G
CO-->FZ
CO-->HU
CQ-->Q
CQ-->2G
CQ-->FZ
CQ-->HC
CS-->CZ
CS-->Q
CS-->1J
CS-->2G
CS-->F3
CS-->FZ
CU-->CW
CU-->D1
CU-->CI
CU-->CO
CU-->Q
CU-->FZ
CV-->CC
CV-->CW
CV-->CX
CV-->CY
CV-->CZ
CV-->D0
CV-->D1
CW-->CX
CW-->CY
CW-->Q
CW-->1J
CW-->FZ
CW-->HC
CX-->1J
CX-->FZ
CX-->HC
CY-->Q
CZ-->1J
CZ-->HC
D0-->CM
D0-->CU
D0-->F3
D1-->Q
D1-->1J
D1-->2G
D1-->HC
D3-->FZ
D6-->D3
D6-->DL
D6-->D8
D6-->DA
D6-->2G
D6-->3B
D6-->FZ
D6-->HC
D8-->D3
D8-->FZ
DA-->D3
DA-->FZ
DB-->D6
DB-->D8
DB-->DA
DB-->DF
DB-->DH
DD-->FZ
DF-->D6
DF-->DH
DF-->2G
DF-->FZ
DH-->DK
DH-->DL
DH-->DD
DH-->2G
DH-->3B
DH-->F3
DH-->FZ
DH-->HC
DI-->DB
DI-->DM
DJ-->Q
DJ-->3B
DK-->FZ
DL-->DJ
DL-->Q
DL-->2G
DL-->3B
DL-->4A
DM-->DF
DP-->DX
DR-->1G
DR-->FZ
DT-->2G
DT-->FZ
DT-->HC
DV-->7O
DV-->FZ
DX-->DR
DX-->DT
DX-->DV
DX-->DZ
DX-->E1
DX-->E3
DX-->FZ
DZ-->2G
DZ-->FZ
DZ-->HC
E1-->2G
E1-->FZ
E1-->HC
E3-->2G
E3-->41
E3-->FZ
E4-->DP
E4-->E5
E5-->DX
E7-->Q
EA-->Q
EA-->2G
EA-->46
EA-->FZ
EA-->HC
EC-->E7
ED-->EF
ED-->EJ
ED-->EL
ED-->EP
ED-->ER
EF-->E7
EF-->B
EF-->2G
EF-->FZ
EH-->E7
EH-->EU
EH-->EC
EH-->FZ
EH-->HC
EJ-->E7
EJ-->EA
EJ-->B
EJ-->Q
EJ-->2G
EJ-->46
EJ-->5U
EJ-->FZ
EJ-->HC
EL-->E7
EL-->ET
EL-->B
EL-->2G
EL-->FZ
EL-->HC
EN-->E7
EN-->EU
EN-->EC
EN-->FZ
EN-->HC
EP-->E7
EP-->ET
EP-->EU
EP-->EW
EP-->EF
EP-->EH
EP-->EJ
EP-->EL
EP-->EN
EP-->ER
EP-->B
EP-->Q
EP-->2G
EP-->4A
EP-->5U
EP-->FZ
EP-->HC
ER-->2G
ER-->4A
ER-->FZ
ER-->HC
ES-->EV
ET-->Q
ET-->4A
EU-->Q
EU-->HC
EV-->EP
EW-->Q
EW-->4A
F3-->EZ
F3-->F0
F3-->F2
F3-->F4
F3-->F5
F5-->HC
F8-->FE
F8-->FS
F8-->FU
F8-->G1
F8-->GT
F8-->Q
F8-->HC
FA-->HC
FC-->HC
FE-->HC
FG-->HC
FI-->FE
FI-->G3
FI-->G7
FI-->GT
FK-->HC
FM-->FE
FM-->FQ
FM-->HC
FO-->HC
FQ-->HC
FS-->FW
FS-->GT
FU-->HC
FW-->HC
FZ-->F8
FZ-->FA
FZ-->FC
FZ-->FE
FZ-->FG
FZ-->FI
FZ-->FK
FZ-->FM
FZ-->FO
FZ-->FQ
FZ-->FS
FZ-->FU
FZ-->FW
FZ-->FY
FZ-->G1
FZ-->G3
FZ-->G5
FZ-->G7
FZ-->G9
FZ-->GB
FZ-->GD
FZ-->GF
FZ-->GH
FZ-->GJ
FZ-->GL
FZ-->GN
FZ-->GP
FZ-->GR
FZ-->GT
G1-->HC
G3-->HC
G5-->FW
G7-->HC
G9-->FW
G9-->GT
GB-->FE
GB-->FW
GB-->GT
GB-->HC
GD-->HC
GF-->HC
GH-->FE
GH-->2G
GJ-->F8
GJ-->FE
GJ-->FW
GJ-->GD
GJ-->GT
GJ-->Q
GJ-->HC
GL-->HC
GN-->GF
GN-->GT
GN-->HC
GP-->HC
GR-->HC
GT-->HC
GV-->H4
GZ-->H9
H2-->H9
H3-->H4
H4-->H9
H8-->H9
HC-->GV
HC-->GW
HC-->GX
HC-->GY
HC-->GZ
HC-->H0
HC-->H1
HC-->H2
HC-->H4
HC-->H3
HC-->H5
HC-->H6
HC-->H7
HC-->H9
HC-->HA
HC-->HB
HC-->HD
HC-->HE
HC-->HF
HC-->HG
HC-->HH
HC-->HI
HC-->HJ
HC-->HK
HC-->HL
HC-->HM
HC-->HN
HC-->HO
HC-->HP
HC-->HQ
HC-->HV
HC-->HW
HG-->H9
HJ-->H2
HJ-->HK
HK-->H2
HN-->GZ
```
