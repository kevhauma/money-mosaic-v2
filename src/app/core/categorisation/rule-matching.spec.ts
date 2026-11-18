import type { Rule, Transaction } from '@/core/data-access';
import {
  applyRules,
  conditionMatches,
  matchesRule,
  prepareRules,
  resolveCategoryForPreparedRules,
  resolveCategoryForTransaction,
} from './rule-matching';

const transaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 1,
  accountId: 10,
  bookingDate: '2026-07-01',
  amount: -42.5,
  currency: 'EUR',
  rawDescription: 'CARREFOUR MARKET BRUSSELS',
  counterpartyName: 'Carrefour',
  counterpartyIban: 'BE68539007547034',
  fingerprint: 'fp',
  createdAt: '2026-07-01T00:00:00.000Z',
  ...overrides,
});

const rule = (overrides: Partial<Rule> = {}): Rule => ({
  name: 'Test rule',
  priority: 10,
  enabled: true,
  continueOnMatch: false,
  conditions: [{ field: 'description', operator: 'contains', value: 'carrefour' }],
  action: { setCategoryId: 1 },
  ...overrides,
});

describe('conditionMatches: text operators', () => {
  it('contains is case-insensitive', () => {
    expect(
      conditionMatches(transaction(), {
        field: 'description',
        operator: 'contains',
        value: 'CARREFOUR',
      }),
    ).toBe(true);
    expect(
      conditionMatches(transaction(), {
        field: 'description',
        operator: 'contains',
        value: 'delhaize',
      }),
    ).toBe(false);
  });

  it('equals compares the whole string case-insensitively', () => {
    expect(
      conditionMatches(transaction(), {
        field: 'counterpartyName',
        operator: 'equals',
        value: 'carrefour',
      }),
    ).toBe(true);
    expect(
      conditionMatches(transaction(), {
        field: 'counterpartyName',
        operator: 'equals',
        value: 'carrefour market',
      }),
    ).toBe(false);
  });

  it('regex tests the field value', () => {
    expect(
      conditionMatches(transaction(), {
        field: 'description',
        operator: 'regex',
        value: '^CARREFOUR',
      }),
    ).toBe(true);
    expect(
      conditionMatches(transaction(), {
        field: 'description',
        operator: 'regex',
        value: '^DELHAIZE',
      }),
    ).toBe(false);
  });

  it('an invalid regex fails closed rather than throwing', () => {
    expect(
      conditionMatches(transaction(), {
        field: 'description',
        operator: 'regex',
        value: '(unterminated',
      }),
    ).toBe(false);
  });

  it('missing optional fields fall back to empty string', () => {
    expect(
      conditionMatches(transaction({ counterpartyIban: undefined }), {
        field: 'counterpartyIban',
        operator: 'contains',
        value: 'BE',
      }),
    ).toBe(false);
  });
});

describe('conditionMatches: counterpartyIban ignores spacing and case (TICKET-CAT-14)', () => {
  const spaced = transaction({ counterpartyIban: 'BE68 5390 0754 7034' });
  const compact = transaction({ counterpartyIban: 'BE68539007547034' });
  const iban = (operator: 'contains' | 'equals' | 'regex', value: string) =>
    ({ field: 'counterpartyIban', operator, value }) as const;

  it('equals matches across spacing and case, both ways', () => {
    expect(conditionMatches(compact, iban('equals', 'BE68 5390 0754 7034'))).toBe(true);
    expect(conditionMatches(spaced, iban('equals', 'be68539007547034'))).toBe(true);
    expect(conditionMatches(compact, iban('equals', 'BE68 5390 0754 7035'))).toBe(false);
  });

  it('contains matches a spaced fragment against a compact IBAN', () => {
    expect(conditionMatches(compact, iban('contains', '5390 0754'))).toBe(true);
    expect(conditionMatches(spaced, iban('contains', '53900754'))).toBe(true);
  });

  it('regex still tests the raw stored value', () => {
    expect(conditionMatches(spaced, iban('regex', '^BE68 5390'))).toBe(true);
    expect(conditionMatches(compact, iban('regex', '^BE68 5390'))).toBe(false);
  });

  it('description and counterpartyName keep their spaces', () => {
    const row = transaction({ rawDescription: 'ab', counterpartyName: 'ab' });
    expect(
      conditionMatches(row, { field: 'description', operator: 'contains', value: 'a b' }),
    ).toBe(false);
    expect(
      conditionMatches(row, { field: 'counterpartyName', operator: 'equals', value: 'a b' }),
    ).toBe(false);
  });

  it('applyRules leaves a manual row alone when a spaced IBAN rule newly matches it', () => {
    const ibanRule = rule({ id: 7, conditions: [iban('equals', 'BE68 5390 0754 7034')] });
    const rows = [
      transaction({ id: 1, categoryId: 2 }),
      transaction({ id: 2, categoryId: 2, categoryManual: true }),
    ];
    expect(applyRules(rows, [ibanRule])).toEqual([{ id: 1, categoryId: 1, ruleId: 7 }]);
  });
});

describe('conditionMatches: numeric operators', () => {
  it('supports >, <, and equals on amount', () => {
    const txn = transaction({ amount: -42.5 });
    expect(conditionMatches(txn, { field: 'amount', operator: '<', value: 0 })).toBe(true);
    expect(conditionMatches(txn, { field: 'amount', operator: '>', value: 0 })).toBe(false);
    expect(conditionMatches(txn, { field: 'amount', operator: 'equals', value: -42.5 })).toBe(true);
  });

  it('supports inclusive >= and <= on amount (TICKET-TXN-13)', () => {
    const txn = transaction({ amount: -100 });
    expect(conditionMatches(txn, { field: 'amount', operator: '<=', value: -100 })).toBe(true);
    expect(conditionMatches(txn, { field: 'amount', operator: '>=', value: -100 })).toBe(true);
    expect(conditionMatches(txn, { field: 'amount', operator: '>=', value: -99.99 })).toBe(false);
    expect(conditionMatches(txn, { field: 'amount', operator: '<=', value: -100.01 })).toBe(false);
  });

  it('supports between (inclusive) on amount', () => {
    const txn = transaction({ amount: -42.5 });
    expect(conditionMatches(txn, { field: 'amount', operator: 'between', value: [-50, -40] })).toBe(
      true,
    );
    expect(conditionMatches(txn, { field: 'amount', operator: 'between', value: [-50, -43] })).toBe(
      false,
    );
  });

  it('supports equals on accountId', () => {
    expect(
      conditionMatches(transaction({ accountId: 10 }), {
        field: 'accountId',
        operator: 'equals',
        value: 10,
      }),
    ).toBe(true);
    expect(
      conditionMatches(transaction({ accountId: 10 }), {
        field: 'accountId',
        operator: 'equals',
        value: 11,
      }),
    ).toBe(false);
  });
});

describe('matchesRule: all conditions must match (AND)', () => {
  it('matches only when every condition is satisfied', () => {
    const multiCondition = rule({
      conditions: [
        { field: 'description', operator: 'contains', value: 'carrefour' },
        { field: 'amount', operator: '<', value: 0 },
      ],
    });
    expect(matchesRule(transaction({ amount: -10 }), multiCondition)).toBe(true);
    expect(matchesRule(transaction({ amount: 10 }), multiCondition)).toBe(false);
  });

  it('a rule with no conditions never matches', () => {
    expect(matchesRule(transaction(), rule({ conditions: [] }))).toBe(false);
  });

  it('a rule with no conditions never matches even with conditionMatch any', () => {
    expect(matchesRule(transaction(), rule({ conditionMatch: 'any', conditions: [] }))).toBe(false);
  });

  it('a rule without a conditionMatch field behaves as all (AND)', () => {
    const multiCondition = rule({
      conditions: [
        { field: 'description', operator: 'contains', value: 'carrefour' },
        { field: 'amount', operator: '<', value: 0 },
      ],
    });
    expect(multiCondition.conditionMatch).toBeUndefined();
    expect(matchesRule(transaction({ amount: -10 }), multiCondition)).toBe(true);
    expect(matchesRule(transaction({ amount: 10 }), multiCondition)).toBe(false);
  });
});

describe('matchesRule: any condition matches (OR)', () => {
  const orRule = (): Rule =>
    rule({
      conditionMatch: 'any',
      conditions: [
        { field: 'description', operator: 'contains', value: 'carrefour' },
        { field: 'description', operator: 'contains', value: 'delhaize' },
      ],
    });

  it('matches when one of several conditions matches', () => {
    expect(matchesRule(transaction({ rawDescription: 'DELHAIZE CITY' }), orRule())).toBe(true);
  });

  it('matches when a different condition matches', () => {
    expect(matchesRule(transaction({ rawDescription: 'CARREFOUR EXPRESS' }), orRule())).toBe(true);
  });

  it('does not match when none of the conditions match', () => {
    expect(matchesRule(transaction({ rawDescription: 'ALDI STORE' }), orRule())).toBe(false);
  });

  it('conditionMatch all still requires every condition', () => {
    const andRule = rule({
      conditionMatch: 'all',
      conditions: [
        { field: 'description', operator: 'contains', value: 'carrefour' },
        { field: 'description', operator: 'contains', value: 'delhaize' },
      ],
    });
    expect(matchesRule(transaction({ rawDescription: 'CARREFOUR EXPRESS' }), andRule)).toBe(false);
  });
});

describe('resolveCategoryForTransaction: priority and continueOnMatch', () => {
  it('applies the highest-priority matching rule (first-match-wins)', () => {
    const rules = [
      rule({ priority: 20, action: { setCategoryId: 2 } }),
      rule({ priority: 10, action: { setCategoryId: 1 } }),
    ];
    expect(resolveCategoryForTransaction(transaction(), rules)).toBe(1);
  });

  it('a later rule overrides the assignment only when the earlier rule set continueOnMatch', () => {
    const rules = [
      rule({ priority: 10, continueOnMatch: true, action: { setCategoryId: 1 } }),
      rule({ priority: 20, action: { setCategoryId: 2 } }),
    ];
    expect(resolveCategoryForTransaction(transaction(), rules)).toBe(2);
  });

  it('stops at the first match when continueOnMatch is false', () => {
    const rules = [
      rule({ priority: 10, continueOnMatch: false, action: { setCategoryId: 1 } }),
      rule({ priority: 20, action: { setCategoryId: 2 } }),
    ];
    expect(resolveCategoryForTransaction(transaction(), rules)).toBe(1);
  });

  it('ignores disabled rules', () => {
    const rules = [rule({ enabled: false, action: { setCategoryId: 1 } })];
    expect(resolveCategoryForTransaction(transaction(), rules)).toBeUndefined();
  });

  it('returns undefined when nothing matches', () => {
    const rules = [
      rule({ conditions: [{ field: 'description', operator: 'contains', value: 'delhaize' }] }),
    ];
    expect(resolveCategoryForTransaction(transaction(), rules)).toBeUndefined();
  });
});

describe('prepareRules + resolveCategoryForPreparedRules: prepared once per pass (TICKET-PERF-02)', () => {
  it('compiles each regex condition exactly once, regardless of how many transactions are evaluated', () => {
    // `new RegExp(String(value), ...)` stringifies its pattern — count `toString()` calls as a
    // proxy for compilation, since a real `RegExp` spy can't be swapped in without losing `.test`.
    let toStringCalls = 0;
    const trackedPattern = {
      toString: (): string => {
        toStringCalls++;
        return '^CARREFOUR';
      },
    };
    const rules = [
      rule({
        conditions: [
          { field: 'description', operator: 'regex', value: trackedPattern as unknown as string },
        ],
      }),
    ];

    const prepared = prepareRules(rules);
    expect(toStringCalls).toBe(1);

    resolveCategoryForPreparedRules(transaction(), prepared);
    resolveCategoryForPreparedRules(transaction({ id: 2 }), prepared);
    resolveCategoryForPreparedRules(transaction({ id: 3, rawDescription: 'ALDI STORE' }), prepared);
    expect(toStringCalls).toBe(1);
  });

  it('excludes disabled rules and sorts the rest by ascending priority', () => {
    const rules = [
      rule({ priority: 20, enabled: true, action: { setCategoryId: 2 } }),
      rule({ priority: 5, enabled: false, action: { setCategoryId: 99 } }),
      rule({ priority: 10, enabled: true, action: { setCategoryId: 1 } }),
    ];

    const prepared = prepareRules(rules);

    expect(prepared.map((p) => p.rule.action.setCategoryId)).toEqual([1, 2]);
  });

  it('an invalid regex compiles to a null pattern once, and the condition evaluates false thereafter', () => {
    const rules = [
      rule({ conditions: [{ field: 'description', operator: 'regex', value: '(unterminated' }] }),
    ];

    const prepared = prepareRules(rules);

    expect(resolveCategoryForPreparedRules(transaction(), prepared)).toBeUndefined();
  });

  it('produces the same result as resolveCategoryForTransaction for the same rules', () => {
    const rules = [
      rule({ priority: 10, continueOnMatch: true, action: { setCategoryId: 1 } }),
      rule({ priority: 20, action: { setCategoryId: 2 } }),
    ];

    expect(resolveCategoryForPreparedRules(transaction(), prepareRules(rules))).toBe(
      resolveCategoryForTransaction(transaction(), rules),
    );
  });
});

describe('applyRules (TICKET-MCP-03)', () => {
  it('names the deciding rule: the last match before a rule that stops the run', () => {
    const rules = [
      rule({ id: 1, priority: 10, continueOnMatch: true, action: { setCategoryId: 1 } }),
      rule({ id: 2, priority: 20, action: { setCategoryId: 2 } }),
      rule({ id: 3, priority: 30, action: { setCategoryId: 3 } }),
    ];

    expect(applyRules([transaction({ categoryId: 9 })], rules)).toEqual([
      { id: 1, categoryId: 2, ruleId: 2 },
    ]);
  });

  it('skips manual rows, transfer legs and rows whose category would not change', () => {
    const rules = [rule({ id: 1 })];

    expect(
      applyRules(
        [
          transaction({ id: 1, categoryManual: true }),
          transaction({ id: 2, transferId: 5 }),
          transaction({ id: 3, categoryId: 1 }),
          transaction({ id: 4 }),
        ],
        rules,
      ),
    ).toEqual([{ id: 4, categoryId: 1, ruleId: 1 }]);
  });
});
