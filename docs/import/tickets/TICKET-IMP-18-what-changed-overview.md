# TICKET-IMP-18 — End an import on what changed, not on row counts

- **Area:** Import
- **Released in:** _unreleased_
- **Type:** Feature
- **Traceability:** FR-IMP-*, FR-CAT-3 (rules on import), FR-CAT-5 (uncategorised backlog), FR-TRF-2 (auto-linking); design round 2026-10-18 (`.impeccable/mocks/decision/onepage-receipt.html`, "When it's done")

## User story

As someone who just imported a month of transactions, I want to see what the import did — how many my rules sorted, how many still need a category, how many transfers were linked — with the next step one click away, so that the import ends somewhere useful instead of on a row count.

## Description

The **What changed** section opens under the folded import once every file is done. It totals the run and reads the live store, so its numbers follow the user as they sort.

## Current situation (as-is)

- [import-summary-step.component.html](../../../src/app/feature-import/components/import-summary-step/import-summary-step.component.html) shows rows read / added / skipped and a date range per file, with a comment that transfer-review and uncategorised links were deferred because "those features don't exist yet" — they have since shipped.
- "Done" goes to `/accounts`.

## Desired result (to-be)

- Headline: how many transactions were added and the period they cover.
- Money in and money out for the added transactions, leaving out linked transfers and moves to savings.
- Three lines: categorised automatically; need a category (links to the transactions page filtered to uncategorised); transfers linked (kept out of income and spending).
- One line per file: account, added, skipped, and **Undo** with the existing impact dialog (TICKET-IMP-13).
- Primary action: "Sort the 26" when anything needs a category, otherwise "Go to the dashboard". Plus "Import more files".

## Acceptance criteria

- [ ] The counts come from `TransactionsStore` for the added transaction ids, using the same uncategorised rule as the backlog (no category, not a transfer, not a savings movement).
- [ ] Money in / out exclude linked transfers and savings movements.
- [ ] Undo per file shows the existing impact message and removes that file's line.
- [ ] "Sort the N" opens `/transactions` filtered to uncategorised; the button is "Go to the dashboard" when N is 0.
- [ ] "Import more files" resets the page.
- [ ] Unit tests cover: the totals, the three counts including a transfer and a savings movement, the period, and undo.
- [ ] Verified via the fallow skill and coding-conventions skill.

## Notes

- Part of the one-page import (TICKET-IMP-15); replaces `import-summary-step`.
