import {
  DEFAULT_HORIZON_MONTHS,
  type GoalAffordability,
  type GoalRequiredSaving,
} from '@/core/stats';

/**
 * How far the forecast chart looks: to the last drawable purchase plus a little headroom, so the
 * line after the final goal is visible rather than ending on the step down. With nothing to plot it
 * still draws a year, which is a forecast rather than an empty frame.
 *
 * `requiredGoals` is passed only in required-rate mode, where each `required` goal steps down on its
 * own wanted-by date — which can sit long after every measured-rate ETA (TICKET-FUT-10). Both lines
 * share the result, so the dashed comparison stays as long as the line it is compared with. Those
 * dates are capped at the ETA's own backstop, so a goal wanted in 9999 cannot draw a 95,000-month
 * chart.
 */
export const projectionHorizonMonths = (
  affordability: GoalAffordability[],
  requiredGoals: GoalRequiredSaving[] = [],
): number => {
  const lastMonth = Math.max(
    0,
    ...affordability.map((entry) => entry.monthsAway ?? 0),
    ...requiredGoals
      .filter((entry) => entry.reason === 'required')
      .map((entry) => Math.min(entry.monthsAvailable as number, DEFAULT_HORIZON_MONTHS)),
  );
  return Math.max(12, lastMonth + 3);
};
