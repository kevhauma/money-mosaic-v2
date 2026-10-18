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
- 445 leaf nodes, 1392 edges.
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
16["import.service.ts"]
17["index.ts"]
18["reading-guess.ts"]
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
subgraph A4["import-reading-lines"]
A5["import-reading-lines.component.ts"]
end
subgraph A6["import-reading-section"]
A7["import-reading-section.component.ts"]
end
subgraph A8["import-select-step"]
A9["import-select-step.component.ts"]
end
subgraph AA["import-summary-step"]
AB["import-summary-step.component.ts"]
end
subgraph AC["import-wizard"]
AD["import-wizard.component.ts"]
end
AE["index.ts"]
subgraph AF["queued-file-row"]
AG["queued-file-row.component.ts"]
end
end
AH["duplicate-scan.ts"]
AI["import-history-rows.ts"]
AJ["import-queue.ts"]
AK["import-wizard-session.ts"]
AL["import.routes.ts"]
AM["index.ts"]
AN["mapper-steps.ts"]
AO["mapping-profiles.store.ts"]
AP["reading-statements.ts"]
end
subgraph AQ["feature-income"]
AR["career-start-date.ts"]
subgraph AS["components"]
subgraph AT["income-career-start"]
AU["income-career-start.component.ts"]
end
subgraph AV["income-category-checklist"]
AW["income-category-checklist.component.ts"]
end
subgraph AX["income-chart-cell"]
AY["income-chart-cell.component.ts"]
end
subgraph AZ["income-events-sidebar"]
B0["income-events-sidebar.component.ts"]
end
subgraph B1["income-gross-color"]
B2["income-gross-color.component.ts"]
end
subgraph B3["income-gross-net-section"]
B4["income-gross-net-section.component.ts"]
end
subgraph B5["income-growth-panel"]
B6["income-growth-panel.component.ts"]
end
subgraph B7["income-inference-note"]
B8["income-inference-note.component.ts"]
end
subgraph B9["income-lump-sum-checklist"]
BA["income-lump-sum-checklist.component.ts"]
end
subgraph BB["income-main-category"]
BC["income-main-category.component.ts"]
end
subgraph BD["income-overview"]
BE["income-overview.component.ts"]
end
subgraph BF["income-settings-page"]
BG["income-settings-page.component.ts"]
end
subgraph BH["income-yearly-panel"]
BI["income-yearly-panel.component.ts"]
end
BJ["index.ts"]
subgraph BK["salary-details-page"]
BL["salary-details-page.component.ts"]
end
subgraph BM["salary-metadata-table"]
BN["salary-metadata-table.component.ts"]
end
subgraph BO["salary-month-modal"]
BP["salary-month-modal.component.ts"]
end
end
BQ["gross-net-chart-options.ts"]
BR["income-category-vm.ts"]
BS["income-event-vm.ts"]
BT["income-granularity.ts"]
BU["income.routes.ts"]
BV["income.store.ts"]
BW["index.ts"]
BX["salary-metadata-edit.ts"]
BY["salary-metadata-rows.ts"]
end
subgraph BZ["feature-learning"]
subgraph C0["components"]
C1["index.ts"]
subgraph C2["learning-overview"]
C3["learning-overview.component.ts"]
end
subgraph C4["model-status-badge"]
C5["model-status-badge.component.ts"]
end
subgraph C6["model-status"]
C7["model-status.component.ts"]
end
subgraph C8["rule-proposals"]
C9["rule-proposals.component.ts"]
end
subgraph CA["suggestions-table"]
CB["suggestions-table.component.ts"]
end
end
CC["index.ts"]
CD["learning.routes.ts"]
CE["model-status-display.ts"]
end
subgraph CF["feature-loans"]
subgraph CG["components"]
CH["index.ts"]
subgraph CI["loan-amortization-table"]
CJ["loan-amortization-table.component.ts"]
end
subgraph CK["loan-balance-chart"]
CL["loan-balance-chart.component.ts"]
end
subgraph CM["loan-card"]
CN["loan-card.component.ts"]
end
subgraph CO["loan-composition-chart"]
CP["loan-composition-chart.component.ts"]
end
subgraph CQ["loan-detail"]
CR["loan-detail.component.ts"]
end
subgraph CS["loan-form"]
CT["loan-form.component.ts"]
end
subgraph CU["loan-payments-list"]
CV["loan-payments-list.component.ts"]
end
subgraph CW["loan-what-if"]
CX["loan-what-if.component.ts"]
end
subgraph CY["loans-overview"]
CZ["loans-overview.component.ts"]
end
end
D0["index.ts"]
D1["loan-card-vm.ts"]
D2["loan-schedule-status.ts"]
D3["loan-types.ts"]
D4["loan-what-if-vm.ts"]
D5["loans.routes.ts"]
D6["loans.store.ts"]
end
subgraph D7["feature-recurring"]
D8["bills-calendar-vm.ts"]
subgraph D9["components"]
subgraph DA["bills-calendar"]
DB["bills-calendar.component.ts"]
end
subgraph DC["bills-day-list"]
DD["bills-day-list.component.ts"]
end
subgraph DE["bills-month-grid"]
DF["bills-month-grid.component.ts"]
end
DG["index.ts"]
subgraph DH["recurring-dismissed-list"]
DI["recurring-dismissed-list.component.ts"]
end
subgraph DJ["recurring-overview"]
DK["recurring-overview.component.ts"]
end
subgraph DL["recurring-payments-panel"]
DM["recurring-payments-panel.component.ts"]
end
end
DN["index.ts"]
DO["recurring-overrides.ts"]
DP["recurring-payments-row-vm.ts"]
DQ["recurring-series.store.ts"]
DR["recurring.routes.ts"]
end
subgraph DS["feature-settings"]
subgraph DT["components"]
DU["index.ts"]
subgraph DV["settings-about-section"]
DW["settings-about-section.component.ts"]
end
subgraph DX["settings-currency-locale-section"]
DY["settings-currency-locale-section.component.ts"]
end
subgraph DZ["settings-data-section"]
E0["settings-data-section.component.ts"]
end
subgraph E1["settings-overview"]
E2["settings-overview.component.ts"]
end
subgraph E3["settings-privacy-section"]
E4["settings-privacy-section.component.ts"]
end
subgraph E5["settings-reporting-section"]
E6["settings-reporting-section.component.ts"]
end
subgraph E7["settings-theme-section"]
E8["settings-theme-section.component.ts"]
end
end
E9["index.ts"]
EA["settings.routes.ts"]
end
subgraph EB["feature-transactions"]
EC["category-picker.ts"]
subgraph ED["components"]
subgraph EE["attribution-override-fieldset"]
EF["attribution-override-fieldset.component.ts"]
end
subgraph EG["category-select-cell"]
EH["category-select-cell.component.ts"]
end
EI["index.ts"]
subgraph EJ["transaction-bulk-bar"]
EK["transaction-bulk-bar.component.ts"]
end
subgraph EL["transaction-card"]
EM["transaction-card.component.ts"]
end
subgraph EN["transaction-edit-form"]
EO["transaction-edit-form.component.ts"]
end
subgraph EP["transaction-filters"]
EQ["transaction-filters.component.ts"]
end
subgraph ER["transaction-row"]
ES["transaction-row.component.ts"]
end
subgraph ET["transactions-overview"]
EU["transactions-overview.component.ts"]
end
subgraph EV["transfer-review"]
EW["transfer-review.component.ts"]
end
end
EX["index.ts"]
EY["transaction-filters.ts"]
EZ["transaction-row-vm.ts"]
F0["transactions.routes.ts"]
F1["transfer-label.ts"]
end
subgraph F2["shared"]
subgraph F3["echarts"]
F4["bucketed-axis-option.ts"]
F5["chart-theme.ts"]
F6["echarts-jsdom.testing.ts"]
F7["echarts-setup.ts"]
F8["index.ts"]
F9["legend-option.ts"]
FA["tooltip-formatter.ts"]
end
subgraph FB["ui"]
subgraph FC["absolute-range-panel"]
FD["absolute-range-panel.component.ts"]
end
subgraph FE["alert"]
FF["alert.component.ts"]
end
subgraph FG["badge"]
FH["badge.component.ts"]
end
subgraph FI["button"]
FJ["button.component.ts"]
end
subgraph FK["collapse"]
FL["collapse.component.ts"]
end
subgraph FM["confirm-dialog"]
FN["confirm-dialog.component.ts"]
end
subgraph FO["cycle-picker"]
FP["cycle-picker.component.ts"]
end
subgraph FQ["date-range-input"]
FR["date-range-input.component.ts"]
end
subgraph FS["divider"]
FT["divider.component.ts"]
end
subgraph FU["dropdown"]
FV["dropdown.component.ts"]
end
subgraph FW["empty-state"]
FX["empty-state.component.ts"]
end
subgraph FY["fieldset"]
FZ["fieldset.component.ts"]
end
subgraph G0["flex"]
G1["flex.component.ts"]
end
subgraph G2["granularity-picker"]
G3["granularity-picker.component.ts"]
end
G4["index.ts"]
subgraph G5["input"]
G6["input.component.ts"]
end
subgraph G7["label"]
G8["label.component.ts"]
end
subgraph G9["loading-skeleton"]
GA["loading-skeleton.component.ts"]
end
subgraph GB["modal"]
GC["mm-modal.component.ts"]
end
subgraph GD["page-header"]
GE["page-header.component.ts"]
end
subgraph GF["paginator"]
GG["paginator.component.ts"]
end
subgraph GH["paper"]
GI["paper.component.ts"]
end
subgraph GJ["privacy-blur"]
GK["privacy-blur.component.ts"]
end
subgraph GL["privacy-toggle"]
GM["privacy-toggle.component.ts"]
end
subgraph GN["range-picker"]
GO["range-picker.component.ts"]
end
subgraph GP["select"]
GQ["select.component.ts"]
end
subgraph GR["stat-card"]
GS["stat-card.component.ts"]
end
subgraph GT["table"]
GU["table.component.ts"]
end
subgraph GV["tabs"]
GW["tabs.component.ts"]
end
subgraph GX["typography"]
GY["typography.component.ts"]
end
end
subgraph GZ["utils"]
H0["calendar-cycles.ts"]
H1["compact-viewport.ts"]
H2["confidence-color.ts"]
H3["confirm-state.ts"]
H4["currency-format.ts"]
H5["currency-symbol-presets.ts"]
H6["daisy-classes.ts"]
H7["date-buckets.ts"]
H8["date-format.pipe.ts"]
H9["date-format.ts"]
HA["debounced-text.ts"]
HB["download-json.ts"]
HC["fingerprint.ts"]
HD["format-settings.testing.ts"]
HE["format-settings.ts"]
HF["hidden-amount.ts"]
HG["iban.ts"]
HH["index.ts"]
HI["link-control-to-setting.ts"]
HJ["locale-presets.ts"]
HK["money-color.ts"]
HL["number-format.ts"]
HM["pagination.ts"]
HN["percentage.ts"]
HO["quick-ranges.ts"]
HP["range-expression.ts"]
HQ["search-params.ts"]
HR["selection-model.ts"]
HS["signed-amount.pipe.ts"]
HT["sortable.ts"]
HU["structural-filters.ts"]
HV["theme-hooks.ts"]
HW["unrendered-markup.testing.ts"]
subgraph HX["validators"]
HY["iban.validator.ts"]
HZ["percentage.validator.ts"]
end
I0["with-archivable.ts"]
I1["with-persisted-crud.ts"]
end
end
end
end
4-->Q
4-->4A
5-->4
5-->6
6-->Q
6-->HH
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
G-->HC
G-->HE
H-->G
H-->41
H-->HH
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
10-->HH
11-->15
11-->Q
12-->14
12-->15
13-->12
13-->15
14-->Q
15-->14
15-->Q
16-->14
16-->Q
16-->4A
16-->HH
17-->10
17-->11
17-->12
17-->14
17-->15
17-->16
17-->18
18-->Q
1B-->2G
1B-->FJ
1B-->GY
1D-->1B
1G-->1F
1I-->HH
1J-->1I
1J-->1K
1J-->1L
1K-->1I
1K-->Q
1K-->HH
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
28-->HH
29-->Q
29-->41
29-->HH
2A-->2J
2A-->Q
2A-->HH
2B-->2C
2B-->3B
2B-->F8
2B-->HH
2C-->3B
2C-->F8
2C-->HH
2D-->Q
2D-->3B
2E-->Q
2E-->HH
2F-->2J
2F-->2L
2F-->B
2F-->Q
2F-->17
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
2H-->HH
2I-->29
2I-->HH
2J-->Q
2J-->46
2J-->4A
2K-->Q
2L-->2J
2L-->2K
2L-->Q
2L-->4A
2N-->Q
2N-->HH
2O-->2N
2O-->Q
2O-->HH
2P-->2R
2P-->36
2P-->HH
2Q-->2X
2Q-->Q
2R-->2Q
2R-->2X
2R-->Q
2R-->HH
2S-->2Q
2S-->2X
2S-->Q
2S-->HH
2T-->2X
2T-->Q
2U-->Q
2V-->2Q
2V-->2X
2V-->3J
2V-->Q
2W-->HH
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
30-->HH
31-->Q
32-->Q
32-->HH
33-->HH
34-->35
35-->36
35-->Q
36-->2R
36-->Q
36-->HH
37-->38
37-->3A
37-->3S
37-->Q
38-->2R
38-->36
38-->HH
39-->36
39-->3U
39-->HH
3A-->2R
3A-->30
3A-->36
3A-->HH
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
3E-->HH
3F-->3V
3H-->HH
3I-->2X
3I-->Q
3J-->HH
3K-->HH
3L-->2X
3L-->B
3L-->Q
3L-->HH
3M-->3L
3M-->HH
3N-->Q
3N-->HH
3O-->3I
3O-->Q
3O-->HH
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
3T-->HH
3U-->2X
3U-->3I
3U-->Q
3V-->2R
3V-->Q
3V-->HH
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
4C-->HH
4D-->4F
4D-->Q
4E-->4D
4E-->4F
4E-->Q
4F-->6
4F-->Q
4F-->HH
4H-->57
4H-->Q
4I-->Q
4J-->Q
4K-->Q
4L-->52
4L-->54
4L-->F8
4M-->3B
4M-->HH
4N-->Q
4N-->2G
4N-->3B
4N-->HH
4Q-->G4
4Q-->HH
4S-->4M
4S-->4N
4S-->Q
4S-->3B
4S-->F8
4S-->G4
4S-->HH
4U-->4M
4U-->4N
4U-->Q
4U-->2G
4U-->3B
4U-->F8
4U-->G4
4W-->4H
4W-->4I
4W-->4Q
4W-->G4
4Y-->4I
4Y-->4K
4Y-->Q
4Y-->G4
4Y-->HH
4Y-->HY
4Y-->HZ
50-->4S
50-->Q
50-->2G
50-->7B
50-->G4
50-->HH
52-->57
52-->4Q
52-->4Y
52-->50
52-->2G
52-->7B
52-->G4
52-->HH
54-->4H
54-->4I
54-->4J
54-->57
54-->4U
54-->4W
54-->4Y
54-->Q
54-->2G
54-->G4
54-->HH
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
57-->HH
59-->5G
59-->5T
5B-->1Q
5C-->5B
5C-->60
5C-->Q
5C-->1Q
5C-->2G
5D-->Q
5D-->G4
5G-->5A
5G-->5D
5G-->5I
5G-->B
5G-->Q
5G-->2G
5G-->G4
5G-->HH
5I-->5A
5I-->Q
5I-->G4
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
5L-->G4
5N-->5W
5N-->2G
5N-->G4
5N-->HH
5P-->5V
5P-->5L
5P-->B
5P-->Q
5P-->2G
5P-->G4
5R-->5Y
5R-->60
5R-->G4
5R-->HH
5T-->5W
5T-->5Z
5T-->60
5T-->5N
5T-->5P
5T-->5R
5T-->Q
5T-->2G
5T-->G4
5T-->HH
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
60-->HH
62-->67
65-->G4
67-->6A
67-->6B
67-->6C
67-->6D
67-->65
67-->G4
68-->67
6C-->6A
6D-->6B
6E-->62
6E-->68
6G-->Q
6K-->2G
6K-->G4
6K-->HH
6M-->2G
6M-->4A
6M-->G4
6M-->HH
6O-->7D
6O-->7E
6O-->2G
6O-->3B
6O-->F8
6O-->G4
6O-->HH
6Q-->6G
6Q-->6H
6Q-->7D
6Q-->7E
6Q-->6S
6Q-->6U
6Q-->2G
6Q-->G4
6Q-->HH
6S-->2G
6S-->G4
6U-->6H
6U-->G4
6W-->78
6W-->79
6W-->Q
6W-->G4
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
6Y-->G4
6Y-->HH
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
71-->F8
71-->G4
71-->HH
73-->7D
73-->7E
73-->2G
73-->G4
73-->HH
75-->7C
75-->7D
75-->7E
75-->2G
75-->3B
75-->4A
75-->F8
75-->G4
75-->HH
77-->7D
77-->2G
77-->G4
77-->HH
78-->79
78-->Q
79-->Q
7A-->6Y
7A-->F8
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
7D-->HH
7E-->Q
7E-->4A
7E-->HH
7I-->7L
7I-->7N
7I-->Q
7I-->20
7I-->3X
7I-->G4
7I-->HH
7J-->7I
7L-->20
7L-->G4
7N-->Q
7N-->20
7N-->G4
7O-->7J
7S-->7V
7S-->7X
7S-->2G
7S-->G4
7T-->7S
7T-->7V
7T-->7X
7V-->2G
7V-->3B
7V-->F8
7V-->G4
7V-->HH
7X-->Q
7X-->2G
7X-->3B
7X-->4A
7X-->F8
7X-->G4
7X-->HH
7Y-->7S
7Y-->F8
7Z-->7T
7Z-->7Y
83-->8K
83-->8M
83-->Q
83-->2G
83-->3B
83-->G4
83-->HH
85-->8L
85-->G4
87-->83
87-->8D
87-->8G
87-->G4
89-->Q
89-->G4
8B-->8O
8B-->G4
8D-->8L
8D-->8M
8D-->8O
8D-->85
8D-->89
8D-->8B
8D-->Q
8D-->2G
8D-->G4
8D-->HH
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
8G-->G4
8G-->HH
8I-->8R
8J-->Q
8K-->Q
8K-->3B
8K-->G4
8K-->HH
8L-->8J
8L-->Q
8L-->3B
8L-->G4
8L-->HH
8M-->Q
8M-->2G
8M-->3B
8M-->4A
8N-->87
8N-->F8
8O-->Q
8O-->3B
8O-->G4
8O-->HH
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
8Q-->F8
8Q-->HH
8V-->94
8V-->G4
8X-->95
8X-->8Z
8X-->G4
8Z-->95
8Z-->G4
91-->95
91-->G4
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
9B-->G4
9C-->9B
9D-->9B
9E-->9C
9E-->9D
9G-->Q
9J-->AJ
9J-->56
9J-->G4
9L-->G4
9N-->9R
9N-->G4
9P-->9R
9P-->G4
9R-->G4
9T-->9G
9T-->9R
9T-->G4
9V-->AN
9V-->G4
9X-->9G
9X-->G4
9Z-->AI
9Z-->17
9Z-->2G
9Z-->G4
A1-->9G
A1-->AH
A1-->AN
A1-->AO
A1-->AP
A1-->9N
A1-->9P
A1-->9T
A1-->9V
A1-->9X
A1-->A3
A1-->A7
A1-->Q
A1-->17
A1-->G4
A3-->AH
A3-->17
A3-->G4
A3-->HH
A5-->AP
A5-->G4
A7-->AP
A7-->A5
A7-->G4
A9-->AJ
A9-->AO
A9-->9Z
A9-->AG
A9-->Q
A9-->17
A9-->G4
AB-->AI
AB-->Q
AB-->17
AB-->2G
AB-->G4
AD-->AK
AD-->9L
AD-->A1
AD-->A9
AD-->AB
AD-->2G
AD-->G4
AE-->A1
AE-->A3
AE-->A9
AE-->AB
AE-->AD
AG-->AJ
AG-->9J
AG-->Q
AG-->G4
AH-->17
AH-->G4
AI-->Q
AI-->17
AI-->HH
AJ-->Q
AK-->9G
AK-->AH
AK-->AJ
AK-->AO
AK-->Q
AK-->17
AK-->2G
AK-->56
AL-->AD
AM-->9G
AM-->AE
AM-->AJ
AM-->AL
AM-->AN
AM-->AO
AN-->9G
AO-->Q
AP-->Q
AP-->17
AP-->G4
AP-->HH
AR-->3B
AU-->AR
AU-->BV
AU-->G4
AU-->HH
AW-->BR
AW-->G4
AY-->G4
B0-->BS
B0-->BT
B0-->BV
B0-->2G
B0-->3B
B0-->G4
B2-->BV
B2-->41
B2-->F8
B2-->G4
B4-->BQ
B4-->BV
B4-->AY
B4-->2G
B4-->3B
B4-->F8
B4-->G4
B4-->HH
B6-->BT
B6-->BV
B6-->AU
B6-->B8
B6-->2G
B6-->3B
B6-->G4
B6-->HH
B8-->G4
BA-->BR
BA-->BV
BA-->AW
BC-->BR
BC-->BV
BC-->G4
BE-->BV
BE-->BY
BE-->B0
BE-->B4
BE-->B6
BE-->B8
BE-->BA
BE-->BC
BE-->BI
BE-->BP
BE-->2G
BE-->3B
BE-->F8
BE-->G4
BE-->HH
BG-->BR
BG-->BV
BG-->AU
BG-->AW
BG-->B2
BG-->BA
BG-->BC
BG-->G4
BI-->BV
BI-->2G
BI-->3B
BI-->4A
BI-->F8
BI-->G4
BI-->HH
BJ-->AU
BJ-->AW
BJ-->AY
BJ-->B0
BJ-->B4
BJ-->B6
BJ-->BC
BJ-->BE
BJ-->BG
BJ-->BI
BJ-->BL
BJ-->BN
BJ-->BP
BL-->BN
BL-->G4
BN-->BT
BN-->BV
BN-->BX
BN-->BY
BN-->G4
BN-->HH
BP-->BV
BP-->BX
BP-->BY
BP-->BN
BP-->Q
BP-->G4
BQ-->3B
BQ-->F8
BQ-->HH
BR-->Q
BS-->BT
BS-->Q
BS-->3B
BS-->G4
BS-->HH
BT-->HH
BU-->BE
BU-->BG
BU-->BL
BU-->F8
BV-->AR
BV-->BT
BV-->Q
BV-->2G
BV-->3B
BV-->41
BV-->4A
BW-->BJ
BW-->BR
BW-->BT
BW-->BU
BW-->BV
BW-->BX
BW-->BY
BX-->Q
BY-->Q
C1-->C3
C1-->C7
C1-->C9
C1-->CB
C3-->C5
C3-->C7
C3-->C9
C3-->CB
C3-->G4
C5-->CE
C5-->5U
C5-->G4
C7-->CE
C7-->1Q
C7-->2G
C7-->5U
C7-->G4
C9-->Q
C9-->1Q
C9-->2G
C9-->5U
C9-->G4
C9-->HH
CB-->Q
CB-->2G
CB-->5U
CB-->G4
CB-->HH
CC-->C1
CC-->CD
CD-->C3
CE-->5U
CE-->G4
CH-->CJ
CH-->CL
CH-->CN
CH-->CP
CH-->CR
CH-->CT
CH-->CV
CH-->CX
CH-->CZ
CJ-->CP
CJ-->Q
CJ-->1J
CJ-->G4
CJ-->HH
CL-->Q
CL-->1J
CL-->F8
CL-->G4
CN-->D1
CN-->G4
CP-->Q
CP-->1J
CP-->F8
CP-->G4
CP-->HH
CR-->D2
CR-->D6
CR-->CJ
CR-->CL
CR-->CT
CR-->CV
CR-->CX
CR-->1J
CR-->2G
CR-->G4
CT-->D3
CT-->Q
CT-->2G
CT-->G4
CT-->HZ
CV-->Q
CV-->2G
CV-->G4
CV-->HH
CX-->D4
CX-->Q
CX-->1J
CX-->2G
CX-->F8
CX-->G4
CZ-->D1
CZ-->D6
CZ-->CN
CZ-->CT
CZ-->Q
CZ-->G4
D0-->CH
D0-->D1
D0-->D2
D0-->D3
D0-->D4
D0-->D5
D0-->D6
D1-->D2
D1-->D3
D1-->Q
D1-->1J
D1-->G4
D1-->HH
D2-->1J
D2-->G4
D2-->HH
D3-->Q
D4-->1J
D4-->HH
D5-->CR
D5-->CZ
D5-->F8
D6-->Q
D6-->1J
D6-->2G
D6-->HH
D8-->G4
DB-->D8
DB-->DQ
DB-->DD
DB-->DF
DB-->2G
DB-->3B
DB-->G4
DB-->HH
DD-->D8
DD-->G4
DF-->D8
DF-->G4
DG-->DB
DG-->DD
DG-->DF
DG-->DK
DG-->DM
DI-->G4
DK-->DB
DK-->DM
DK-->2G
DK-->G4
DM-->DP
DM-->DQ
DM-->DI
DM-->2G
DM-->3B
DM-->F8
DM-->G4
DM-->HH
DN-->DG
DN-->DR
DO-->Q
DO-->3B
DP-->G4
DQ-->DO
DQ-->Q
DQ-->2G
DQ-->3B
DQ-->4A
DR-->DK
DU-->E2
DW-->1G
DW-->G4
DY-->2G
DY-->G4
DY-->HH
E0-->7O
E0-->G4
E2-->DW
E2-->DY
E2-->E0
E2-->E4
E2-->E6
E2-->E8
E2-->G4
E4-->2G
E4-->G4
E4-->HH
E6-->2G
E6-->G4
E6-->HH
E8-->2G
E8-->41
E8-->G4
E9-->DU
E9-->EA
EA-->E2
EC-->Q
EF-->Q
EF-->2G
EF-->46
EF-->G4
EF-->HH
EH-->EC
EI-->EK
EI-->EO
EI-->EQ
EI-->EU
EI-->EW
EK-->EC
EK-->B
EK-->2G
EK-->G4
EM-->EC
EM-->EZ
EM-->EH
EM-->G4
EM-->HH
EO-->EC
EO-->EF
EO-->B
EO-->Q
EO-->2G
EO-->46
EO-->5U
EO-->G4
EO-->HH
EQ-->EC
EQ-->EY
EQ-->B
EQ-->2G
EQ-->G4
EQ-->HH
ES-->EC
ES-->EZ
ES-->EH
ES-->G4
ES-->HH
EU-->EC
EU-->EY
EU-->EZ
EU-->F1
EU-->EK
EU-->EM
EU-->EO
EU-->EQ
EU-->ES
EU-->EW
EU-->B
EU-->Q
EU-->2G
EU-->4A
EU-->5U
EU-->G4
EU-->HH
EW-->2G
EW-->4A
EW-->G4
EW-->HH
EX-->F0
EY-->Q
EY-->4A
EZ-->Q
EZ-->HH
F0-->EU
F1-->Q
F1-->4A
F8-->F4
F8-->F5
F8-->F7
F8-->F9
F8-->FA
FA-->HH
FD-->FJ
FD-->FX
FD-->FZ
FD-->G6
FD-->GY
FD-->Q
FD-->HH
FF-->HH
FH-->HH
FJ-->HH
FL-->HH
FN-->FJ
FN-->G8
FN-->GC
FN-->GY
FP-->HH
FR-->FJ
FR-->FV
FR-->HH
FT-->HH
FV-->HH
FX-->G1
FX-->GY
FZ-->HH
G1-->HH
G4-->FD
G4-->FF
G4-->FH
G4-->FJ
G4-->FL
G4-->FN
G4-->FP
G4-->FR
G4-->FT
G4-->FV
G4-->FX
G4-->FZ
G4-->G1
G4-->G3
G4-->G6
G4-->G8
G4-->GA
G4-->GC
G4-->GE
G4-->GG
G4-->GI
G4-->GK
G4-->GM
G4-->GO
G4-->GQ
G4-->GS
G4-->GU
G4-->GW
G4-->GY
G6-->HH
G8-->HH
GA-->G1
GC-->HH
GE-->G1
GE-->GY
GG-->FJ
GG-->G1
GG-->GY
GG-->HH
GI-->HH
GK-->HH
GM-->FJ
GM-->2G
GO-->FD
GO-->FJ
GO-->G1
GO-->GI
GO-->GY
GO-->Q
GO-->HH
GQ-->HH
GS-->GK
GS-->GY
GS-->HH
GU-->HH
GW-->HH
GY-->HH
H0-->H9
H4-->HE
H7-->HE
H8-->H9
H9-->HE
HD-->HE
HH-->H0
HH-->H1
HH-->H2
HH-->H3
HH-->H4
HH-->H5
HH-->H6
HH-->H7
HH-->H9
HH-->H8
HH-->HA
HH-->HB
HH-->HC
HH-->HE
HH-->HF
HH-->HG
HH-->HI
HH-->HJ
HH-->HK
HH-->HL
HH-->HM
HH-->HN
HH-->HO
HH-->HP
HH-->HQ
HH-->HR
HH-->HS
HH-->HT
HH-->HU
HH-->HV
HH-->I0
HH-->I1
HL-->HE
HO-->H7
HO-->HP
HP-->H7
HS-->H4
```
