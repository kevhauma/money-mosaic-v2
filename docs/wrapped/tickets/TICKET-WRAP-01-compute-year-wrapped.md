# TICKET-WRAP-01 — Compute the year-wrapped cards

- **Area:** Year wrapped (core/stats)
- **Released in:** _unreleased_
- **Type:** Feature
- **Traceability:** [spec.md](../spec.md) §2, §5, §6, §7, §8

## User story

As a user, I want my year's money summed up into a handful of highlights — income vs. spending, top categories, biggest expense, top merchant, busiest month, net-worth change — so I can see how my year went at a glance.

## Description

The calculation half of year wrapped: one pure function that turns the year's data into an ordered list of card view models (each `null` when hidden), plus the helpers that decide which year is wrapped and whether the Dashboard banner shows. No UI — TICKET-WRAP-02 and -03 render what this returns.

## Current situation (as-is)

- Most figures already exist as pure range-taking functions in [core/stats](../../../src/app/core/stats/): [period-stats.ts](../../../src/app/core/stats/period-stats.ts), [category-breakdown.ts](../../../src/app/core/stats/category-breakdown.ts), [year-over-year.ts](../../../src/app/core/stats/year-over-year.ts), [account-balance-history.ts](../../../src/app/core/stats/account-balance-history.ts) (already weights joint accounts via `resolveContribution`).
- [classify-for-stats.ts](../../../src/app/core/stats/classify-for-stats.ts) is the one predicate for "does this row count, and how much is mine".
- [top-transactions.ts](../../../src/app/core/stats/top-transactions.ts) counts joint rows at full value and skips neither nullified rows nor `neutral` categories — unusable for card 5 (spec §6; fixed separately in TICKET-STAT-55).
- No top-merchant grouping exists; the closest is the private `normalizeText` in [recurring-payments.ts](../../../src/app/core/stats/recurring-payments.ts).
- Loan payments are `Transaction`s; [loan-progress.ts](../../../src/app/core/loans/loan-progress.ts) has `computeActualBalanceSeries` but nothing per calendar year.

## Desired result (to-be)

- `src/app/core/stats/year-wrapped.ts`, exported via `@/core/stats`:
  - `wrappedYearFor(today)` → `{ year, from, to, partial }` — December wraps the current year up to today (`partial: true`); every other month wraps the previous calendar year (spec §2).
  - `isWrappedBannerVisible(today, wrappedLastViewed, hasData)` — the Dec–Feb window with two editions (Dec 1 / Jan 1) per spec §3.1.
  - `computeYearWrapped(...)` → the ordered card list from spec §5, every card computed through `classifyForStats` in `share` mode (spec §6), with the hide rules, the partial-year rules and the "based on data from" date from spec §5 and §7.
- `normalizeText` lifted out of `recurring-payments.ts` into a shared helper if card 6 needs it too, rather than copied.

## Acceptance criteria

_Implementation note (2026-11-22):_ card 8 does **not** use `computeAccountBalanceHistory` as spec §5 suggests — that function is the raw bank balance and deliberately never calls `resolveContribution` (TICKET-ACC-07), so it cannot weight joint accounts. Card 8 instead sums net worth the way `AccountsStore.netWorthContributionById` does (`resolveContribution` + `reimbursedTransferLegIds`), cut off by booking date. That needs the transfer links, so `computeYearWrapped` takes one input spec §8 does not list: `transfersByTransactionId` (the `JointLegContext.transfersById` map). `today` is not a separate input — it is `wrappedYear.to` in the partial edition. The summary (card 10) is not a list entry: it is every non-null card, so the list holds cards 1–9. `percentDelta` (year-over-year.ts) and `normalizeText` (recurring-payments.ts) are now exported from their modules and reused, not copied.

- [x] `wrappedYearFor` returns the current year (partial, `to` = today) for any December date and the previous complete calendar year for any January–November date. ([year-wrapped.ts](../../../src/app/core/stats/year-wrapped.ts) `wrappedYearFor`; `year-wrapped.decision-table.spec.ts` "wrappedYearFor decision table": Dec 1, Dec 22, Jan, Mar, Nov rows)
- [x] `isWrappedBannerVisible` is true only Dec 1 – end of Feb, only when `hasData`, and false once `wrappedLastViewed` falls on/after the current edition's start (Dec 1 in December, Jan 1 in Jan/Feb); a December view does not hide the January banner. (`year-wrapped.decision-table.spec.ts` "isWrappedBannerVisible decision table": 11 rows covering both editions, viewed before/on the edition start, Feb, Mar/Nov outside, no data)
- [x] Card 2 matches `computePeriodStats` for the year range. (card is `{ kind: 'money', stats }` straight from `computePeriodStats`; `year-wrapped.decision-table.spec.ts` "card 2" compares against a direct call with joint, savings and out-of-range rows)
- [x] Card 3 compares against the same range of the previous year (not the whole year when partial) and is `null` when the previous year has no transactions. (`shiftRangeByYears` + `computePeriodStats` + `percentDelta`; "no transactions" is read over the shifted comparison range. `year-wrapped.decision-table.spec.ts` "card 3": prior range 2025-01-01..2025-12-22 for a Dec 22 partial edition with a 2025-12-28 row excluded, hidden when the prior year is empty, hidden when prior data falls only after the partial range)
- [x] Card 4 lists the top 3 expense categories with their share. (`computeCategoryBreakdown`, uncategorised entries left out of the list but kept in the share's denominator; `year-wrapped.decision-table.spec.ts` "card 4": 40/30/20% of four categories plus uncategorised, hidden with no categorised expense)
- [x] Card 5 is the largest expense **at the user's share** — a €1,000 joint payment with a 50% share counts as €500; nullified rows, transfers, savings movements and `neutral` categories never appear. (`classifyForStats` `share` mode, not `computeTopTransactions`; `year-wrapped.decision-table.spec.ts` "card 5": joint €1,000 → 500, a smaller own €600 beats it, nullified/transfer/savings/neutral €5,000 rows never win, hidden with no expenses)
- [x] Card 6 groups by normalised `counterpartyName` only (no `rawDescription` fallback), ranks by total amount, carries the payment count, and is `null` when fewer than 50% of the year's expenses have a `counterpartyName`. (`year-wrapped.decision-table.spec.ts` "card 6": `SPOTIFY  AB`/`Spotify AB` grouped with the latest spelling, total beats count, joint row at 50%, exactly 50% named shows, under 50% hidden, identical `rawDescription` without a name hidden, blank name counts as missing)
- [x] Card 7 picks the busiest and quietest month, excludes the current unfinished month in the partial edition, and is `null` with fewer than 2 complete months. (a month counts when it has any booking in range; `year-wrapped.decision-table.spec.ts` "card 7": busiest/quietest pick, a €5,000 December left out of the partial edition, hidden with one month and with Nov + unfinished Dec)
- [x] Card 8 is net worth at the start vs. end of the range, joint accounts at the user's share. (see the implementation note above; `year-wrapped.decision-table.spec.ts` "card 8": own 1500 → 1300, joint opening and spend at 50%, a joint-to-own withdrawal nets to 0 only with the transfer link, partial edition ends at today, hidden without accounts)
- [x] Card 9 is the principal paid off in the year and is `null` when no loan has a payment in the year. (`computeActualBalanceSeries` over payments up to `to`: balance before Jan 1 minus balance after the last in-range payment; `year-wrapped.decision-table.spec.ts` "card 9": 2,000 of a 0% loan with one 2025 and two 2026 payments, hidden with only a 2025 payment and without loans)
- [x] The result carries a "data from" date when the year's first transaction is after Jan 31, and the whole result signals "empty" when the year has no transactions. (`YearWrapped` is `{ empty: true, wrappedYear }` or carries `dataFrom`; `year-wrapped.decision-table.spec.ts` "empty and partial data": empty, Jan 31 → null, Jun 12 → `2026-06-12`)
- [x] Decision-table specs (style of [classify-for-stats.decision-table.spec.ts](../../../src/app/core/stats/classify-for-stats.decision-table.spec.ts)) cover: December vs. January vs. March for the year rule; both banner editions, ✕ before/after the edition start, no data; every card's hidden case; joint-share weighting on cards 5, 6 and 8; nullified/neutral/transfer exclusion on card 5; the partial-month exclusion on card 7; mid-year data start. ([year-wrapped.decision-table.spec.ts](../../../src/app/core/stats/year-wrapped.decision-table.spec.ts), 52 rows, all passing; `ng test --include src/app/core/stats` 747/747)
- [x] Verified via the fallow skill and coding-conventions skill. (`fallow health --complexity …` clean. `fallow dead-code --baseline` reports exactly three new unused exports, `wrappedYearFor`, `isWrappedBannerVisible` and `computeYearWrapped`. They ship ahead of their consumers, TICKET-WRAP-02/03, and nothing else is new. Conventions: a pure function tested without `TestBed`, exported through the `@/core/stats` barrel, existing helpers reused rather than copied; `ng lint` and `ng build --configuration development` clean)

## Notes

- Pure function, no store, no Angular — the stats store wiring belongs to TICKET-WRAP-02.
- Copy templates are not this ticket's concern; return data, not sentences.
