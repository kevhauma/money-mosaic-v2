import type { Account, Category, Loan, Transaction, Transfer } from '@/core/data-access';
import { computePeriodStats } from './period-stats';
import {
  computeYearWrapped,
  isWrappedBannerVisible,
  wrappedYearFor,
  type WrappedCards,
  type WrappedTopMerchantCard,
  type WrappedYear,
  type YearWrappedInput,
} from './year-wrapped';

/**
 * Decision tables for year wrapped (TICKET-WRAP-01, spec §2–§7), in the style of
 * `classify-for-stats.decision-table.spec.ts`: one row per rule, so a rule change edits one row.
 */

const COMPLETE_2026: WrappedYear = {
  year: 2026,
  from: '2026-01-01',
  to: '2026-12-31',
  partial: false,
};
const PARTIAL_2026: WrappedYear = {
  year: 2026,
  from: '2026-01-01',
  to: '2026-12-22',
  partial: true,
};

const SAVINGS_IBAN = 'BE00SAVINGS';
const OWN_ACCOUNT_ID = 1;
/** Joint, `ownershipShare` 0.5. */
const JOINT_ACCOUNT_ID = 2;

const GROCERIES = 10;
const SALARY = 11;
const NEUTRAL = 12;
const RENT = 13;
const FUN = 14;
const TRAVEL = 15;
const LOAN_CATEGORY = 16;

const category = (id: number, kind: Category['kind']): Category => ({
  id,
  name: `Category ${id}`,
  kind,
  color: '#000000',
  icon: 'tag',
  archived: false,
  isSystem: false,
});

const CATEGORIES = new Map<number, Category>([
  [GROCERIES, category(GROCERIES, 'expense')],
  [SALARY, category(SALARY, 'income')],
  [NEUTRAL, category(NEUTRAL, 'neutral')],
  [RENT, category(RENT, 'expense')],
  [FUN, category(FUN, 'expense')],
  [TRAVEL, category(TRAVEL, 'expense')],
  [LOAN_CATEGORY, category(LOAN_CATEGORY, 'expense')],
]);

const account = (id: number, overrides: Partial<Account> = {}): Account => ({
  id,
  name: `Account ${id}`,
  type: 'checking',
  currency: 'EUR',
  openingBalance: 0,
  openingBalanceDate: '2020-01-01',
  color: '#000000',
  icon: 'wallet',
  archived: false,
  ...overrides,
});

const OWN = account(OWN_ACCOUNT_ID);
const JOINT = account(JOINT_ACCOUNT_ID, { type: 'joint', ownershipShare: 0.5 });

let nextId = 1;
const tx = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: nextId++,
  accountId: OWN_ACCOUNT_ID,
  bookingDate: '2026-06-15',
  amount: -50,
  currency: 'EUR',
  rawDescription: 'Payment',
  categoryId: GROCERIES,
  fingerprint: `fp-${nextId}`,
  createdAt: '2026-06-15T00:00:00.000Z',
  ...overrides,
});

const wrap = (transactions: Transaction[], overrides: Partial<YearWrappedInput> = {}) =>
  computeYearWrapped({
    wrappedYear: COMPLETE_2026,
    transactions,
    categoriesById: CATEGORIES,
    accounts: [OWN, JOINT],
    loans: [],
    ownSavingsIbans: new Set([SAVINGS_IBAN]),
    transfersByTransactionId: new Map(),
    ...overrides,
  });

const cardsOf = (
  transactions: Transaction[],
  overrides?: Partial<YearWrappedInput>,
): WrappedCards => {
  const result = wrap(transactions, overrides);
  if (result.empty) throw new Error('expected a non-empty recap');
  return result.cards;
};

describe('wrappedYearFor decision table (spec §2)', () => {
  it.each<[string, string, WrappedYear]>([
    [
      'December 1 wraps the current year, partial',
      '2026-12-01',
      { ...PARTIAL_2026, to: '2026-12-01' },
    ],
    ['late December wraps the current year up to today', '2026-12-22', PARTIAL_2026],
    ['January wraps the previous complete year', '2027-01-05', COMPLETE_2026],
    ['March wraps the previous complete year', '2027-03-15', COMPLETE_2026],
    ['November still wraps the previous year', '2027-11-30', COMPLETE_2026],
  ])('%s', (_name, today, expected) => {
    expect(wrappedYearFor(today)).toEqual(expected);
  });
});

describe('isWrappedBannerVisible decision table (spec §3.1)', () => {
  it.each<[string, string, string | undefined, boolean, boolean]>([
    ['December edition, never viewed', '2026-12-10', undefined, true, true],
    ['December edition, viewed before Dec 1', '2026-12-10', '2026-11-30', true, true],
    ['December edition, viewed on Dec 1', '2026-12-10', '2026-12-01', true, false],
    ['January edition, a December view does not hide it', '2027-01-05', '2026-12-15', true, true],
    ['January edition, viewed on Jan 1', '2027-01-05', '2027-01-01', true, false],
    ['February still shows the January edition', '2027-02-28', undefined, true, true],
    ['February, viewed in January', '2027-02-10', '2027-01-10', true, false],
    ['March is outside the window', '2027-03-01', undefined, true, false],
    ['November is outside the window', '2026-11-30', undefined, true, false],
    ['December without data', '2026-12-10', undefined, false, false],
    ['January without data', '2027-01-05', undefined, false, false],
  ])('%s', (_name, today, lastViewed, hasData, expected) => {
    expect(isWrappedBannerVisible(today, lastViewed, hasData)).toBe(expected);
  });
});

describe('computeYearWrapped: empty and partial data (spec §7)', () => {
  it('signals empty when the year has no transactions', () => {
    expect(wrap([tx({ bookingDate: '2025-06-01' })])).toEqual({
      empty: true,
      wrappedYear: COMPLETE_2026,
    });
  });

  it.each<[string, string, string | null]>([
    ['data from Jan 31 needs no note', '2026-01-31', null],
    ['data starting mid-year carries its first date', '2026-06-12', '2026-06-12'],
  ])('%s', (_name, firstDate, expected) => {
    const result = wrap([tx({ bookingDate: firstDate }), tx({ bookingDate: '2026-09-01' })]);
    expect(!result.empty && result.dataFrom).toBe(expected);
  });

  it('intro carries the year and the number of transactions in range', () => {
    const [intro] = cardsOf([tx(), tx(), tx({ bookingDate: '2025-06-01' })], {
      wrappedYear: PARTIAL_2026,
    });
    expect(intro).toEqual({
      kind: 'intro',
      year: 2026,
      partial: true,
      to: '2026-12-22',
      transactionCount: 2,
    });
  });
});

describe('computeYearWrapped: card 2 money in vs. out', () => {
  it('matches computePeriodStats for the year range', () => {
    const transactions = [
      tx({ amount: 3000, categoryId: SALARY }),
      tx({ amount: -800, categoryId: RENT }),
      tx({ amount: -500, counterpartyIban: SAVINGS_IBAN }),
      tx({ amount: -1000, accountId: JOINT_ACCOUNT_ID }),
      tx({ amount: -999, bookingDate: '2025-06-01' }),
    ];
    const [, money] = cardsOf(transactions);
    const accountsById = new Map([
      [OWN_ACCOUNT_ID, OWN],
      [JOINT_ACCOUNT_ID, JOINT],
    ]);
    expect(money.stats).toEqual(
      computePeriodStats(
        transactions,
        '2026-01-01',
        '2026-12-31',
        new Set([SAVINGS_IBAN]),
        CATEGORIES,
        accountsById,
      ),
    );
  });
});

describe('computeYearWrapped: card 3 vs. last year', () => {
  it('is hidden when the previous year has no transactions', () => {
    expect(cardsOf([tx()])[2]).toBeNull();
  });

  it('compares the partial edition against the same range of the previous year', () => {
    const vsLastYear = cardsOf(
      [
        tx({ amount: 2000, categoryId: SALARY }),
        tx({ amount: -1000 }),
        tx({ bookingDate: '2025-06-01', amount: 1000, categoryId: SALARY }),
        tx({ bookingDate: '2025-06-01', amount: -500 }),
        tx({ bookingDate: '2025-12-28', amount: -9999 }),
      ],
      { wrappedYear: PARTIAL_2026 },
    )[2];
    expect(vsLastYear).toMatchObject({
      priorFrom: '2025-01-01',
      priorTo: '2025-12-22',
      incomeDelta: 1,
      expenseDelta: 1,
      savingsRateDelta: 0,
    });
  });

  it('is hidden when the previous year only has data after the partial range', () => {
    const cards = cardsOf([tx(), tx({ bookingDate: '2025-12-28' })], { wrappedYear: PARTIAL_2026 });
    expect(cards[2]).toBeNull();
  });
});

describe('computeYearWrapped: card 4 top categories', () => {
  it('lists the top 3 categorised expense categories with their share of total spending', () => {
    const topCategories = cardsOf([
      tx({ amount: -400, categoryId: RENT }),
      tx({ amount: -300, categoryId: GROCERIES }),
      tx({ amount: -200, categoryId: TRAVEL }),
      tx({ amount: -50, categoryId: FUN }),
      tx({ amount: -50, categoryId: undefined }),
    ])[3];
    expect(
      topCategories?.categories.map(({ category: { id }, total, share }) => [id, total, share]),
    ).toEqual([
      [RENT, 400, 0.4],
      [GROCERIES, 300, 0.3],
      [TRAVEL, 200, 0.2],
    ]);
  });

  it('is hidden when no expense is categorised', () => {
    expect(
      cardsOf([tx({ categoryId: undefined }), tx({ amount: 100, categoryId: SALARY })])[3],
    ).toBeNull();
  });
});

describe('computeYearWrapped: card 5 biggest expense', () => {
  const smaller = (): Transaction => tx({ amount: -100 });
  it.each<[string, Partial<Transaction>, number]>([
    ['a joint €1,000 at 50% counts as €500', { accountId: JOINT_ACCOUNT_ID, amount: -1000 }, 500],
    ['a nullified row never appears', { amount: -5000, nullified: true }, 100],
    ['a transfer never appears', { amount: -5000, transferId: 1 }, 100],
    ['a savings movement never appears', { amount: -5000, counterpartyIban: SAVINGS_IBAN }, 100],
    ['a neutral category never appears', { amount: -5000, categoryId: NEUTRAL }, 100],
  ])('%s', (_name, candidate, expected) => {
    expect(cardsOf([smaller(), tx(candidate)])[4]?.amount).toBe(expected);
  });

  it('beats a joint row at full value with a smaller own row', () => {
    const own = tx({ amount: -600 });
    const biggest = cardsOf([tx({ accountId: JOINT_ACCOUNT_ID, amount: -1000 }), own])[4];
    expect(biggest).toEqual({ kind: 'biggestExpense', transaction: own, amount: 600 });
  });

  it('is hidden when there are no expenses', () => {
    expect(cardsOf([tx({ amount: 100, categoryId: SALARY })])[4]).toBeNull();
  });
});

describe('computeYearWrapped: card 6 top merchant', () => {
  it.each<[string, Partial<Transaction>[], WrappedTopMerchantCard | null]>([
    [
      'groups by normalised name and shows the most recent spelling',
      [
        { counterpartyName: 'SPOTIFY  AB', bookingDate: '2026-02-01', amount: -10 },
        { counterpartyName: ' Spotify AB ', bookingDate: '2026-03-01', amount: -10 },
        { counterpartyName: 'Bakery', amount: -15 },
      ],
      merchant('Spotify AB', 20, 2),
    ],
    [
      'ranks by total, not by payment count',
      [
        { counterpartyName: 'Cafe', amount: -10 },
        { counterpartyName: 'Cafe', amount: -10 },
        { counterpartyName: 'Cafe', amount: -10 },
        { counterpartyName: 'Airline', amount: -100 },
      ],
      merchant('Airline', 100, 1),
    ],
    [
      'weights a joint payment at the user share',
      [
        { counterpartyName: 'Landlord', accountId: JOINT_ACCOUNT_ID, amount: -300 },
        { counterpartyName: 'Garage', amount: -200 },
      ],
      merchant('Garage', 200, 1),
    ],
    [
      'shows at exactly half the expenses named',
      [{ counterpartyName: 'Shop', amount: -10 }, { amount: -10 }],
      merchant('Shop', 10, 1),
    ],
    [
      'is hidden when fewer than half the expenses are named',
      [{ counterpartyName: 'Shop' }, {}, {}],
      null,
    ],
    [
      'never falls back to rawDescription',
      [{ rawDescription: 'SHOP REF 1' }, { rawDescription: 'SHOP REF 1' }],
      null,
    ],
    ['treats a blank name as missing', [{ counterpartyName: '   ' }], null],
  ])('%s', (_name, rows, expected) => {
    expect(cardsOf(rows.map(tx))[5]).toEqual(expected);
  });
});

function merchant(name: string, total: number, paymentCount: number): WrappedTopMerchantCard {
  return { kind: 'topMerchant', name, total, paymentCount };
}

describe('computeYearWrapped: card 7 busiest and quietest month', () => {
  it('picks the busiest and quietest month', () => {
    const months = cardsOf([
      tx({ bookingDate: '2026-03-10', amount: -300 }),
      tx({ bookingDate: '2026-04-10', amount: -50 }),
      tx({ bookingDate: '2026-05-10', amount: -100 }),
    ])[6];
    expect(months).toEqual({
      kind: 'months',
      busiest: { month: '2026-03', total: 300 },
      quietest: { month: '2026-04', total: 50 },
    });
  });

  it('excludes the unfinished current month in the partial edition', () => {
    const months = cardsOf(
      [
        tx({ bookingDate: '2026-10-10', amount: -100 }),
        tx({ bookingDate: '2026-11-10', amount: -200 }),
        tx({ bookingDate: '2026-12-10', amount: -5000 }),
      ],
      { wrappedYear: PARTIAL_2026 },
    )[6];
    expect(months?.busiest).toEqual({ month: '2026-11', total: 200 });
  });

  it.each<[string, string[], WrappedYear]>([
    ['is hidden with one month of data', ['2026-03-01', '2026-03-20'], COMPLETE_2026],
    ['is hidden when the partial month is the second', ['2026-11-10', '2026-12-10'], PARTIAL_2026],
  ])('%s', (_name, dates, wrappedYear) => {
    expect(
      cardsOf(
        dates.map((bookingDate) => tx({ bookingDate })),
        { wrappedYear },
      )[6],
    ).toBeNull();
  });
});

describe('computeYearWrapped: card 8 net-worth change', () => {
  it('is net worth before Jan 1 vs. at the end of the range', () => {
    const netWorth = cardsOf(
      [
        tx({ bookingDate: '2025-06-01', amount: 500 }),
        tx({ amount: -200 }),
        tx({ bookingDate: '2027-01-02', amount: 100 }),
      ],
      { accounts: [account(OWN_ACCOUNT_ID, { openingBalance: 1000 })] },
    )[7];
    expect(netWorth).toEqual({ kind: 'netWorth', start: 1500, end: 1300, change: -200 });
  });

  it('counts a joint account at the user share', () => {
    const netWorth = cardsOf([tx({ accountId: JOINT_ACCOUNT_ID, amount: -400 })], {
      accounts: [
        account(JOINT_ACCOUNT_ID, { type: 'joint', ownershipShare: 0.5, openingBalance: 1000 }),
      ],
    })[7];
    expect(netWorth).toEqual({ kind: 'netWorth', start: 500, end: 300, change: -200 });
  });

  it('counts a joint-to-own withdrawal in full via the transfer link, not as shared spending', () => {
    const out = tx({ accountId: JOINT_ACCOUNT_ID, amount: -100, transferId: 1 });
    const into = tx({ amount: 100, transferId: 1 });
    const transfer: Transfer = {
      id: 1,
      fromTransactionId: out.id!,
      toTransactionId: into.id!,
      method: 'manual',
      confidence: 'manual',
      linkedAt: '2026-06-15',
    };
    const netWorth = cardsOf([out, into], {
      transfersByTransactionId: new Map([
        [out.id!, transfer],
        [into.id!, transfer],
      ]),
    })[7];
    expect(netWorth?.change).toBe(0);
  });

  it('ends at today in the partial edition', () => {
    const netWorth = cardsOf(
      [tx({ amount: -100 }), tx({ bookingDate: '2026-12-28', amount: -50 })],
      {
        wrappedYear: PARTIAL_2026,
      },
    )[7];
    expect(netWorth?.end).toBe(-100);
  });

  it('is hidden without accounts', () => {
    expect(cardsOf([tx()], { accounts: [] })[7]).toBeNull();
  });
});

describe('computeYearWrapped: card 9 loan principal paid', () => {
  const loan: Loan = {
    id: 1,
    name: 'Car',
    loanType: 'auto',
    principal: 10_000,
    interestRate: 0,
    termMonths: 60,
    startDate: '2025-01-01',
    categoryId: LOAN_CATEGORY,
    archived: false,
    sortOrder: 0,
  };
  const payment = (bookingDate: string): Transaction =>
    tx({ bookingDate, amount: -1000, categoryId: LOAN_CATEGORY });

  it('is the principal paid off during the year', () => {
    const cards = cardsOf([payment('2025-06-01'), payment('2026-03-01'), payment('2026-09-01')], {
      loans: [loan],
    });
    expect(cards[8]).toEqual({ kind: 'loanPrincipal', principalPaid: 2000, loanCount: 1 });
  });

  it.each<[string, Loan[], Transaction[]]>([
    ['is hidden when no loan has a payment in the year', [loan], [payment('2025-06-01'), tx()]],
    ['is hidden without loans', [], [tx()]],
  ])('%s', (_name, loans, transactions) => {
    expect(cardsOf(transactions, { loans })[8]).toBeNull();
  });
});
