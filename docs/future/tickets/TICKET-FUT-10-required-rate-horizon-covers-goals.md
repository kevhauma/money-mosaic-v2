# TICKET-FUT-10 — The required-saving chart reaches every goal

- **Area:** Forecast
- **Released in:** _unreleased_
- **Type:** Bug fix
- **Traceability:** CR6-13 ([code review 6](../../releases/v3_code_review_2/code-review.md)); FR-FUT-6 (required-saving mode, [TICKET-FUT-09](./TICKET-FUT-09-required-saving-rate-mode.md)), FR-FUT-5 (projected net-worth chart, [TICKET-FUT-07](./TICKET-FUT-07-projected-net-worth-chart.md))

## User story

As someone planning a purchase years out, I want the "what do I need to save" chart to run until my goal's date, so I can see the step down when I buy it.

## Description

The chart's length is set from the **measured-rate** ETAs only. In required-rate mode, a goal wanted later than that silently falls off the end of the line, and the caption doesn't count it as missing.

## Current situation (as-is)

- [`projectionHorizonMonths`](../../../src/app/feature-future/forecast.store.ts) (lines 168–173) is `max(12, latest affordability monthsAway + 3)`, from `computeGoalAffordability` at the measured rate.
- `requiredProjection` (lines 232–259) reuses that horizon and places each goal on its `targetDate` (line 248). `computeNetWorthProjection` only buckets purchases inside the horizon, so a later one is dropped.
- `omittedGoalCount` in required-rate mode (lines 288–294) counts only `no-target-date` and `due-now` goals, so the caption claims nothing is missing.
- Example (today 2026-11-15): goal €30,000 wanted by 2030-01-31, spendable €10,000, measured saving €2,000/month. The ETA is 10 months, so the horizon is 13 months (to 2027-12). The required line runs to December 2027 and never steps down, and no goal is reported as omitted.

## Desired result (to-be)

- In required-rate mode, the horizon also reaches the latest `targetDate` of a goal plotted on the required line, plus the same 3-month headroom.
- Measured-rate mode keeps today's horizon.
- In required-rate mode the dashed measured-rate comparison line is drawn over the same, longer horizon, so the two lines stay comparable.

## Acceptance criteria

- [x] In the example, required-rate mode draws the line to at least 2030-04 and shows the €30,000 step down in 2030-01. (`projection-horizon.spec.ts` › "reaches a goal wanted after every measured ETA": last point `2030-04`, the €30,000 purchase in `2030-01`; the store now builds its horizon from [`projectionHorizonMonths`](../../../src/app/feature-future/projection-horizon.ts), passing `requiredPlan().goals` in required-rate mode)
- [x] Two goals wanted by 2027-06-30 and 2029-09-30: the line reaches at least 2029-12, and both step-downs are drawn. (`projection-horizon.spec.ts` › "reaches the later of two dated goals": steps in `2027-06` and `2029-09`, last point ≥ `2029-12`)
- [x] When-affordable mode's horizon is unchanged for the same data (13 months in the example). (`projection-horizon.spec.ts` › "leaves the when-affordable horizon on the measured ETAs" = 13; the store passes `[]` for required goals outside required-rate mode, which is the old `max(12, monthsAway + 3)` formula. In required-rate mode the dashed comparison uses the same longer horizon — both lines read the one `horizonMonths` computed in `forecast.store.ts`)
- [x] An undated goal is still counted in `omittedGoalCount` and doesn't stretch the horizon. (`projection-horizon.spec.ts` › "does not stretch for an undated goal": horizon stays 13 and its plan reason is `no-target-date`, which `omittedGoalCount` in `forecast.store.ts` still counts unchanged; only `required` entries stretch the horizon)
- [x] The horizon stays capped by a backstop: a goal wanted in 9999 doesn't produce a 95,000-month chart. Reuse the ETA's 600-month `DEFAULT_HORIZON_MONTHS` (`goal-affordability.ts`) rather than inventing a new limit. (`DEFAULT_HORIZON_MONTHS` is now exported from `goal-affordability.ts` and caps each goal's `monthsAvailable` in `projection-horizon.ts`; `projection-horizon.spec.ts` › "caps a goal wanted in 9999" = 603 = 600 + the 3-month headroom)
- [x] Unit tests (forecast store or a pure horizon helper) cover: the example, two dated goals, when-affordable unchanged, the undated goal, and the cap. (`src/app/feature-future/projection-horizon.spec.ts`: 6 tests, one per case plus the empty 12-month floor, built on the real `computeGoalAffordability`/`computeRequiredSavingRate`/`computeNetWorthProjection`)
- [x] `ng lint`, `ng test` and `ng build --configuration development` pass. Verified via the fallow skill and coding-conventions skill. (2026-11-16: lint clean, 354 files / 4123 tests pass, dev build complete; `fallow dead-code --baseline` and `fallow health --complexity` both exit 0)
- [ ] Browser check: on `/future` in "What do I need to save" mode, a goal dated three years out shows its step down on the chart. — not ticked: browser check waived by the user for the v3_code_review_2 batch; ran headless in ticket-worker

## Notes

- A goal that is `already-affordable` is placed on the first month-end, so it never stretches the horizon.
