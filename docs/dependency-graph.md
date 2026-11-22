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
- 451 leaf nodes, 1416 edges.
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
2H["loans.store.ts"]
2I["page-range-control.ts"]
2J["range-state.store.ts"]
2K["transactions.store.ts"]
2L["transfer-settings.store.ts"]
2M["transfers.store.ts"]
end
subgraph 2N["stats"]
2O["account-balance-history.ts"]
2P["account-balance-trend.ts"]
2Q["annual-lump-sum-smoothing.ts"]
2R["category-breakdown.ts"]
2S["category-composition-trend.ts"]
2T["category-cycle-heatmap.ts"]
2U["category-expense-transactions.ts"]
2V["category-kind-contribution.ts"]
2W["category-period-comparison.ts"]
2X["chart-zoom-window.ts"]
2Y["classify-for-stats.ts"]
2Z["classify-joint-leg.ts"]
30["day-transactions.ts"]
31["embedded-bonus-smoothing.ts"]
32["full-history-range.ts"]
33["goal-affordability.ts"]
34["granularity-for-span.ts"]
35["gross-net-growth.ts"]
36["gross-net-ratio.ts"]
37["income-category-series.ts"]
38["income-events.ts"]
39["income-gap-detection.ts"]
3A["income-growth.ts"]
3B["income-step-change-detection.ts"]
3C["index.ts"]
3D["joint-account-stake.ts"]
3E["joint-contributor-breakdown.ts"]
3F["money-flow-graph.ts"]
3G["multi-year-income-comparison.ts"]
3H["net-margin.ts"]
3I["net-worth-projection.ts"]
3J["period-stats.ts"]
3K["period-window.ts"]
3L["periodized-rate.ts"]
3M["recurring-payments.ts"]
3N["recurring-projection.ts"]
3O["required-saving-rate.ts"]
3P["saving-velocity.ts"]
3Q["spending-mosaic.ts"]
3R["top-transactions.ts"]
3S["transfer-flows.ts"]
3T["wage-change-detection.ts"]
3U["weekday-weekend-split.ts"]
3V["year-over-year.ts"]
3W["year-wrapped.ts"]
3X["yearly-income-summary.ts"]
end
subgraph 3Y["storage"]
3Z["index.ts"]
40["storage-status.service.ts"]
end
subgraph 41["theme"]
42["accent-colors.ts"]
43["index.ts"]
44["theme-styles.ts"]
45["theme.service.ts"]
end
subgraph 46["transactions"]
47["attribution-override.ts"]
48["index.ts"]
49["nullify-transaction.ts"]
4A["transaction-deletion.service.ts"]
end
subgraph 4B["transfers"]
4C["index.ts"]
4D["transfer-cleanup.service.ts"]
4E["transfer-counterpart.ts"]
4F["transfer-linking.service.ts"]
4G["transfer-matching.service.ts"]
4H["transfer-matching.ts"]
end
end
subgraph 4I["feature-accounts"]
4J["account-card-vm.ts"]
4K["account-icons.ts"]
4L["account-list-order.ts"]
4M["account-types.ts"]
4N["accounts.routes.ts"]
4O["balance-day-tooltip.ts"]
4P["balance-trend-signals.ts"]
subgraph 4Q["components"]
subgraph 4R["account-balance-block"]
4S["account-balance-block.component.ts"]
end
subgraph 4T["account-balance-chart"]
4U["account-balance-chart.component.ts"]
end
subgraph 4V["account-balance-history-chart"]
4W["account-balance-history-chart.component.ts"]
end
subgraph 4X["account-card"]
4Y["account-card.component.ts"]
end
subgraph 4Z["account-form"]
50["account-form.component.ts"]
end
subgraph 51["account-insights"]
52["account-insights.component.ts"]
end
subgraph 53["accounts-detail"]
54["accounts-detail.component.ts"]
end
subgraph 55["accounts-overview"]
56["accounts-overview.component.ts"]
end
57["index.ts"]
end
58["index.ts"]
59["last-import-status.ts"]
end
subgraph 5A["feature-categories"]
5B["categories.routes.ts"]
5C["category-icons.ts"]
5D["category-model.service.ts"]
5E["category-model.store.ts"]
5F["category-row-vm.ts"]
subgraph 5G["components"]
subgraph 5H["categories-overview"]
5I["categories-overview.component.ts"]
end
subgraph 5J["category-form"]
5K["category-form.component.ts"]
end
5L["index.ts"]
subgraph 5M["rule-condition-row"]
5N["rule-condition-row.component.ts"]
end
subgraph 5O["rule-filters"]
5P["rule-filters.component.ts"]
end
subgraph 5Q["rule-form"]
5R["rule-form.component.ts"]
end
subgraph 5S["rule-share-bar"]
5T["rule-share-bar.component.ts"]
end
subgraph 5U["rules-overview"]
5V["rules-overview.component.ts"]
end
end
5W["index.ts"]
5X["rule-condition-editor.ts"]
5Y["rule-filters.ts"]
5Z["rule-labels.ts"]
60["rule-share.ts"]
61["rule-summary.ts"]
62["rules.store.ts"]
end
subgraph 63["feature-changelog"]
64["changelog.routes.ts"]
subgraph 65["components"]
subgraph 66["changelog-entry-row"]
67["changelog-entry-row.component.ts"]
end
subgraph 68["changelog-page"]
69["changelog-page.component.ts"]
end
6A["index.ts"]
end
subgraph 6B["data"]
6C["changelog-entries.ts"]
6D["roadmap-entries.ts"]
end
6E["group-changelog-entries.ts"]
6F["group-roadmap-entries.ts"]
6G["index.ts"]
end
subgraph 6H["feature-dashboard"]
6I["category-comparison-settings.store.ts"]
6J["category-comparison-vm.ts"]
subgraph 6K["components"]
subgraph 6L["account-balance-strip"]
6M["account-balance-strip.component.ts"]
end
subgraph 6N["action-queue-panel"]
6O["action-queue-panel.component.ts"]
end
subgraph 6P["category-breakdown-panel"]
6Q["category-breakdown-panel.component.ts"]
end
subgraph 6R["category-comparison-panel"]
6S["category-comparison-panel.component.ts"]
end
subgraph 6T["category-exclusion-dropdown"]
6U["category-exclusion-dropdown.component.ts"]
end
subgraph 6V["comparison-category-card"]
6W["comparison-category-card.component.ts"]
end
subgraph 6X["dashboard-customize-panel"]
6Y["dashboard-customize-panel.component.ts"]
end
subgraph 6Z["dashboard-overview"]
70["dashboard-overview.component.ts"]
end
71["index.ts"]
subgraph 72["spending-heatmap-panel"]
73["spending-heatmap-panel.component.ts"]
end
subgraph 74["top-transactions-panel"]
75["top-transactions-panel.component.ts"]
end
subgraph 76["trend-chart-panel"]
77["trend-chart-panel.component.ts"]
end
subgraph 78["weekday-weekend-split-panel"]
79["weekday-weekend-split-panel.component.ts"]
end
end
7A["dashboard-layout-settings.store.ts"]
7B["dashboard-row-order.ts"]
7C["dashboard.routes.ts"]
7D["index.ts"]
7E["stats-scope.ts"]
7F["stats.store.ts"]
7G["transfer-categories.ts"]
end
subgraph 7H["feature-data-management"]
subgraph 7I["components"]
subgraph 7J["data-management-overview"]
7K["data-management-overview.component.ts"]
end
7L["index.ts"]
subgraph 7M["qr-receive-dialog"]
7N["qr-receive-dialog.component.ts"]
end
subgraph 7O["qr-send-dialog"]
7P["qr-send-dialog.component.ts"]
end
end
7Q["index.ts"]
end
subgraph 7R["feature-explore"]
subgraph 7S["components"]
subgraph 7T["explore-overview"]
7U["explore-overview.component.ts"]
end
7V["index.ts"]
subgraph 7W["money-flow-panel"]
7X["money-flow-panel.component.ts"]
end
subgraph 7Y["spending-mosaic-panel"]
7Z["spending-mosaic-panel.component.ts"]
end
end
80["explore.routes.ts"]
81["index.ts"]
end
subgraph 82["feature-future"]
subgraph 83["components"]
subgraph 84["forecast-controls"]
85["forecast-controls.component.ts"]
end
subgraph 86["forecast-notice"]
87["forecast-notice.component.ts"]
end
subgraph 88["future-overview"]
89["future-overview.component.ts"]
end
subgraph 8A["goal-form"]
8B["goal-form.component.ts"]
end
subgraph 8C["goal-row"]
8D["goal-row.component.ts"]
end
subgraph 8E["goals-panel"]
8F["goals-panel.component.ts"]
end
8G["index.ts"]
subgraph 8H["net-worth-projection-chart"]
8I["net-worth-projection-chart.component.ts"]
end
subgraph 8J["projection-figure-table"]
8K["projection-figure-table.component.ts"]
end
end
8L["forecast-chart-copy.ts"]
8M["forecast-controls-vm.ts"]
8N["forecast-notices.ts"]
8O["forecast.store.ts"]
8P["future.routes.ts"]
8Q["goal-row-vm.ts"]
8R["index.ts"]
8S["net-worth-projection-chart-option.ts"]
8T["projection-accessible-row.ts"]
end
subgraph 8U["feature-help"]
subgraph 8V["components"]
subgraph 8W["faq-page"]
8X["faq-page.component.ts"]
end
subgraph 8Y["guide-detail"]
8Z["guide-detail.component.ts"]
end
subgraph 90["guide-steps"]
91["guide-steps.component.ts"]
end
subgraph 92["guides-index"]
93["guides-index.component.ts"]
end
94["index.ts"]
end
subgraph 95["data"]
96["faq.ts"]
97["guides.ts"]
end
98["help.routes.ts"]
99["index.ts"]
end
subgraph 9A["feature-home"]
subgraph 9B["components"]
subgraph 9C["home-landing"]
9D["home-landing.component.ts"]
end
9E["index.ts"]
end
9F["home.routes.ts"]
9G["index.ts"]
end
subgraph 9H["feature-import"]
9I["column-mapping.ts"]
subgraph 9J["components"]
subgraph 9K["account-draft-editor"]
9L["account-draft-editor.component.ts"]
end
subgraph 9M["batch-wait-card"]
9N["batch-wait-card.component.ts"]
end
subgraph 9O["column-map-amount-field"]
9P["column-map-amount-field.component.ts"]
end
subgraph 9Q["column-map-counterparty-field"]
9R["column-map-counterparty-field.component.ts"]
end
subgraph 9S["column-map-sample-caption"]
9T["column-map-sample-caption.component.ts"]
end
subgraph 9U["column-map-simple-field"]
9V["column-map-simple-field.component.ts"]
end
subgraph 9W["column-map-stepper"]
9X["column-map-stepper.component.ts"]
end
subgraph 9Y["column-map-summary-step"]
9Z["column-map-summary-step.component.ts"]
end
subgraph A0["import-history"]
A1["import-history.component.ts"]
end
subgraph A2["import-map-step"]
A3["import-map-step.component.ts"]
end
subgraph A4["import-preview-step"]
A5["import-preview-step.component.ts"]
end
subgraph A6["import-reading-lines"]
A7["import-reading-lines.component.ts"]
end
subgraph A8["import-reading-section"]
A9["import-reading-section.component.ts"]
end
subgraph AA["import-select-step"]
AB["import-select-step.component.ts"]
end
subgraph AC["import-summary-step"]
AD["import-summary-step.component.ts"]
end
subgraph AE["import-wizard"]
AF["import-wizard.component.ts"]
end
AG["index.ts"]
subgraph AH["queued-file-row"]
AI["queued-file-row.component.ts"]
end
end
AJ["duplicate-scan.ts"]
AK["import-history-rows.ts"]
AL["import-queue.ts"]
AM["import-wizard-session.ts"]
AN["import.routes.ts"]
AO["index.ts"]
AP["mapper-steps.ts"]
AQ["mapping-profiles.store.ts"]
AR["reading-statements.ts"]
end
subgraph AS["feature-income"]
AT["career-start-date.ts"]
subgraph AU["components"]
subgraph AV["income-career-start"]
AW["income-career-start.component.ts"]
end
subgraph AX["income-category-checklist"]
AY["income-category-checklist.component.ts"]
end
subgraph AZ["income-chart-cell"]
B0["income-chart-cell.component.ts"]
end
subgraph B1["income-events-sidebar"]
B2["income-events-sidebar.component.ts"]
end
subgraph B3["income-gross-color"]
B4["income-gross-color.component.ts"]
end
subgraph B5["income-gross-net-section"]
B6["income-gross-net-section.component.ts"]
end
subgraph B7["income-growth-panel"]
B8["income-growth-panel.component.ts"]
end
subgraph B9["income-inference-note"]
BA["income-inference-note.component.ts"]
end
subgraph BB["income-lump-sum-checklist"]
BC["income-lump-sum-checklist.component.ts"]
end
subgraph BD["income-main-category"]
BE["income-main-category.component.ts"]
end
subgraph BF["income-overview"]
BG["income-overview.component.ts"]
end
subgraph BH["income-settings-page"]
BI["income-settings-page.component.ts"]
end
subgraph BJ["income-yearly-panel"]
BK["income-yearly-panel.component.ts"]
end
BL["index.ts"]
subgraph BM["salary-details-page"]
BN["salary-details-page.component.ts"]
end
subgraph BO["salary-metadata-table"]
BP["salary-metadata-table.component.ts"]
end
subgraph BQ["salary-month-modal"]
BR["salary-month-modal.component.ts"]
end
end
BS["gross-net-chart-options.ts"]
BT["income-category-vm.ts"]
BU["income-event-vm.ts"]
BV["income-granularity.ts"]
BW["income.routes.ts"]
BX["income.store.ts"]
BY["index.ts"]
BZ["salary-metadata-edit.ts"]
C0["salary-metadata-rows.ts"]
end
subgraph C1["feature-learning"]
subgraph C2["components"]
C3["index.ts"]
subgraph C4["learning-overview"]
C5["learning-overview.component.ts"]
end
subgraph C6["model-status-badge"]
C7["model-status-badge.component.ts"]
end
subgraph C8["model-status"]
C9["model-status.component.ts"]
end
subgraph CA["rule-proposals"]
CB["rule-proposals.component.ts"]
end
subgraph CC["suggestions-table"]
CD["suggestions-table.component.ts"]
end
end
CE["index.ts"]
CF["learning.routes.ts"]
CG["model-status-display.ts"]
end
subgraph CH["feature-loans"]
subgraph CI["components"]
CJ["index.ts"]
subgraph CK["loan-amortization-table"]
CL["loan-amortization-table.component.ts"]
end
subgraph CM["loan-balance-chart"]
CN["loan-balance-chart.component.ts"]
end
subgraph CO["loan-card"]
CP["loan-card.component.ts"]
end
subgraph CQ["loan-composition-chart"]
CR["loan-composition-chart.component.ts"]
end
subgraph CS["loan-detail"]
CT["loan-detail.component.ts"]
end
subgraph CU["loan-form"]
CV["loan-form.component.ts"]
end
subgraph CW["loan-payments-list"]
CX["loan-payments-list.component.ts"]
end
subgraph CY["loan-what-if"]
CZ["loan-what-if.component.ts"]
end
subgraph D0["loans-overview"]
D1["loans-overview.component.ts"]
end
end
D2["index.ts"]
D3["loan-card-vm.ts"]
D4["loan-schedule-status.ts"]
D5["loan-types.ts"]
D6["loan-what-if-vm.ts"]
D7["loans.routes.ts"]
end
subgraph D8["feature-recurring"]
D9["bills-calendar-vm.ts"]
subgraph DA["components"]
subgraph DB["bills-calendar"]
DC["bills-calendar.component.ts"]
end
subgraph DD["bills-day-list"]
DE["bills-day-list.component.ts"]
end
subgraph DF["bills-month-grid"]
DG["bills-month-grid.component.ts"]
end
DH["index.ts"]
subgraph DI["recurring-dismissed-list"]
DJ["recurring-dismissed-list.component.ts"]
end
subgraph DK["recurring-overview"]
DL["recurring-overview.component.ts"]
end
subgraph DM["recurring-payments-panel"]
DN["recurring-payments-panel.component.ts"]
end
end
DO["index.ts"]
DP["recurring-overrides.ts"]
DQ["recurring-payments-row-vm.ts"]
DR["recurring-series.store.ts"]
DS["recurring.routes.ts"]
end
subgraph DT["feature-settings"]
subgraph DU["components"]
DV["index.ts"]
subgraph DW["settings-about-section"]
DX["settings-about-section.component.ts"]
end
subgraph DY["settings-currency-locale-section"]
DZ["settings-currency-locale-section.component.ts"]
end
subgraph E0["settings-data-section"]
E1["settings-data-section.component.ts"]
end
subgraph E2["settings-overview"]
E3["settings-overview.component.ts"]
end
subgraph E4["settings-privacy-section"]
E5["settings-privacy-section.component.ts"]
end
subgraph E6["settings-reporting-section"]
E7["settings-reporting-section.component.ts"]
end
subgraph E8["settings-theme-section"]
E9["settings-theme-section.component.ts"]
end
end
EA["index.ts"]
EB["settings.routes.ts"]
end
subgraph EC["feature-transactions"]
ED["category-picker.ts"]
subgraph EE["components"]
subgraph EF["attribution-override-fieldset"]
EG["attribution-override-fieldset.component.ts"]
end
subgraph EH["category-select-cell"]
EI["category-select-cell.component.ts"]
end
EJ["index.ts"]
subgraph EK["transaction-bulk-bar"]
EL["transaction-bulk-bar.component.ts"]
end
subgraph EM["transaction-card"]
EN["transaction-card.component.ts"]
end
subgraph EO["transaction-edit-form"]
EP["transaction-edit-form.component.ts"]
end
subgraph EQ["transaction-filters"]
ER["transaction-filters.component.ts"]
end
subgraph ES["transaction-row"]
ET["transaction-row.component.ts"]
end
subgraph EU["transactions-overview"]
EV["transactions-overview.component.ts"]
end
subgraph EW["transfer-review"]
EX["transfer-review.component.ts"]
end
end
EY["index.ts"]
EZ["transaction-filters.ts"]
F0["transaction-row-vm.ts"]
F1["transactions.routes.ts"]
F2["transfer-label.ts"]
end
subgraph F3["feature-wrapped"]
subgraph F4["components"]
subgraph F5["wrapped-banner"]
F6["wrapped-banner.component.ts"]
end
subgraph F7["wrapped-page"]
F8["wrapped-page.component.ts"]
end
end
F9["index.ts"]
FA["wrapped-card-vm.ts"]
FB["wrapped.routes.ts"]
end
subgraph FC["shared"]
subgraph FD["echarts"]
FE["bucketed-axis-option.ts"]
FF["chart-theme.ts"]
FG["echarts-jsdom.testing.ts"]
FH["echarts-setup.ts"]
FI["index.ts"]
FJ["legend-option.ts"]
FK["tooltip-formatter.ts"]
end
subgraph FL["ui"]
subgraph FM["absolute-range-panel"]
FN["absolute-range-panel.component.ts"]
end
subgraph FO["alert"]
FP["alert.component.ts"]
end
subgraph FQ["badge"]
FR["badge.component.ts"]
end
subgraph FS["button"]
FT["button.component.ts"]
end
subgraph FU["collapse"]
FV["collapse.component.ts"]
end
subgraph FW["confirm-dialog"]
FX["confirm-dialog.component.ts"]
end
subgraph FY["cycle-picker"]
FZ["cycle-picker.component.ts"]
end
subgraph G0["date-range-input"]
G1["date-range-input.component.ts"]
end
subgraph G2["divider"]
G3["divider.component.ts"]
end
subgraph G4["dropdown"]
G5["dropdown.component.ts"]
end
subgraph G6["empty-state"]
G7["empty-state.component.ts"]
end
subgraph G8["fieldset"]
G9["fieldset.component.ts"]
end
subgraph GA["flex"]
GB["flex.component.ts"]
end
subgraph GC["granularity-picker"]
GD["granularity-picker.component.ts"]
end
GE["index.ts"]
subgraph GF["input"]
GG["input.component.ts"]
end
subgraph GH["label"]
GI["label.component.ts"]
end
subgraph GJ["loading-skeleton"]
GK["loading-skeleton.component.ts"]
end
subgraph GL["modal"]
GM["mm-modal.component.ts"]
end
subgraph GN["page-header"]
GO["page-header.component.ts"]
end
subgraph GP["paginator"]
GQ["paginator.component.ts"]
end
subgraph GR["paper"]
GS["paper.component.ts"]
end
subgraph GT["privacy-blur"]
GU["privacy-blur.component.ts"]
end
subgraph GV["privacy-toggle"]
GW["privacy-toggle.component.ts"]
end
subgraph GX["range-picker"]
GY["range-picker.component.ts"]
end
subgraph GZ["select"]
H0["select.component.ts"]
end
subgraph H1["stat-card"]
H2["stat-card.component.ts"]
end
subgraph H3["table"]
H4["table.component.ts"]
end
subgraph H5["tabs"]
H6["tabs.component.ts"]
end
subgraph H7["typography"]
H8["typography.component.ts"]
end
end
subgraph H9["utils"]
HA["calendar-cycles.ts"]
HB["compact-viewport.ts"]
HC["confidence-color.ts"]
HD["confirm-state.ts"]
HE["currency-format.ts"]
HF["currency-symbol-presets.ts"]
HG["daisy-classes.ts"]
HH["date-buckets.ts"]
HI["date-format.pipe.ts"]
HJ["date-format.ts"]
HK["debounced-text.ts"]
HL["download-json.ts"]
HM["fingerprint.ts"]
HN["format-settings.testing.ts"]
HO["format-settings.ts"]
HP["hidden-amount.ts"]
HQ["iban.ts"]
HR["index.ts"]
HS["link-control-to-setting.ts"]
HT["locale-presets.ts"]
HU["money-color.ts"]
HV["number-format.ts"]
HW["pagination.ts"]
HX["percentage.ts"]
HY["quick-ranges.ts"]
HZ["range-expression.ts"]
I0["search-params.ts"]
I1["selection-model.ts"]
I2["signed-amount.pipe.ts"]
I3["sortable.ts"]
I4["structural-filters.ts"]
I5["theme-hooks.ts"]
I6["unrendered-markup.testing.ts"]
subgraph I7["validators"]
I8["iban.validator.ts"]
I9["percentage.validator.ts"]
end
IA["with-archivable.ts"]
IB["with-persisted-crud.ts"]
end
end
end
end
4-->Q
4-->4C
5-->4
5-->6
6-->Q
6-->HR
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
G-->3P
G-->42
G-->HM
G-->HO
H-->G
H-->43
H-->HR
I-->G
J-->G
K-->G
L-->G
M-->G
N-->G
N-->3C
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
10-->HR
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
16-->4C
16-->HR
17-->10
17-->11
17-->12
17-->14
17-->15
17-->16
17-->18
18-->Q
1B-->2G
1B-->FT
1B-->H8
1D-->1B
1G-->1F
1I-->HR
1J-->1I
1J-->1K
1J-->1L
1K-->1I
1K-->Q
1K-->HR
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
28-->2K
28-->2M
28-->5
28-->Q
28-->3C
28-->4C
28-->HR
29-->Q
29-->43
29-->HR
2A-->2K
2A-->Q
2A-->HR
2B-->2C
2B-->3C
2B-->FI
2B-->HR
2C-->3C
2C-->FI
2C-->HR
2D-->Q
2D-->3C
2E-->Q
2E-->HR
2F-->2K
2F-->2M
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
2G-->2M
2H-->2K
2H-->Q
2H-->1J
2H-->HR
2I-->28
2I-->29
2I-->2J
2I-->2K
2I-->Q
2I-->3C
2I-->HR
2J-->29
2J-->HR
2K-->Q
2K-->48
2K-->4C
2L-->Q
2M-->2K
2M-->2L
2M-->Q
2M-->4C
2O-->Q
2O-->HR
2P-->2O
2P-->Q
2P-->HR
2Q-->2S
2Q-->37
2Q-->HR
2R-->2Y
2R-->Q
2S-->2R
2S-->2Y
2S-->Q
2S-->HR
2T-->2R
2T-->2Y
2T-->Q
2T-->HR
2U-->2Y
2U-->Q
2V-->Q
2W-->2R
2W-->2Y
2W-->3K
2W-->Q
2X-->HR
2Y-->2V
2Y-->2Z
2Y-->Q
2Y-->4C
2Z-->5
2Z-->Q
30-->Q
31-->2S
31-->37
31-->Q
31-->HR
32-->Q
33-->Q
33-->HR
34-->HR
35-->36
36-->37
36-->Q
37-->2S
37-->Q
37-->HR
38-->39
38-->3B
38-->3T
38-->Q
39-->2S
39-->37
39-->HR
3A-->37
3A-->3V
3A-->HR
3B-->2S
3B-->31
3B-->37
3B-->HR
3C-->2O
3C-->2P
3C-->2Q
3C-->2R
3C-->2S
3C-->2T
3C-->2U
3C-->2V
3C-->2W
3C-->2X
3C-->2Y
3C-->2Z
3C-->30
3C-->31
3C-->32
3C-->33
3C-->34
3C-->35
3C-->36
3C-->37
3C-->38
3C-->39
3C-->3A
3C-->3B
3C-->3D
3C-->3E
3C-->3F
3C-->3G
3C-->3H
3C-->3I
3C-->3J
3C-->3K
3C-->3L
3C-->3M
3C-->3N
3C-->3O
3C-->3P
3C-->3Q
3C-->3R
3C-->3S
3C-->3T
3C-->3U
3C-->3V
3C-->3W
3C-->3X
3D-->2Z
3D-->Q
3E-->2Z
3E-->5
3E-->Q
3F-->Q
3F-->HR
3G-->3X
3I-->HR
3J-->2Y
3J-->Q
3K-->HR
3L-->HR
3M-->2Y
3M-->B
3M-->Q
3M-->HR
3N-->3M
3N-->HR
3O-->Q
3O-->HR
3P-->3J
3P-->Q
3P-->HR
3Q-->2R
3Q-->2U
3Q-->Q
3R-->2Y
3R-->Q
3R-->4C
3S-->Q
3S-->4C
3T-->36
3U-->2Y
3U-->Q
3U-->HR
3V-->2Y
3V-->3J
3V-->Q
3W-->2R
3W-->2Y
3W-->2Z
3W-->3J
3W-->3M
3W-->3V
3W-->Q
3W-->1J
3X-->2S
3X-->Q
3X-->HR
3Z-->40
42-->44
43-->42
43-->44
43-->45
45-->44
47-->Q
48-->47
48-->49
48-->4A
49-->Q
4A-->Q
4A-->4C
4C-->4D
4C-->4E
4C-->4F
4C-->4H
4C-->4G
4D-->Q
4E-->4H
4E-->Q
4E-->HR
4F-->4H
4F-->Q
4G-->4F
4G-->4H
4G-->Q
4H-->6
4H-->Q
4H-->HR
4J-->59
4J-->Q
4K-->Q
4L-->Q
4M-->Q
4N-->54
4N-->56
4N-->FI
4O-->3C
4O-->HR
4P-->Q
4P-->2G
4P-->3C
4P-->HR
4S-->GE
4S-->HR
4U-->4O
4U-->4P
4U-->Q
4U-->3C
4U-->FI
4U-->GE
4U-->HR
4W-->4O
4W-->4P
4W-->Q
4W-->2G
4W-->3C
4W-->FI
4W-->GE
4Y-->4J
4Y-->4K
4Y-->4S
4Y-->GE
50-->4K
50-->4M
50-->Q
50-->GE
50-->HR
50-->I8
50-->I9
52-->4U
52-->Q
52-->2G
52-->7D
52-->GE
52-->HR
54-->59
54-->4S
54-->50
54-->52
54-->2G
54-->7D
54-->GE
54-->HR
56-->4J
56-->4K
56-->4L
56-->59
56-->4W
56-->4Y
56-->50
56-->Q
56-->2G
56-->GE
56-->HR
57-->4S
57-->4U
57-->4W
57-->4Y
57-->50
57-->54
57-->56
58-->4K
58-->4M
58-->4N
58-->57
59-->HR
5B-->5I
5B-->5V
5D-->1Q
5E-->5D
5E-->62
5E-->Q
5E-->1Q
5E-->2G
5F-->Q
5F-->GE
5I-->5C
5I-->5F
5I-->5K
5I-->B
5I-->Q
5I-->2G
5I-->GE
5I-->HR
5K-->5C
5K-->Q
5K-->GE
5L-->5I
5L-->5K
5L-->5P
5L-->5R
5L-->5T
5L-->5V
5N-->5X
5N-->5Z
5N-->B
5N-->Q
5N-->2G
5N-->GE
5P-->5Y
5P-->2G
5P-->GE
5P-->HR
5R-->5X
5R-->5N
5R-->B
5R-->Q
5R-->2G
5R-->GE
5T-->60
5T-->62
5T-->GE
5T-->HR
5V-->5Y
5V-->61
5V-->62
5V-->5P
5V-->5R
5V-->5T
5V-->Q
5V-->2G
5V-->GE
5V-->HR
5W-->5B
5W-->5C
5W-->5D
5W-->5E
5W-->5L
5W-->5Y
5W-->61
5W-->62
5X-->5Z
5X-->Q
5Y-->61
5Y-->Q
5Z-->Q
60-->Q
61-->5Z
61-->Q
62-->60
62-->B
62-->Q
62-->2G
62-->HR
64-->69
67-->GE
69-->6C
69-->6D
69-->6E
69-->6F
69-->67
69-->GE
6A-->69
6E-->6C
6F-->6D
6G-->64
6G-->6A
6I-->Q
6M-->2G
6M-->GE
6M-->HR
6O-->2G
6O-->4C
6O-->GE
6O-->HR
6Q-->7F
6Q-->7G
6Q-->2G
6Q-->3C
6Q-->FI
6Q-->GE
6Q-->HR
6S-->6I
6S-->6J
6S-->7F
6S-->7G
6S-->6U
6S-->6W
6S-->2G
6S-->GE
6S-->HR
6U-->2G
6U-->GE
6W-->6J
6W-->GE
6Y-->7A
6Y-->7B
6Y-->Q
6Y-->GE
70-->7A
70-->7B
70-->7F
70-->6M
70-->6O
70-->6Q
70-->6S
70-->6Y
70-->73
70-->75
70-->77
70-->79
70-->2G
70-->3C
70-->F9
70-->GE
70-->HR
71-->6M
71-->6O
71-->6Q
71-->6S
71-->6U
71-->6Y
71-->70
71-->73
71-->75
71-->77
71-->79
73-->6U
73-->2G
73-->3C
73-->4C
73-->FI
73-->GE
73-->HR
75-->7F
75-->7G
75-->2G
75-->GE
75-->HR
77-->7E
77-->7F
77-->7G
77-->2G
77-->3C
77-->4C
77-->FI
77-->GE
77-->HR
79-->7F
79-->2G
79-->GE
79-->HR
7A-->7B
7A-->Q
7B-->Q
7C-->70
7C-->FI
7D-->71
7D-->7C
7D-->7F
7E-->2G
7E-->3C
7F-->6I
7F-->7E
7F-->7G
7F-->2G
7F-->3C
7F-->4C
7F-->HR
7G-->Q
7G-->4C
7G-->HR
7K-->7N
7K-->7P
7K-->Q
7K-->20
7K-->3Z
7K-->GE
7K-->HR
7L-->7K
7N-->20
7N-->GE
7P-->Q
7P-->20
7P-->GE
7Q-->7L
7U-->7X
7U-->7Z
7U-->2G
7U-->GE
7V-->7U
7V-->7X
7V-->7Z
7X-->2G
7X-->3C
7X-->FI
7X-->GE
7X-->HR
7Z-->Q
7Z-->2G
7Z-->3C
7Z-->4C
7Z-->FI
7Z-->GE
7Z-->HR
80-->7U
80-->FI
81-->7V
81-->80
85-->8M
85-->8O
85-->Q
85-->2G
85-->3C
85-->GE
85-->HR
87-->8N
87-->GE
89-->85
89-->8F
89-->8I
89-->GE
8B-->Q
8B-->GE
8D-->8Q
8D-->GE
8F-->8N
8F-->8O
8F-->8Q
8F-->87
8F-->8B
8F-->8D
8F-->Q
8F-->2G
8F-->GE
8F-->HR
8G-->85
8G-->87
8G-->89
8G-->8B
8G-->8D
8G-->8F
8G-->8I
8G-->8K
8I-->8L
8I-->8O
8I-->8S
8I-->8T
8I-->8K
8I-->2G
8I-->GE
8I-->HR
8K-->8T
8L-->Q
8M-->Q
8M-->3C
8M-->GE
8M-->HR
8N-->8L
8N-->Q
8N-->3C
8N-->GE
8N-->HR
8O-->Q
8O-->2G
8O-->3C
8O-->4C
8P-->89
8P-->FI
8Q-->Q
8Q-->3C
8Q-->GE
8Q-->HR
8R-->8G
8R-->8L
8R-->8M
8R-->8N
8R-->8O
8R-->8P
8R-->8Q
8R-->8S
8R-->8T
8S-->3C
8S-->FI
8S-->HR
8X-->96
8X-->GE
8Z-->97
8Z-->91
8Z-->GE
91-->97
91-->GE
93-->97
93-->GE
94-->8X
94-->8Z
94-->91
94-->93
98-->8X
98-->8Z
98-->93
98-->97
99-->94
99-->97
99-->98
9D-->1G
9D-->GE
9E-->9D
9F-->9D
9G-->9E
9G-->9F
9I-->Q
9L-->AL
9L-->58
9L-->GE
9N-->GE
9P-->9T
9P-->GE
9R-->9T
9R-->GE
9T-->GE
9V-->9I
9V-->9T
9V-->GE
9X-->AP
9X-->GE
9Z-->9I
9Z-->GE
A1-->AK
A1-->17
A1-->2G
A1-->GE
A3-->9I
A3-->AJ
A3-->AP
A3-->AQ
A3-->AR
A3-->9P
A3-->9R
A3-->9V
A3-->9X
A3-->9Z
A3-->A5
A3-->A9
A3-->Q
A3-->17
A3-->GE
A5-->AJ
A5-->17
A5-->GE
A5-->HR
A7-->AR
A7-->GE
A9-->AR
A9-->A7
A9-->GE
AB-->AL
AB-->AQ
AB-->A1
AB-->AI
AB-->Q
AB-->17
AB-->GE
AD-->AK
AD-->Q
AD-->17
AD-->2G
AD-->GE
AF-->AM
AF-->9N
AF-->A3
AF-->AB
AF-->AD
AF-->2G
AF-->GE
AG-->A3
AG-->A5
AG-->AB
AG-->AD
AG-->AF
AI-->AL
AI-->9L
AI-->Q
AI-->GE
AJ-->17
AJ-->GE
AK-->Q
AK-->17
AK-->HR
AL-->Q
AM-->9I
AM-->AJ
AM-->AL
AM-->AQ
AM-->Q
AM-->17
AM-->2G
AM-->58
AN-->AF
AO-->9I
AO-->AG
AO-->AL
AO-->AN
AO-->AP
AO-->AQ
AP-->9I
AQ-->Q
AR-->Q
AR-->17
AR-->GE
AR-->HR
AT-->3C
AW-->AT
AW-->BX
AW-->GE
AW-->HR
AY-->BT
AY-->GE
B0-->GE
B2-->BU
B2-->BV
B2-->BX
B2-->2G
B2-->3C
B2-->GE
B4-->BX
B4-->43
B4-->FI
B4-->GE
B6-->BS
B6-->BX
B6-->B0
B6-->2G
B6-->3C
B6-->FI
B6-->GE
B6-->HR
B8-->BV
B8-->BX
B8-->AW
B8-->BA
B8-->2G
B8-->3C
B8-->GE
B8-->HR
BA-->GE
BC-->BT
BC-->BX
BC-->AY
BE-->BT
BE-->BX
BE-->GE
BG-->BX
BG-->C0
BG-->B2
BG-->B6
BG-->B8
BG-->BA
BG-->BC
BG-->BE
BG-->BK
BG-->BR
BG-->2G
BG-->3C
BG-->FI
BG-->GE
BG-->HR
BI-->BT
BI-->BX
BI-->AW
BI-->AY
BI-->B4
BI-->BC
BI-->BE
BI-->GE
BK-->BX
BK-->2G
BK-->3C
BK-->4C
BK-->FI
BK-->GE
BK-->HR
BL-->AW
BL-->AY
BL-->B0
BL-->B2
BL-->B6
BL-->B8
BL-->BE
BL-->BG
BL-->BI
BL-->BK
BL-->BN
BL-->BP
BL-->BR
BN-->BP
BN-->GE
BP-->BV
BP-->BX
BP-->BZ
BP-->C0
BP-->GE
BP-->HR
BR-->BX
BR-->BZ
BR-->C0
BR-->BP
BR-->Q
BR-->GE
BS-->3C
BS-->FI
BS-->HR
BT-->Q
BU-->BV
BU-->Q
BU-->3C
BU-->GE
BU-->HR
BV-->HR
BW-->BG
BW-->BI
BW-->BN
BW-->FI
BX-->AT
BX-->BV
BX-->Q
BX-->2G
BX-->3C
BX-->43
BX-->4C
BY-->BL
BY-->BT
BY-->BV
BY-->BW
BY-->BX
BY-->BZ
BY-->C0
BZ-->Q
C0-->Q
C3-->C5
C3-->C9
C3-->CB
C3-->CD
C5-->C7
C5-->C9
C5-->CB
C5-->CD
C5-->GE
C7-->CG
C7-->5W
C7-->GE
C9-->CG
C9-->1Q
C9-->2G
C9-->5W
C9-->GE
CB-->Q
CB-->1Q
CB-->2G
CB-->5W
CB-->GE
CB-->HR
CD-->Q
CD-->2G
CD-->5W
CD-->GE
CD-->HR
CE-->C3
CE-->CF
CF-->C5
CG-->5W
CG-->GE
CJ-->CL
CJ-->CN
CJ-->CP
CJ-->CR
CJ-->CT
CJ-->CV
CJ-->CX
CJ-->CZ
CJ-->D1
CL-->CR
CL-->Q
CL-->1J
CL-->GE
CL-->HR
CN-->Q
CN-->1J
CN-->FI
CN-->GE
CP-->D3
CP-->GE
CR-->Q
CR-->1J
CR-->FI
CR-->GE
CR-->HR
CT-->D4
CT-->CL
CT-->CN
CT-->CV
CT-->CX
CT-->CZ
CT-->1J
CT-->2G
CT-->GE
CV-->D5
CV-->Q
CV-->2G
CV-->GE
CV-->I9
CX-->Q
CX-->2G
CX-->GE
CX-->HR
CZ-->D6
CZ-->Q
CZ-->1J
CZ-->2G
CZ-->FI
CZ-->GE
D1-->D3
D1-->CP
D1-->CV
D1-->Q
D1-->2G
D1-->GE
D2-->CJ
D2-->D3
D2-->D4
D2-->D5
D2-->D6
D2-->D7
D3-->D4
D3-->D5
D3-->Q
D3-->1J
D3-->GE
D3-->HR
D4-->1J
D4-->GE
D4-->HR
D5-->Q
D6-->1J
D6-->HR
D7-->CT
D7-->D1
D7-->FI
D9-->GE
DC-->D9
DC-->DR
DC-->DE
DC-->DG
DC-->2G
DC-->3C
DC-->GE
DC-->HR
DE-->D9
DE-->GE
DG-->D9
DG-->GE
DH-->DC
DH-->DE
DH-->DG
DH-->DL
DH-->DN
DJ-->GE
DL-->DC
DL-->DN
DL-->2G
DL-->GE
DN-->DQ
DN-->DR
DN-->DJ
DN-->2G
DN-->3C
DN-->FI
DN-->GE
DN-->HR
DO-->DH
DO-->DS
DP-->Q
DP-->3C
DQ-->GE
DR-->DP
DR-->Q
DR-->2G
DR-->3C
DR-->4C
DS-->DL
DV-->E3
DX-->1G
DX-->GE
DZ-->2G
DZ-->GE
DZ-->HR
E1-->7Q
E1-->GE
E3-->DX
E3-->DZ
E3-->E1
E3-->E5
E3-->E7
E3-->E9
E3-->GE
E5-->2G
E5-->GE
E5-->HR
E7-->2G
E7-->3C
E7-->GE
E7-->HR
E9-->2G
E9-->43
E9-->GE
EA-->DV
EA-->EB
EB-->E3
ED-->Q
EG-->Q
EG-->2G
EG-->48
EG-->GE
EG-->HR
EI-->ED
EJ-->EL
EJ-->EP
EJ-->ER
EJ-->EV
EJ-->EX
EL-->ED
EL-->B
EL-->2G
EL-->GE
EN-->ED
EN-->F0
EN-->EI
EN-->GE
EN-->HR
EP-->ED
EP-->EG
EP-->B
EP-->Q
EP-->2G
EP-->48
EP-->5W
EP-->GE
EP-->HR
ER-->ED
ER-->EZ
ER-->B
ER-->2G
ER-->GE
ER-->HR
ET-->ED
ET-->F0
ET-->EI
ET-->GE
ET-->HR
EV-->ED
EV-->EZ
EV-->F0
EV-->F2
EV-->EL
EV-->EN
EV-->EP
EV-->ER
EV-->ET
EV-->EX
EV-->B
EV-->Q
EV-->2G
EV-->4C
EV-->5W
EV-->GE
EV-->HR
EX-->2G
EX-->4C
EX-->GE
EX-->HR
EY-->F1
EZ-->Q
EZ-->4C
F0-->Q
F0-->HR
F1-->EV
F2-->Q
F2-->4C
F6-->2G
F6-->3C
F6-->GE
F8-->FA
F8-->2G
F8-->3C
F8-->4C
F8-->GE
F8-->HR
F9-->F6
F9-->FB
FA-->3C
FA-->HR
FB-->F8
FI-->FE
FI-->FF
FI-->FH
FI-->FJ
FI-->FK
FK-->HR
FN-->FT
FN-->G7
FN-->G9
FN-->GG
FN-->H8
FN-->Q
FN-->HR
FP-->HR
FR-->HR
FT-->HR
FV-->HR
FX-->FT
FX-->GI
FX-->GM
FX-->H8
FZ-->HR
G1-->FT
G1-->G5
G1-->HR
G3-->HR
G5-->HR
G7-->GB
G7-->H8
G9-->HR
GB-->HR
GE-->FN
GE-->FP
GE-->FR
GE-->FT
GE-->FV
GE-->FX
GE-->FZ
GE-->G1
GE-->G3
GE-->G5
GE-->G7
GE-->G9
GE-->GB
GE-->GD
GE-->GG
GE-->GI
GE-->GK
GE-->GM
GE-->GO
GE-->GQ
GE-->GS
GE-->GU
GE-->GW
GE-->GY
GE-->H0
GE-->H2
GE-->H4
GE-->H6
GE-->H8
GG-->HR
GI-->HR
GK-->GB
GM-->HR
GO-->GB
GO-->H8
GQ-->FT
GQ-->GB
GQ-->H8
GQ-->HR
GS-->HR
GU-->HR
GW-->FT
GW-->2G
GY-->FN
GY-->FT
GY-->GB
GY-->GS
GY-->H8
GY-->Q
GY-->HR
H0-->HR
H2-->GU
H2-->H8
H2-->HR
H4-->HR
H6-->HR
H8-->HR
HA-->HJ
HE-->HO
HH-->HO
HI-->HJ
HJ-->HO
HN-->HO
HR-->HA
HR-->HB
HR-->HC
HR-->HD
HR-->HE
HR-->HF
HR-->HG
HR-->HH
HR-->HJ
HR-->HI
HR-->HK
HR-->HL
HR-->HM
HR-->HO
HR-->HP
HR-->HQ
HR-->HS
HR-->HT
HR-->HU
HR-->HV
HR-->HW
HR-->HX
HR-->HY
HR-->HZ
HR-->I0
HR-->I1
HR-->I2
HR-->I3
HR-->I4
HR-->I5
HR-->IA
HR-->IB
HV-->HO
HY-->HH
HY-->HZ
HZ-->HH
I2-->HE
```
