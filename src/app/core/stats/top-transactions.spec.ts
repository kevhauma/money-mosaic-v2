import type { Account, Category, Transaction } from '@/core/data-access';
import type { StatsMode } from './classify-for-stats';
import { computeTopTransactions, DEFAULT_TOP_TRANSACTIONS_LIMIT } from './top-transactions';

const transaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 1,
  accountId: 1,
  bookingDate: '2026-07-15',
  amount: -50,
  currency: 'EUR',
  rawDescription: 'Groceries',
  fingerprint: 'fp',
  createdAt: '2026-07-15T00:00:00.000Z',
  ...overrides,
});

const JOINT_ACCOUNT_ID = 2;
const NEUTRAL_CATEGORY_ID = 7;

const accountsById = new Map<number, Account>([
  [
    JOINT_ACCOUNT_ID,
    {
      id: JOINT_ACCOUNT_ID,
      name: 'Joint',
      type: 'joint',
      currency: 'EUR',
      openingBalance: 0,
      openingBalanceDate: '2026-01-01',
      color: '#000000',
      icon: 'users',
      archived: false,
      ownershipShare: 0.5,
    },
  ],
]);

const categoriesById = new Map<number, Category>([
  [
    NEUTRAL_CATEGORY_ID,
    {
      id: NEUTRAL_CATEGORY_ID,
      name: 'Reimbursable',
      kind: 'neutral',
      color: '#000000',
      icon: 'scale',
      archived: false,
      isSystem: false,
    },
  ],
]);

const top = (
  transactions: Transaction[],
  {
    ownSavingsIbans = new Set<string>(),
    limit,
    mode,
  }: { ownSavingsIbans?: ReadonlySet<string>; limit?: number; mode?: StatsMode } = {},
) =>
  computeTopTransactions(
    transactions,
    '2026-07-01',
    '2026-07-31',
    ownSavingsIbans,
    categoriesById,
    accountsById,
    limit,
    mode,
  );

const ids = (entries: ReturnType<typeof top>) => entries.map(({ transaction }) => transaction.id);

describe('computeTopTransactions', () => {
  it('sorts by amount descending', () => {
    const transactions = [
      transaction({ id: 1, amount: -30 }),
      transaction({ id: 2, amount: -800 }),
      transaction({ id: 3, amount: -100 }),
    ];

    expect(ids(top(transactions))).toEqual([2, 3, 1]);
  });

  it('breaks ties on equal amount by booking date descending (most recent first)', () => {
    const transactions = [
      transaction({ id: 1, amount: -100, bookingDate: '2026-07-05' }),
      transaction({ id: 2, amount: -100, bookingDate: '2026-07-20' }),
      transaction({ id: 3, amount: -100, bookingDate: '2026-07-12' }),
    ];

    expect(ids(top(transactions))).toEqual([2, 3, 1]);
  });

  it('excludes income (positive amount) transactions', () => {
    const transactions = [
      transaction({ id: 1, amount: 2000 }),
      transaction({ id: 2, amount: -50 }),
    ];

    expect(ids(top(transactions))).toEqual([2]);
  });

  it('excludes a zero-amount transaction', () => {
    expect(top([transaction({ id: 1, amount: 0 })])).toEqual([]);
  });

  it('excludes transfer-linked transactions', () => {
    expect(top([transaction({ id: 1, amount: -500, transferId: 9 })])).toEqual([]);
  });

  it('excludes movements to an own savings account', () => {
    const transactions = [
      transaction({ id: 1, amount: -500, counterpartyIban: 'BE00SAVINGS' }),
      transaction({ id: 2, amount: -20, counterpartyIban: 'BE00SHOP' }),
    ];

    expect(ids(top(transactions, { ownSavingsIbans: new Set(['BE00SAVINGS']) }))).toEqual([2]);
  });

  it('excludes transactions outside the date range', () => {
    expect(top([transaction({ id: 1, amount: -500, bookingDate: '2026-06-01' })])).toEqual([]);
  });

  it('defaults to the top 5 when no limit is given', () => {
    const transactions = Array.from({ length: 8 }, (_, i) =>
      transaction({ id: i + 1, amount: -(i + 1) * 10 }),
    );

    const result = top(transactions);

    expect(result).toHaveLength(DEFAULT_TOP_TRANSACTIONS_LIMIT);
    expect(ids(result)).toEqual([8, 7, 6, 5, 4]);
  });

  it('respects a custom limit', () => {
    const transactions = [
      transaction({ id: 1, amount: -100 }),
      transaction({ id: 2, amount: -90 }),
      transaction({ id: 3, amount: -80 }),
    ];

    expect(ids(top(transactions, { limit: 2 }))).toEqual([1, 2]);
  });

  it("ranks a joint expense at the user's share under 'share' (TICKET-STAT-55)", () => {
    const transactions = [
      transaction({ id: 1, accountId: JOINT_ACCOUNT_ID, amount: -1000 }),
      transaction({ id: 2, amount: -700 }),
    ];

    expect(top(transactions)).toEqual([
      { transaction: transactions[1], amount: 700 },
      { transaction: transactions[0], amount: 500 },
    ]);
  });

  it("ranks a joint expense at its full booked amount under 'raw'", () => {
    const transactions = [
      transaction({ id: 1, accountId: JOINT_ACCOUNT_ID, amount: -1000 }),
      transaction({ id: 2, amount: -700 }),
    ];

    expect(top(transactions, { mode: 'raw' })).toEqual([
      { transaction: transactions[0], amount: 1000 },
      { transaction: transactions[1], amount: 700 },
    ]);
  });

  it("never lists a nullified row, in any mode, 'cashflow' included (TICKET-STAT-54)", () => {
    const transactions = [
      transaction({ id: 1, amount: -900, nullified: true }),
      transaction({ id: 2, amount: -20 }),
    ];

    for (const mode of ['share', 'raw', 'cashflow'] as const) {
      expect(ids(top(transactions, { mode }))).toEqual([2]);
    }
  });

  it('never lists a neutral-category row on the Dashboard', () => {
    const transactions = [
      transaction({ id: 1, amount: -900, categoryId: NEUTRAL_CATEGORY_ID }),
      transaction({ id: 2, amount: -20 }),
    ];

    expect(ids(top(transactions))).toEqual([2]);
    expect(ids(top(transactions, { mode: 'raw' }))).toEqual([2]);
  });

  it("keeps transfer legs, savings movements and the full joint amount under 'cashflow' (TICKET-ACC-14)", () => {
    const savingsIban = 'BE68539007547034';
    const transactions = [
      transaction({ id: 1, amount: -30 }),
      transaction({ id: 2, amount: -1200, transferId: 9 }),
      transaction({ id: 3, amount: -500, counterpartyIban: savingsIban }),
      transaction({ id: 4, accountId: JOINT_ACCOUNT_ID, amount: -100 }),
    ];
    const ownSavingsIbans = new Set([savingsIban]);

    expect(ids(top(transactions, { ownSavingsIbans }))).toEqual([4, 1]);
    expect(top(transactions, { ownSavingsIbans, mode: 'cashflow' })).toEqual([
      { transaction: transactions[1], amount: 1200 },
      { transaction: transactions[2], amount: 500 },
      { transaction: transactions[3], amount: 100 },
      { transaction: transactions[0], amount: 30 },
    ]);
  });
});
