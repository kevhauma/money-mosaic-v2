import type { SavingsGoal } from '@/core/data-access';
import {
  computeGoalAffordability,
  computeNetWorthProjection,
  computeRequiredSavingRate,
} from '@/core/stats';
import { projectionHorizonMonths } from './projection-horizon';

const goal = (overrides: Partial<SavingsGoal> = {}): SavingsGoal => ({
  id: 1,
  name: 'Car',
  targetAmount: 30_000,
  targetDate: '2030-01-31',
  archived: false,
  createdAt: '2026-01-01',
  ...overrides,
});

// The ticket's example: €10,000 spendable, €2,000/month measured, asked on 2026-11-15.
const options = {
  today: '2026-11-15',
  startingBalance: 10_000,
  safetyNetAmount: 0,
  perMonth: 2000,
};

const horizonFor = (goals: SavingsGoal[], mode: 'when-affordable' | 'required-rate') =>
  projectionHorizonMonths(
    computeGoalAffordability(goals, options),
    mode === 'required-rate' ? computeRequiredSavingRate(goals, options).goals : [],
  );

/** The required line as the store draws it: each dated goal stepping down on its wanted-by date. */
const requiredLine = (goals: SavingsGoal[]) =>
  computeNetWorthProjection({
    today: options.today,
    startingBalance: options.startingBalance,
    perMonth: computeRequiredSavingRate(goals, options).planRequiredPerMonth!,
    purchases: goals.map((entry) => ({
      goalId: entry.id!,
      name: entry.name,
      amount: entry.targetAmount,
      on: entry.targetDate!,
    })),
    horizonMonths: horizonFor(goals, 'required-rate'),
  });

describe('projectionHorizonMonths', () => {
  it('reaches a goal wanted after every measured ETA, with the step down drawn (the example)', () => {
    const line = requiredLine([goal()]);

    expect(line.at(-1)!.bucketKey).toBe('2030-04');
    expect(line.find((point) => point.bucketKey === '2030-01')!.purchases).toEqual([
      { goalId: 1, name: 'Car', amount: 30_000 },
    ]);
  });

  it('reaches the later of two dated goals, and draws both step-downs', () => {
    const goals = [
      goal({ id: 1, name: 'Bike', targetAmount: 5000, targetDate: '2027-06-30' }),
      goal({ id: 2, name: 'Car', targetAmount: 30_000, targetDate: '2029-09-30' }),
    ];
    const line = requiredLine(goals);

    expect(line.at(-1)!.bucketKey >= '2029-12').toBe(true);
    const stepped = line.filter((point) => point.purchases.length).map((point) => point.bucketKey);
    expect(stepped).toEqual(['2027-06', '2029-09']);
  });

  it('leaves the when-affordable horizon on the measured ETAs (13 months in the example)', () => {
    expect(horizonFor([goal()], 'when-affordable')).toBe(13);
  });

  it('does not stretch for an undated goal, which stays a no-target-date (omitted) entry', () => {
    const undated = [goal({ targetDate: undefined })];

    expect(horizonFor(undated, 'required-rate')).toBe(13);
    expect(computeRequiredSavingRate(undated, options).goals[0].reason).toBe('no-target-date');
  });

  it('caps a goal wanted in 9999 at the ETA backstop', () => {
    expect(horizonFor([goal({ targetDate: '9999-12-31' })], 'required-rate')).toBe(603);
  });

  it('still draws a year with nothing to plot', () => {
    expect(projectionHorizonMonths([], [])).toBe(12);
  });
});
