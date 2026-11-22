import type { Transaction } from '@/core/data-access';
import type { WrappedCards, WrappedYear } from '@/core/stats';
import { withCleanFormatSettings } from '@/shared/utils/format-settings.testing';
import { wrappedCardVms } from './wrapped-card-vm';

const stats = { income: 3000, expense: 2000, savings: 500, net: 1000, savingsRate: 0.25 };
const transaction: Transaction = {
  id: 1,
  accountId: 1,
  bookingDate: '2025-05-02',
  amount: -900,
  currency: 'EUR',
  rawDescription: 'SEPA 123 NEW SOFA',
  counterpartyName: 'Sofa Shop',
  fingerprint: 'fp-1',
  createdAt: '2025-05-02T00:00:00.000Z',
};

const allCards = (): WrappedCards => [
  { kind: 'intro', year: 2025, partial: false, to: '2025-12-31', transactionCount: 412 },
  { kind: 'money', stats },
  {
    kind: 'vsLastYear',
    priorFrom: '2024-01-01',
    priorTo: '2024-12-31',
    prior: stats,
    incomeDelta: 0.1,
    expenseDelta: -0.05,
    savingsRateDelta: null,
  },
  {
    kind: 'topCategories',
    categories: [
      {
        category: {
          id: 1,
          name: 'Groceries',
          kind: 'expense',
          color: '#22c55e',
          icon: 'cart',
          archived: false,
          isSystem: false,
        },
        total: 800,
        share: 0.4,
      },
    ],
  },
  { kind: 'biggestExpense', transaction, amount: 450 },
  { kind: 'topMerchant', name: 'Sofa Shop', total: 950, paymentCount: 3 },
  {
    kind: 'months',
    busiest: { month: '2025-05', total: 1200 },
    quietest: { month: '2025-02', total: 100 },
  },
  { kind: 'netWorth', start: 10000, end: 12000, change: 2000 },
  { kind: 'loanPrincipal', principalPaid: 3600, loanCount: 1 },
];

const year = (value: number): WrappedYear => ({
  year: value,
  from: `${value}-01-01`,
  to: `${value}-12-31`,
  partial: false,
});

describe('wrappedCardVms (TICKET-WRAP-02)', () => {
  withCleanFormatSettings();

  it('keeps spec §5 order and drops hidden (null) cards, so the stepper never lands on them', () => {
    const cards = allCards();
    cards[2] = null;
    cards[5] = null;
    cards[8] = null;

    expect(wrappedCardVms(cards, year(2025)).map((card) => card.kind)).toEqual([
      'intro',
      'money',
      'topCategories',
      'biggestExpense',
      'months',
      'netWorth',
    ]);
  });

  it('picks the same copy for the same year, and varies it across years', () => {
    const copyFor = (value: number): string[] =>
      wrappedCardVms(allCards(), year(value)).map((card) => card.copy.replace(/\d{4}/g, 'YYYY'));

    expect(copyFor(2025)).toEqual(copyFor(2025));
    // Six apart is a multiple of both template counts (2 and 3), so it lands on the same template.
    expect(copyFor(2031)).toEqual(copyFor(2025));
    expect(copyFor(2026)).not.toEqual(copyFor(2025));
  });

  it('cycles every card through 2–3 distinct templates', () => {
    const copies = [2024, 2025, 2026, 2027, 2028, 2029].map((value) =>
      wrappedCardVms(allCards(), year(value)).map((card) => card.copy.replace(/\d{4}/g, 'YYYY')),
    );

    for (let index = 0; index < copies[0].length; index++) {
      const distinct = new Set(copies.map((perYear) => perYear[index]));
      expect(distinct.size).toBeGreaterThanOrEqual(2);
      expect(distinct.size).toBeLessThanOrEqual(3);
    }
  });

  it('interpolates names as values — the copy reads the same whatever the name says', () => {
    const renamed = allCards();
    renamed[5] = { kind: 'topMerchant', name: 'Hospital', total: 950, paymentCount: 3 };

    const original = wrappedCardVms(allCards(), year(2025))[5].copy;
    const withHospital = wrappedCardVms(renamed, year(2025))[5].copy;

    expect(withHospital).toBe(original.replace('Sofa Shop', 'Hospital'));
  });

  it('marks money figures as amounts, and leaves percentages, ranks, counts and names unmarked', () => {
    const figures = wrappedCardVms(allCards(), year(2025)).flatMap((card) => card.figures);
    const amounts = figures.filter((figure) => figure.amount).map((figure) => figure.label);
    const plain = figures.filter((figure) => !figure.amount).map((figure) => figure.label);

    expect(amounts).toEqual([
      'Income',
      'Expenses',
      'Net',
      'Your share',
      'Total paid',
      'Spent in May',
      'Spent in February',
      'On 1 Jan 2025',
      'On 31 Dec 2025',
      'Change',
      'Principal paid',
    ]);
    expect(plain).toEqual([
      'Transactions',
      'Savings rate',
      'Income',
      'Expenses',
      'Savings rate (points)',
      '#1 Groceries',
      'Paid to',
      'On',
      'Merchant',
      'Payments',
      'Busiest',
      'Quietest',
      'Loans',
    ]);
  });
});
