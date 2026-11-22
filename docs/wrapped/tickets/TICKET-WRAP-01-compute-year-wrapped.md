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

- [ ] `wrappedYearFor` returns the current year (partial, `to` = today) for any December date and the previous complete calendar year for any January–November date.
- [ ] `isWrappedBannerVisible` is true only Dec 1 – end of Feb, only when `hasData`, and false once `wrappedLastViewed` falls on/after the current edition's start (Dec 1 in December, Jan 1 in Jan/Feb); a December view does not hide the January banner.
- [ ] Card 2 matches `computePeriodStats` for the year range.
- [ ] Card 3 compares against the same range of the previous year (not the whole year when partial) and is `null` when the previous year has no transactions.
- [ ] Card 4 lists the top 3 expense categories with their share.
- [ ] Card 5 is the largest expense **at the user's share** — a €1,000 joint payment with a 50% share counts as €500; nullified rows, transfers, savings movements and `neutral` categories never appear.
- [ ] Card 6 groups by normalised `counterpartyName` only (no `rawDescription` fallback), ranks by total amount, carries the payment count, and is `null` when fewer than 50% of the year's expenses have a `counterpartyName`.
- [ ] Card 7 picks the busiest and quietest month, excludes the current unfinished month in the partial edition, and is `null` with fewer than 2 complete months.
- [ ] Card 8 is net worth at the start vs. end of the range, joint accounts at the user's share.
- [ ] Card 9 is the principal paid off in the year and is `null` when no loan has a payment in the year.
- [ ] The result carries a "data from" date when the year's first transaction is after Jan 31, and the whole result signals "empty" when the year has no transactions.
- [ ] Decision-table specs (style of [classify-for-stats.decision-table.spec.ts](../../../src/app/core/stats/classify-for-stats.decision-table.spec.ts)) cover: December vs. January vs. March for the year rule; both banner editions, ✕ before/after the edition start, no data; every card's hidden case; joint-share weighting on cards 5, 6 and 8; nullified/neutral/transfer exclusion on card 5; the partial-month exclusion on card 7; mid-year data start.
- [ ] Verified via the fallow skill and coding-conventions skill.

## Notes

- Pure function, no store, no Angular — the stats store wiring belongs to TICKET-WRAP-02.
- Copy templates are not this ticket's concern; return data, not sentences.
