# TICKET-STAT-54 — The top-transactions card skips nullified rows

- **Area:** Statistics (core/stats)
- **Released in:** _unreleased_
- **Type:** Bug fix
- **Traceability:** CR6-32 (top-transactions part); fixes FR-STAT-12 ([TICKET-STAT-08](./TICKET-STAT-08-biggest-transactions.md)) against the `nullified` exclusion every other stat applies (`classifyForStats`)

## User story

As a user who nullified a bounced or reversed payment, I want it gone from "biggest transactions", so the card shows spending that actually happened.

## Description

Every stats aggregation skips `nullified` rows through `classifyForStats`. `computeTopTransactions` has its own filter and never checks the flag, so a nullified €1,200 debit can still be the top expense.

## Current situation (as-is)

- [top-transactions.ts:38-43](../../../src/app/core/stats/top-transactions.ts) — the filter checks range, own-movement (unless `cashflow`) and `amount < 0`; `transaction.nullified` is never read.
- Consumer: [stats.store.ts:146](../../../src/app/feature-dashboard/stats.store.ts) (dashboard) and the per-account scope (`'cashflow'` mode).

## Desired result (to-be)

- `computeTopTransactions` drops `nullified` rows in every mode, including `'cashflow'` (where `classifyForStats` also skips them).

## Acceptance criteria

- [x] A nullified −€1,200 row and a −€80 row in range → only the −€80 row is returned. (`top-transactions.spec.ts` › "drops nullified rows in every mode, 'cashflow' included (TICKET-STAT-54)", default mode; `!transaction.nullified` added to the filter in `top-transactions.ts`)
- [x] Same in `'cashflow'` mode. (same spec, second expectation passes `'cashflow'`)
- [x] Non-nullified ordering and tie-break (amount, then newest date) unchanged; existing `top-transactions.spec.ts` cases pass. (sort untouched; all 10 pre-existing cases pass)
- [x] `ng lint`, `ng test`, `ng build --configuration development` pass. (2026-11-16: lint clean; 354 files / 4137 tests passed; dev build succeeded)
- [ ] Live browser check: nullify the largest expense in the range; it leaves the dashboard's biggest-transactions card. — not ticked: browser check waived by the user for the v3_code_review_2 batch; ran headless in ticket-worker
- [x] Verified via the fallow skill and coding-conventions skill. (`fallow dead-code --baseline` and `fallow health --complexity` both exit 0; one-condition change in the existing filter, spec follows the file's existing factory pattern)

## Notes

- The other half of CR6-32 (shared refunds) is [TICKET-STAT-51](./TICKET-STAT-51-shared-refund-reduces-expense.md).
