# TICKET-TXN-15 — Rows keep showing their archived category

- **Area:** Transactions
- **Released in:** _unreleased_
- **Type:** Bug fix
- **Traceability:** CR6-22 ([code review 6](../../releases/v3_code_review_2/code-review.md)); FR-TXN-2 (manual category), FR-CAT-1 (manage categories); TICKET-TXN-05 (inline quick-set), TICKET-CAT-11 (applicability windows, the "(ended)" case)

## User story

As someone who archived a category I no longer use, I want old transactions to keep showing it, so that the table doesn't call them "Uncategorised" and the edit form doesn't show a blank category I might save over.

## Description

Both the table's inline category select and the edit form build their options from active categories only. A row assigned to an archived category has no matching option, so the table's select falls back to its first option, "Uncategorised", and the edit form shows blank. The "(ended)" case for date-limited categories already keeps the assigned category in the list. Archived needs the same treatment.

## Current situation (as-is)

- [`TransactionsOverviewComponent.categoryOptions`](../../../src/app/feature-transactions/components/transactions-overview/transactions-overview.component.ts) (lines 211-232) starts from `categoriesStore.activeCategories()`. Its "keep any category a visible row is assigned to" rule (`assignedIds`) only filters that active list, so it can't bring an archived one back. `rows` (lines 260-263) still sets the row's `categoryId` from `categoriesById` (which includes archived), so the select's value has no option.
- [`TransactionEditFormComponent.categoryOptions`](../../../src/app/feature-transactions/components/transaction-edit-form/transaction-edit-form.component.ts) (lines 152-171) also starts from `activeCategories()`, and looks up `assigned` (line 162) in that same list, so the "(ended)" append never fires for an archived category.
- **Root cause:** both "keep the assigned category" fallbacks search `activeCategories()` instead of `categoriesById()`. In the table, the select shows "Uncategorised", and choosing "Uncategorised" fires no change event because the browser thinks it is already selected. In the edit form, the select is blank.

## Desired result (to-be)

- A row whose category is archived shows that category, labelled so it reads as retired (for example "Rent (archived)"), in both the table select and the edit form.
- Archived categories are still not offered to rows that aren't assigned to them.
- Choosing "Uncategorised" on such a row clears the category (sets `categoryManual: true`, as any manual change does).

## Acceptance criteria

- [x] Table: a visible row assigned to an archived category shows it, with the archived label. Other rows' selects don't offer it. (`TransactionsOverviewComponent.archivedRowOptions` builds, per archived category a visible row carries, the shared list plus that category labelled via `withArchivedSuffix`; `rows` hands it to that row's `TransactionRowVm.categoryOptions`, every other row keeps the one shared `categoryOptions()` array. Spec `transactions-overview.component.spec.ts` › "rows on an archived category (TICKET-TXN-15)" › "shows the archived category selected in its row, and not in other rows' selects" asserts the rendered `<select>` value `9` / text "Rent (archived)" and the other row's options `['', '7']`.)
- [x] Edit form: opening that row shows its archived category selected. Saving without touching it keeps it. (`TransactionEditFormComponent.categoryOptions` now looks the assigned category up in `categoriesById()` and appends an archived one as "Rent (archived)". Specs `transaction-edit-form.component.spec.ts` › "keeps an assigned archived category selected, marked "(archived)"" (select value `9`) and "saves an untouched archived category without changing it" (emitted result has no `categoryId`/`categoryManual`).)
- [x] Choosing "Uncategorised" in the table on such a row writes the change through `TransactionsStore.updateTransaction` with `categoryManual: true`. (Spec "clears the category, marked manual, when "Uncategorised" is picked on that row" dispatches a real `change` on the rendered row select and asserts `TransactionsRepository.update(1, { categoryId: undefined, categoryManual: true })` via `onCategoryChange` → `updateTransaction`.)
- [x] The "(ended)" behaviour from TICKET-CAT-11 is unchanged. (`withEndedSuffix` and both components' ended branches untouched; the existing CAT-11 specs in `transactions-overview.component.spec.ts` ("keeps an out-of-window category a visible row is already assigned to, suffixed") and `transaction-edit-form.component.spec.ts` ("keeps the assigned out-of-window category, marked "(ended)"") still pass. An archived *and* ended category reads "(archived)" only.)
- [x] Unit tests cover: overview ~~`categoryOptions`~~ option lists include an assigned archived category and exclude an unassigned one; edit form `categoryOptions` appends the assigned archived category; label text. (2026-11-16 divergence: the overview's shared `categoryOptions` deliberately stays active-only so the first criterion's "other rows don't offer it" holds; the archived option lives in the per-row `archivedRowOptions` / `TransactionRowVm.categoryOptions`. Specs: overview "gives only the assigned row an option list carrying the archived category" (assigned Rent in, unassigned archived Gym out, other row keeps the shared array) and the TXN-09 "excluding archived categories" case; edit form "keeps an assigned archived category selected" and "does not offer an archived category the transaction is not assigned to"; `category-applicability.spec.ts` › "withArchivedSuffix (TICKET-TXN-15)".)
- [ ] Live browser check: archive a used category, then check a row in the table and its edit form. — not ticked: browser check waived by the user for the v3_code_review_2 batch; ran headless in ticket-worker.
- [x] Verified via the fallow skill and coding-conventions skill. (`npx fallow dead-code --baseline .fallow-baseline.json --fail-on-issues --quiet` and `npx fallow health --complexity --max-cognitive 30 --max-cyclomatic 30 --max-crap 1000 --fail-on-issues --quiet` both exit 0. Conventions: the per-row list is resolved on the row view-model, not by a lookup inside `@for` ("templates branch on state; they never derive it"); the shared suffix sits beside `withEndedSuffix` in `core/categorisation/category-applicability.ts`; the bulk bar's picker is untouched and stays active-only.)

## Notes

- The bulk bar's category picker should keep offering active categories only. Bulk-assigning an archived category isn't a use case.
- Pick one label suffix and put it beside `withEndedSuffix` in [category-applicability.ts](../../../src/app/core/categorisation/category-applicability.ts), so both components share it.
