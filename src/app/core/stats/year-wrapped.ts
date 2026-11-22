import type { Account, Category, Loan, Transaction, Transfer } from '@/core/data-access';
import { computeActualBalanceSeries } from '@/core/loans';
import { computeCategoryBreakdown } from './category-breakdown';
import { classifyForStats } from './classify-for-stats';
import {
  reimbursedTransferLegIds,
  resolveContribution,
  type JointLegContext,
} from './classify-joint-leg';
import { computePeriodStats, type PeriodStats } from './period-stats';
import { normalizeText } from './recurring-payments';
import { percentDelta, shiftRangeByYears } from './year-over-year';

/** The year being wrapped (spec §2): `partial` is the December edition, running up to today. */
export type WrappedYear = { year: number; from: string; to: string; partial: boolean };

/**
 * December wraps the current year up to `today`; every other month wraps the previous calendar
 * year (spec §2). Calendar years only — `fiscalYearStartMonth` is deliberately ignored.
 */
export const wrappedYearFor = (today: string): WrappedYear => {
  const year = Number(today.slice(0, 4));
  return today.slice(5, 7) === '12'
    ? { year, from: `${year}-01-01`, to: today, partial: true }
    : { year: year - 1, from: `${year - 1}-01-01`, to: `${year - 1}-12-31`, partial: false };
};

/** The current banner edition's first day — Dec 1 in December, Jan 1 in Jan/Feb — or `null` outside the window. */
const bannerEditionStart = (today: string): string | null => {
  const month = today.slice(5, 7);
  if (month === '12') return `${today.slice(0, 4)}-12-01`;
  if (month === '01' || month === '02') return `${today.slice(0, 4)}-01-01`;
  return null;
};

/**
 * The Dashboard banner rule (spec §3.1): Dec 1 – end of Feb, only with data, and once per edition —
 * a December view predates Jan 1, so it never hides the January banner for the finished year.
 */
export const isWrappedBannerVisible = (
  today: string,
  wrappedLastViewed: string | undefined,
  hasData: boolean,
): boolean => {
  const editionStart = bannerEditionStart(today);
  return (
    hasData &&
    editionStart !== null &&
    (wrappedLastViewed === undefined || wrappedLastViewed < editionStart)
  );
};

export type WrappedIntroCard = {
  kind: 'intro';
  year: number;
  partial: boolean;
  /** The last day covered — today in the partial edition. */
  to: string;
  transactionCount: number;
};
export type WrappedMoneyCard = { kind: 'money'; stats: PeriodStats };
export type WrappedVsLastYearCard = {
  kind: 'vsLastYear';
  priorFrom: string;
  priorTo: string;
  prior: PeriodStats;
  /** `percentDelta` — `null` when the prior figure is zero. */
  incomeDelta: number | null;
  expenseDelta: number | null;
  /** Percentage-point difference of the two savings rates; `null` when either is undefined. */
  savingsRateDelta: number | null;
};
export type WrappedCategoryShare = { category: Category; total: number; share: number };
export type WrappedTopCategoriesCard = {
  kind: 'topCategories';
  categories: WrappedCategoryShare[];
};
export type WrappedBiggestExpenseCard = {
  kind: 'biggestExpense';
  transaction: Transaction;
  /** At the user's share — a joint row is weighted, so this can be less than `transaction.amount`. */
  amount: number;
};
export type WrappedTopMerchantCard = {
  kind: 'topMerchant';
  name: string;
  total: number;
  paymentCount: number;
};
export type WrappedMonthTotal = { month: string; total: number };
export type WrappedMonthsCard = {
  kind: 'months';
  busiest: WrappedMonthTotal;
  quietest: WrappedMonthTotal;
};
export type WrappedNetWorthCard = { kind: 'netWorth'; start: number; end: number; change: number };
export type WrappedLoanPrincipalCard = {
  kind: 'loanPrincipal';
  principalPaid: number;
  loanCount: number;
};

/** Spec §5 cards 1–9 in stepper order; `null` = hidden. The summary (card 10) is every non-null entry. */
export type WrappedCards = [
  WrappedIntroCard,
  WrappedMoneyCard,
  WrappedVsLastYearCard | null,
  WrappedTopCategoriesCard | null,
  WrappedBiggestExpenseCard | null,
  WrappedTopMerchantCard | null,
  WrappedMonthsCard | null,
  WrappedNetWorthCard | null,
  WrappedLoanPrincipalCard | null,
];

export type YearWrapped =
  | { empty: true; wrappedYear: WrappedYear }
  | {
      empty: false;
      wrappedYear: WrappedYear;
      /** The year's first booking date when it is after Jan 31 ("Based on data from …", spec §7). */
      dataFrom: string | null;
      cards: WrappedCards;
    };

export type YearWrappedInput = {
  wrappedYear: WrappedYear;
  transactions: Transaction[];
  categoriesById: Map<number, Category>;
  accounts: Account[];
  loans: Loan[];
  ownSavingsIbans: ReadonlySet<string>;
  /** Keyed by transaction id (either leg), as `JointLegContext.transfersById` — net worth needs it to tell an own-account top-up of a joint account from shared spending. */
  transfersByTransactionId: ReadonlyMap<number, Transfer>;
};

type ClassifiedExpense = { transaction: Transaction; amount: number };

type WrappedContext = YearWrappedInput & {
  inRange: Transaction[];
  expenses: ClassifiedExpense[];
  jointLegContext: JointLegContext;
};

const vsLastYearCard = (
  {
    wrappedYear: { from, to },
    transactions,
    ownSavingsIbans,
    categoriesById,
    jointLegContext,
  }: WrappedContext,
  current: PeriodStats,
): WrappedVsLastYearCard | null => {
  const priorRange = shiftRangeByYears(from, to, 1);
  if (
    !transactions.some((t) => t.bookingDate >= priorRange.from && t.bookingDate <= priorRange.to)
  ) {
    return null;
  }
  const prior = computePeriodStats(
    transactions,
    priorRange.from,
    priorRange.to,
    ownSavingsIbans,
    categoriesById,
    jointLegContext.accountsById,
  );
  return {
    kind: 'vsLastYear',
    priorFrom: priorRange.from,
    priorTo: priorRange.to,
    prior,
    incomeDelta: percentDelta(current.income, prior.income),
    expenseDelta: percentDelta(current.expense, prior.expense),
    savingsRateDelta:
      current.savingsRate !== null && prior.savingsRate !== null
        ? current.savingsRate - prior.savingsRate
        : null,
  };
};

const topCategoriesCard = ({
  wrappedYear: { from, to },
  transactions,
  categoriesById,
  ownSavingsIbans,
  jointLegContext,
}: WrappedContext): WrappedTopCategoriesCard | null => {
  const categories = computeCategoryBreakdown(
    transactions,
    categoriesById,
    from,
    to,
    ownSavingsIbans,
    jointLegContext.accountsById,
  )
    .expenseByCategory.flatMap(({ categoryId, total, share }) => {
      const category = categoryId === null ? undefined : categoriesById.get(categoryId);
      return category && total > 0 ? [{ category, total, share }] : [];
    })
    .slice(0, 3);
  return categories.length > 0 ? { kind: 'topCategories', categories } : null;
};

const biggestExpenseCard = ({ expenses }: WrappedContext): WrappedBiggestExpenseCard | null => {
  const biggest = expenses.reduce<ClassifiedExpense | null>(
    (best, expense) => (expense.amount > (best?.amount ?? 0) ? expense : best),
    null,
  );
  return biggest && { kind: 'biggestExpense', ...biggest };
};

type MerchantGroup = { name: string; latestDate: string; total: number; paymentCount: number };

/** Groups by normalised `counterpartyName` only — `rawDescription` carries references that would split one merchant (spec §5). */
const topMerchantCard = ({ expenses }: WrappedContext): WrappedTopMerchantCard | null => {
  const named = expenses.filter(({ transaction }) => normalizeText(transaction.counterpartyName));
  if (named.length === 0 || named.length * 2 < expenses.length) return null;

  const groups = new Map<string, MerchantGroup>();
  for (const { transaction, amount } of named) {
    const key = normalizeText(transaction.counterpartyName);
    const group = groups.get(key) ?? { name: '', latestDate: '', total: 0, paymentCount: 0 };
    const isLatest = transaction.bookingDate >= group.latestDate;
    groups.set(key, {
      name: isLatest ? (transaction.counterpartyName ?? '').trim() : group.name,
      latestDate: isLatest ? transaction.bookingDate : group.latestDate,
      total: group.total + amount,
      paymentCount: group.paymentCount + 1,
    });
  }
  const [{ name, total, paymentCount }] = [...groups.values()].sort((a, b) => b.total - a.total);
  return { kind: 'topMerchant', name, total, paymentCount };
};

/** Months that carry any booking, minus the unfinished current month in the partial edition (spec §5 card 7). */
const monthsCard = ({
  wrappedYear,
  inRange,
  expenses,
}: WrappedContext): WrappedMonthsCard | null => {
  const unfinished = wrappedYear.partial ? wrappedYear.to.slice(0, 7) : null;
  const totals = new Map(
    inRange
      .map((t) => t.bookingDate.slice(0, 7))
      .filter((month) => month !== unfinished)
      .map((month) => [month, 0]),
  );
  for (const { transaction, amount } of expenses) {
    const month = transaction.bookingDate.slice(0, 7);
    const total = totals.get(month);
    if (total !== undefined) totals.set(month, total + amount);
  }
  if (totals.size < 2) return null;

  const months = [...totals]
    .map(([month, total]) => ({ month, total }))
    .sort((a, b) => b.total - a.total || a.month.localeCompare(b.month));
  return { kind: 'months', busiest: months[0], quietest: months[months.length - 1] };
};

/**
 * Net worth as `AccountsStore.netWorthContributionById` sums it — a joint account's opening balance
 * and legs at the user's share via `resolveContribution` — restricted to rows `isCounted` admits.
 * Not `computeAccountBalanceHistory`, which is the raw bank balance (TICKET-ACC-07).
 */
const netWorthWhere = (
  { accounts, transactions, jointLegContext }: WrappedContext,
  isCounted: (bookingDate: string) => boolean,
): number => {
  const suppressed = reimbursedTransferLegIds(transactions, jointLegContext.transfersById);
  const opening = accounts.reduce(
    (sum, account) =>
      sum + account.openingBalance * (account.type === 'joint' ? (account.ownershipShare ?? 1) : 1),
    0,
  );
  return transactions.reduce((sum, transaction) => {
    const account = jointLegContext.accountsById.get(transaction.accountId);
    return account && isCounted(transaction.bookingDate)
      ? sum + resolveContribution(transaction, account, jointLegContext, suppressed).weight
      : sum;
  }, opening);
};

const netWorthCard = (context: WrappedContext): WrappedNetWorthCard | null => {
  if (context.accounts.length === 0) return null;
  const { from, to } = context.wrappedYear;
  const start = netWorthWhere(context, (date) => date < from);
  const end = netWorthWhere(context, (date) => date <= to);
  return { kind: 'netWorth', start, end, change: end - start };
};

/** Principal paid in the range: the loan's actual balance before the range minus after its last in-range payment. */
const loanPrincipalCard = ({
  wrappedYear: { from, to },
  transactions,
  loans,
}: WrappedContext): WrappedLoanPrincipalCard | null => {
  const paidPerLoan = loans.flatMap((loan) => {
    const payments = transactions.filter(
      (t) => t.categoryId === loan.categoryId && t.bookingDate <= to,
    );
    if (!payments.some((t) => t.bookingDate >= from)) return [];
    const series = computeActualBalanceSeries(loan, payments);
    const before = series.filter((point) => point.date < from).at(-1)?.balance ?? loan.principal;
    return [before - series[series.length - 1].balance];
  });
  return paidPerLoan.length > 0
    ? {
        kind: 'loanPrincipal',
        principalPaid: paidPerLoan.reduce((sum, paid) => sum + paid, 0),
        loanCount: paidPerLoan.length,
      }
    : null;
};

/**
 * The year-wrapped recap (spec §5–§7) as card view models — data, never copy. Every figure counts
 * through `classifyForStats` in `share` mode (spec §6), so it agrees with the Dashboard.
 */
export const computeYearWrapped = (input: YearWrappedInput): YearWrapped => {
  const { wrappedYear, transactions, accounts, ownSavingsIbans, categoriesById } = input;
  const { year, from, to, partial } = wrappedYear;
  const inRange = transactions.filter((t) => t.bookingDate >= from && t.bookingDate <= to);
  if (inRange.length === 0) return { empty: true, wrappedYear };

  const accountsById = new Map(accounts.map((account) => [account.id!, account]));
  const expenses = inRange.flatMap((transaction): ClassifiedExpense[] => {
    const result = classifyForStats(
      transaction,
      from,
      to,
      ownSavingsIbans,
      categoriesById,
      accountsById,
    );
    return result.kind === 'expense' ? [{ transaction, amount: result.amount }] : [];
  });
  const context: WrappedContext = {
    ...input,
    inRange,
    expenses,
    jointLegContext: {
      transactionsById: new Map(transactions.map((t) => [t.id!, t])),
      accountsById,
      transfersById: input.transfersByTransactionId,
      categoriesById,
    },
  };
  const firstDate = inRange.reduce(
    (first, t) => (t.bookingDate < first ? t.bookingDate : first),
    to,
  );
  const stats = computePeriodStats(
    transactions,
    from,
    to,
    ownSavingsIbans,
    categoriesById,
    accountsById,
  );

  return {
    empty: false,
    wrappedYear,
    dataFrom: firstDate > `${year}-01-31` ? firstDate : null,
    cards: [
      { kind: 'intro', year, partial, to, transactionCount: inRange.length },
      { kind: 'money', stats },
      vsLastYearCard(context, stats),
      topCategoriesCard(context),
      biggestExpenseCard(context),
      topMerchantCard(context),
      monthsCard(context),
      netWorthCard(context),
      loanPrincipalCard(context),
    ],
  };
};
