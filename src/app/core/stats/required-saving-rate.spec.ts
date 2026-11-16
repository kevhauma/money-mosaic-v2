import type { SavingsGoal } from '@/core/data-access';
import { computeGoalAffordability } from './goal-affordability';
import { computeRequiredSavingRate } from './required-saving-rate';

const goal = (overrides: Partial<SavingsGoal> = {}): SavingsGoal => ({
  id: 1,
  name: 'Camera',
  targetAmount: 1200,
  archived: false,
  createdAt: '2026-08-01',
  ...overrides,
});

const options = {
  today: '2026-08-09',
  startingBalance: 0,
  safetyNetAmount: 0,
  perMonth: 200,
};

describe('computeRequiredSavingRate: the formula', () => {
  it('divides what is missing by the months there are left to save in', () => {
    // Six month-ends from next month's (30 September 2026) up to 15 March 2027 (March's falls
    // after the date). 1200 / 6 = 200.
    const plan = computeRequiredSavingRate(
      [goal({ targetAmount: 1200, targetDate: '2027-03-15' })],
      options,
    );

    expect(plan.goals[0]).toMatchObject({
      reason: 'required',
      monthsAvailable: 6,
      requiredPerMonth: 200,
    });
  });

  it('reports the gap against the measured rate, in both directions', () => {
    const short = computeRequiredSavingRate(
      [goal({ targetAmount: 1800, targetDate: '2027-03-15' })],
      options,
    );
    const ahead = computeRequiredSavingRate(
      [goal({ targetAmount: 600, targetDate: '2027-03-15' })],
      options,
    );

    // 300/month needed against 200 measured: short by 100.
    expect(short.goals[0].gapPerMonth).toBe(100);
    // 100/month needed against 200 measured: ahead by 100.
    expect(ahead.goals[0].gapPerMonth).toBe(-100);
  });

  it('counts the spendable balance, so the safety net raises every required rate', () => {
    const withoutNet = computeRequiredSavingRate(
      [goal({ targetAmount: 1800, targetDate: '2027-03-15' })],
      { ...options, startingBalance: 600 },
    );
    const withNet = computeRequiredSavingRate(
      [goal({ targetAmount: 1800, targetDate: '2027-03-15' })],
      { ...options, startingBalance: 600, safetyNetAmount: 600 },
    );

    expect(withoutNet.goals[0].requiredPerMonth).toBe(200);
    expect(withNet.goals[0].requiredPerMonth).toBe(300);
  });

  it('can flip a goal from already-affordable to required when the safety net rises', () => {
    const goals = [goal({ targetAmount: 1000, targetDate: '2027-03-15' })];

    expect(
      computeRequiredSavingRate(goals, { ...options, startingBalance: 1500 }).goals[0].reason,
    ).toBe('already-affordable');
    expect(
      computeRequiredSavingRate(goals, {
        ...options,
        startingBalance: 1500,
        safetyNetAmount: 800,
      }).goals[0].reason,
    ).toBe('required');
  });
});

describe('computeRequiredSavingRate: the same plan as the other mode', () => {
  const goals = [
    goal({ id: 1, targetAmount: 1000, targetDate: '2027-03-15' }),
    goal({ id: 2, targetAmount: 500, targetDate: '2027-06-15' }),
    goal({ id: 3, targetAmount: 2000, targetDate: '2028-01-15' }),
  ];

  it('accumulates targets exactly as computeGoalAffordability does — asserted against it', () => {
    const required = computeRequiredSavingRate(goals, options);
    const affordability = computeGoalAffordability(goals, {
      today: options.today,
      startingBalance: options.startingBalance,
      safetyNetAmount: options.safetyNetAmount,
      perMonth: options.perMonth,
    });

    expect(required.goals.map((entry) => entry.cumulativeTarget)).toEqual(
      affordability.map((entry) => entry.cumulativeTarget),
    );
  });

  it('moves the required rates of the goals below a reordered one', () => {
    const camera = goal({ id: 1, targetAmount: 1200, targetDate: '2027-08-15' });
    const holiday = goal({ id: 2, targetAmount: 3000, targetDate: '2027-08-15' });

    const cameraFirst = computeRequiredSavingRate([camera, holiday], options);
    const holidayFirst = computeRequiredSavingRate([holiday, camera], options);

    // Same date, same cumulative total for the pair — but the *first* goal's own rate changes.
    expect(cameraFirst.goals[0].requiredPerMonth).not.toBe(holidayFirst.goals[0].requiredPerMonth);
    expect(cameraFirst.goals[1].cumulativeTarget).toBe(4200);
    expect(holidayFirst.goals[1].cumulativeTarget).toBe(4200);
  });

  it('round-trips with FUT-05: feeding back a projected ETA needs no more than the measured rate', () => {
    const single = [goal({ targetAmount: 1400 })];
    const [projected] = computeGoalAffordability(single, {
      today: options.today,
      startingBalance: 0,
      safetyNetAmount: 0,
      perMonth: 200,
    });

    const plan = computeRequiredSavingRate(
      [goal({ targetAmount: 1400, targetDate: projected.affordableOn as string })],
      options,
    );

    expect(plan.goals[0].requiredPerMonth).toBeLessThanOrEqual(options.perMonth);
  });
});

describe('computeRequiredSavingRate: one month grid with the ETA (TICKET-FUT-11)', () => {
  // Shortfall 300, saving 100/month, asked on 9 August 2026: the ETA is 30 November 2026.
  const example = { today: '2026-08-09', startingBalance: 0, safetyNetAmount: 0, perMonth: 100 };
  const bothModes = (targetDate: string, targetAmount = 300, opts = example) => {
    const goals = [goal({ targetAmount, targetDate })];
    return {
      required: computeRequiredSavingRate(goals, opts).goals[0],
      eta: computeGoalAffordability(goals, opts)[0],
    };
  };

  it('a goal wanted by 31 October is short in both modes', () => {
    const { required, eta } = bothModes('2026-10-31');

    expect(required).toMatchObject({ monthsAvailable: 2, requiredPerMonth: 150, gapPerMonth: 50 });
    expect(eta).toMatchObject({ affordableOn: '2026-11-30', onTrack: false });
  });

  it('a goal wanted by 30 November is on track in both modes', () => {
    const { required, eta } = bothModes('2026-11-30');

    expect(required).toMatchObject({ monthsAvailable: 3, requiredPerMonth: 100, gapPerMonth: 0 });
    expect(eta).toMatchObject({ affordableOn: '2026-11-30', onTrack: true });
  });

  it('agrees on on-track over a grid of shortfalls, rates and dates', () => {
    const todays = ['2026-01-31', '2026-02-28', '2026-08-01', '2026-08-09', '2026-12-31'];
    const targets = ['2026-02-15', '2026-03-31', '2026-09-30', '2026-11-30', '2027-03-15'];

    for (const today of todays) {
      for (const targetDate of targets) {
        for (const targetAmount of [50, 100, 300, 301, 1000, 1250]) {
          for (const perMonth of [25, 100, 150, 400]) {
            const { required, eta } = bothModes(targetDate, targetAmount, {
              ...example,
              today,
              perMonth,
            });
            // due-now (no month left) has no gap: a positive shortfall is then simply late.
            const requiredOnTrack =
              required.reason === 'required' && (required.gapPerMonth as number) <= 0;

            expect(eta.onTrack, `${today} → ${targetDate}, ${targetAmount} at ${perMonth}`).toBe(
              requiredOnTrack,
            );
          }
        }
      }
    }
  });
});

describe('computeRequiredSavingRate: the plan rate is a maximum', () => {
  it('takes the largest required rate, not the sum', () => {
    const plan = computeRequiredSavingRate(
      [
        goal({ id: 1, targetAmount: 600, targetDate: '2027-03-15' }), // 100/month
        goal({ id: 2, targetAmount: 700, targetDate: '2027-10-15' }), // cumulative 1300 over 13
      ],
      options,
    );

    const rates = plan.goals.map((entry) => entry.requiredPerMonth);
    expect(plan.planRequiredPerMonth).toBe(Math.max(...(rates as number[])));
    // Summing would double-count the same euros.
    expect(plan.planRequiredPerMonth).not.toBe((rates[0] as number) + (rates[1] as number));
  });

  it('names the goal that sets the pace, even when it is not the last one', () => {
    const plan = computeRequiredSavingRate(
      [
        // Tight: 1800 in 6 months = 300/month.
        goal({ id: 1, targetAmount: 1800, targetDate: '2027-03-15' }),
        // Loose: cumulative 1900 across 27 months ≈ 70/month.
        goal({ id: 2, targetAmount: 100, targetDate: '2028-12-15' }),
      ],
      options,
    );

    expect(plan.bindingGoalId).toBe(1);
    expect(plan.planRequiredPerMonth).toBe(300);
  });

  it('excludes the undated, the already-affordable and the due-now from the maximum', () => {
    const plan = computeRequiredSavingRate(
      [
        goal({ id: 1, targetAmount: 600, targetDate: '2027-03-15' }),
        goal({ id: 2, targetAmount: 100 }),
        goal({ id: 3, targetAmount: 100, targetDate: '2026-08-20' }),
      ],
      { ...options, startingBalance: 0 },
    );

    expect(plan.goals.map((entry) => entry.reason)).toEqual([
      'required',
      'no-target-date',
      'due-now',
    ]);
    expect(plan.bindingGoalId).toBe(1);
    expect(plan.planRequiredPerMonth).toBe(100);
  });

  it('has no plan rate at all when nothing is dated', () => {
    const plan = computeRequiredSavingRate([goal({ targetAmount: 1200 })], options);

    expect(plan.planRequiredPerMonth).toBeNull();
    expect(plan.bindingGoalId).toBeNull();
  });
});

describe('computeRequiredSavingRate: months available', () => {
  it("counts month-ends from next month's up to and including the target date", () => {
    const plan = computeRequiredSavingRate(
      [goal({ targetAmount: 1000, targetDate: '2026-10-31' })],
      options,
    );

    // 30 September, 31 October — August's own end is not a saving month (TICKET-FUT-11).
    expect(plan.goals[0].monthsAvailable).toBe(2);
  });

  it('has six months to 15 March 2027 when asked on 9 August 2026', () => {
    const plan = computeRequiredSavingRate(
      [goal({ targetAmount: 1000, targetDate: '2027-03-15' })],
      options,
    );

    // September to February; March's end falls after the 15th.
    expect(plan.goals[0].monthsAvailable).toBe(6);
  });

  it('does not count the current month-end when today is that month-end', () => {
    const plan = computeRequiredSavingRate(
      [goal({ targetAmount: 1000, targetDate: '2026-09-30' })],
      { ...options, today: '2026-08-31' },
    );

    expect(plan.goals[0].monthsAvailable).toBe(1);
  });

  it('counts from a 31st across a short month', () => {
    const plan = computeRequiredSavingRate(
      [goal({ targetAmount: 1000, targetDate: '2026-03-31' })],
      { ...options, today: '2026-01-31' },
    );

    // February's end and March's end — January's own end is today, not after it.
    expect(plan.goals[0].monthsAvailable).toBe(2);
  });

  it('counts across a year boundary', () => {
    const plan = computeRequiredSavingRate(
      [goal({ targetAmount: 1000, targetDate: '2027-02-15' })],
      { ...options, today: '2026-11-10' },
    );

    // 31 December, 31 January — November's own end is the current month's.
    expect(plan.goals[0].monthsAvailable).toBe(2);
  });
});

describe('computeRequiredSavingRate: nothing divides by zero', () => {
  it.each([
    ['this month', '2026-08-20'],
    ["the current month's end", '2026-08-31'],
    ["before next month's end", '2026-09-15'],
    ['already past', '2025-01-01'],
  ])('answers a date %s with due-now and the amount still missing', (_case, targetDate) => {
    const plan = computeRequiredSavingRate([goal({ targetAmount: 1200, targetDate })], options);

    expect(plan.goals[0]).toMatchObject({
      reason: 'due-now',
      monthsAvailable: 0,
      requiredPerMonth: null,
      gapPerMonth: null,
      shortfallNow: 1200,
    });
  });

  it('reports a goal with no date as having nothing to solve for', () => {
    const plan = computeRequiredSavingRate([goal({ targetAmount: 1200 })], options);

    expect(plan.goals[0]).toMatchObject({
      reason: 'no-target-date',
      monthsAvailable: null,
      requiredPerMonth: null,
    });
  });

  it.each([0, -300])(
    'still answers with a measured rate of %s — the gap becomes the whole requirement',
    (perMonth) => {
      const plan = computeRequiredSavingRate(
        [goal({ targetAmount: 1200, targetDate: '2027-03-15' })],
        { ...options, perMonth },
      );

      expect(plan.goals[0].requiredPerMonth).toBe(200);
      expect(plan.goals[0].gapPerMonth).toBe(200 - perMonth);
    },
  );

  it('never emits an Infinity, a NaN or a negative required rate', () => {
    const plan = computeRequiredSavingRate(
      [
        goal({ id: 1, targetAmount: 1200, targetDate: '2026-08-20' }),
        goal({ id: 2, targetAmount: 1200, targetDate: '2027-03-15' }),
        goal({ id: 3, targetAmount: 1200 }),
        goal({ id: 4, targetAmount: 1, targetDate: '2027-03-15' }),
      ],
      { ...options, startingBalance: 100000 },
    );

    for (const entry of plan.goals) {
      expect(Number.isFinite(entry.requiredPerMonth ?? 0)).toBe(true);
      expect(entry.requiredPerMonth ?? 0).toBeGreaterThanOrEqual(0);
    }
  });

  it('returns an empty plan for no goals', () => {
    expect(computeRequiredSavingRate([], options)).toEqual({
      goals: [],
      planRequiredPerMonth: null,
      bindingGoalId: null,
    });
  });

  it('reads no clock — the same goal at two "todays" needs two different rates', () => {
    const goals = [goal({ targetAmount: 1200, targetDate: '2027-03-15' })];

    const early = computeRequiredSavingRate(goals, { ...options, today: '2026-08-09' });
    const late = computeRequiredSavingRate(goals, { ...options, today: '2026-12-09' });

    expect(late.goals[0].requiredPerMonth).toBeGreaterThan(
      early.goals[0].requiredPerMonth as number,
    );
  });
});
