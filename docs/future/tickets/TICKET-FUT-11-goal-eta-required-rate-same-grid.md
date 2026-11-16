# TICKET-FUT-11 — Goal ETA and required saving use one month grid

- **Area:** Forecast
- **Released in:** _unreleased_
- **Type:** Bug fix
- **Traceability:** CR6-15, CR6-A1 ([code review 6](../../releases/v3_code_review_2/code-review.md)); FR-FUT-4 (goal ETA, [TICKET-FUT-05](./TICKET-FUT-05-goal-affordability-projection.md)), FR-FUT-6 (required saving, [TICKET-FUT-09](./TICKET-FUT-09-required-saving-rate-mode.md))

## User story

As someone checking whether a goal is on track, I want both modes of the Future page to give the same answer, so I'm not told "on track" in one view and "late" in the other.

## Description

The ETA counts month 1 as the end of **next** month. The required-saving rate also counts the end of the **current** month. With the same goal, balance and saving rate, one mode can say "on track" while the other gives an ETA after the wanted-by date. The doc comment says the two can never disagree. The fix puts both on the grid the chart already uses: month 1 is the end of next month.

## Current situation (as-is)

- [`computeGoalAffordability`](../../../src/app/core/stats/goal-affordability.ts) (lines 113–117): `months = ceil(shortfall / perMonth)`, `affordableOn = monthEndAfter(today, months)`. `monthEndAfter(today, 1)` (lines 30–37) is next month's last day.
- [`monthsAvailableUntil`](../../../src/app/core/stats/required-saving-rate.ts) (lines 51–59) loops from `offset = 0` and counts every month-end after `today`, so the current month's end counts as a saving month.
- [`computeNetWorthProjection`](../../../src/app/core/stats/net-worth-projection.ts) (lines 38–44, 82) makes month 0 today and month 1 the end of next month: the chart agrees with the ETA, not with the required rate.
- Example: today 2026-08-09, shortfall €300, saving €100/month, goal wanted by 2026-10-31.
  - The required rate counts three month-ends (Aug, Sep, Oct): €100/month needed, gap €0, on track.
  - The ETA is `monthEndAfter(today, 3)` = 2026-11-30: after the date, so not on track.
- [`computeRequiredSavingRate`](../../../src/app/core/stats/required-saving-rate.ts)'s doc (lines 129–132) claims "the same month-end grid … can never disagree".

## Desired result (to-be)

- `monthsAvailableUntil` counts month-ends from **next** month (offset 1) up to and including the last one on or before `targetDate`. This is the ETA's and the chart's grid.
- Both month-end helpers (`monthEndAfter` and `monthEnd`, which are copies) are replaced by the one month-end helper from [TICKET-SOLID-10](../../engineering/tickets/TICKET-SOLID-10-one-month-step-rule.md).
- The doc comments' worked examples are corrected. In `monthsAvailableUntil`'s example, 15 March 2027 asked on 9 August 2026 now has six month-ends, not seven.

## Acceptance criteria

> Implementation note (2026-11-16): a target date before next month's end is now `due-now`, not just one in the current month. So the required-rate row label in `feature-future/goal-row-vm.ts` changed from "Wanted this month — …" to "No whole month left to save — you're €X short right now". The old label would be wrong for a date like 15 September asked on 9 August.

- [x] In the example, required-rate mode reports 2 months available, €150/month required and a gap of €50 (not on track), matching the ETA's 2026-11-30. (`required-saving-rate.spec.ts` › "one month grid with the ETA" › "a goal wanted by 31 October is short in both modes"; fix: `monthsAvailableUntil` in `required-saving-rate.ts` now counts from offset 1)
- [x] A goal wanted by 2026-11-30 in the same example is on track in both modes: 3 months, €100/month, gap €0, ETA 2026-11-30. (`required-saving-rate.spec.ts` › "a goal wanted by 30 November is on track in both modes"; `goal-affordability.spec.ts` › "300 at 100/month from 9 August 2026, wanted by %s")
- [x] Goal wanted by 2027-03-15, asked on 2026-08-09: `monthsAvailable` is 6. (`required-saving-rate.spec.ts` › "months available" › "has six months to 15 March 2027 when asked on 9 August 2026", and the formula case now asserts `monthsAvailable: 6`)
- [x] A goal wanted by the end of the current month (2026-08-31) is `due-now` in required-rate mode. (`required-saving-rate.spec.ts` › "nothing divides by zero" › "answers a date the current month's end with due-now…"; a 2026-09-15 case was added too, since a date before next month's end is now also due-now)
- [x] A property-style spec asserts, over a grid of shortfalls, rates and dates, that `onTrack` from the ETA equals `gapPerMonth <= 0` from the required rate. (`required-saving-rate.spec.ts` › "agrees on on-track over a grid of shortfalls, rates and dates": 5 todays × 5 dates × 6 amounts × 4 rates; a `due-now` result counts as not on track, since it has no gap)
- [x] No private month-end helper remains in `goal-affordability.ts` or `required-saving-rate.ts`. (TICKET-SOLID-10 already did this: both import `monthEndAfter` from `@/shared/utils` (`date-buckets.ts`), and `grep` finds no local month-end function in either file)
- [x] Unit tests in `required-saving-rate.spec.ts` and `goal-affordability.spec.ts` cover the cases above. Existing cases whose month counts move are updated, with the reason in the commit. (The cases above live in both specs. Updated in `required-saving-rate.spec.ts`: the target amounts in the formula, gap, safety-net, maximum, binding-goal, excluded-goal and zero-rate cases moved to 6-month figures (1400→1200, 2100→1800, 700→600); the month counts in "from next month's" (3→2) and "across a year boundary" (3→2) moved. Reason for the commit message: the required rate no longer counts the current month's end. The ETA specs did not move)
- [x] `ng lint`, `ng test` and `ng build --configuration development` pass. Verified via the fallow skill and coding-conventions skill. (2026-11-16: lint clean, 353 files / 4109 tests pass, dev build complete; `fallow dead-code --baseline` and `fallow health --complexity` both exit 0)
- [ ] Browser check: on `/future`, a goal the "When can I afford it" view shows as late is also shown short in "What do I need to save". — not ticked: the user waived the browser check for the v3_code_review_2 batch; ran headless in ticket-worker

## Notes

- **After TICKET-SOLID-10** (one month-step rule that clamps to month-end). The grid fix itself is independent; SOLID-10 only removes the duplicated helpers.
- The review cited `goal-affordability.ts:274-281`. The file is 128 lines long, and the ETA logic is at lines 113–117. The finding itself is confirmed.
- Changing the ETA instead (counting the current month) would break the chart, whose month 1 is next month-end. That's why the required rate is the side that moves.
- Requiring a month's saving before its end-of-month is conservative when today is the 1st. Accepted, for one rule shared by all three.
