import type { WrappedCards, WrappedYear } from '@/core/stats';
import {
  formatCurrency,
  formatDate,
  formatDateSpelled,
  formatMonthName,
  formatPercent,
} from '@/shared/utils';

/** One figure on a card. `amount` marks a money figure — the only kind privacy mode blurs (spec §7). */
export type WrappedFigure = { label: string; value: string; amount: boolean };

/** A card ready to render: copy and pre-formatted figures, nothing left to derive in the template. */
export type WrappedCardVm = { kind: string; title: string; copy: string; figures: WrappedFigure[] };

type WrappedCard = NonNullable<WrappedCards[number]>;
type CardOf<K extends WrappedCard['kind']> = Extract<WrappedCard, { kind: K }>;

type CardSpec<K extends WrappedCard['kind']> = {
  title: string;
  /** 2–3 per card, picked by `year % length` (spec §1). A name is only ever interpolated, never branched on. */
  templates: ((card: CardOf<K>, year: number) => string)[];
  figures: (card: CardOf<K>, wrappedYear: WrappedYear) => WrappedFigure[];
};

const money = (label: string, value: number): WrappedFigure => ({
  label,
  value: formatCurrency(value),
  amount: true,
});
const plain = (label: string, value: string): WrappedFigure => ({ label, value, amount: false });
const delta = (value: number | null): string =>
  value === null ? '—' : formatPercent(value, 'signed');
const monthName = (month: string): string => formatMonthName(Number(month.slice(5, 7)));

const CARD_SPECS: { [K in WrappedCard['kind']]: CardSpec<K> } = {
  intro: {
    title: 'Your year',
    templates: [
      (card, year) =>
        `${card.transactionCount} transactions went into ${year}. Let's see what they add up to.`,
      (card, year) =>
        `${year}, in ${card.transactionCount} transactions. Here's the highlight reel.`,
      (card) => `You logged ${card.transactionCount} transactions. Someone kept busy.`,
    ],
    figures: (card) => [plain('Transactions', String(card.transactionCount))],
  },
  money: {
    title: 'Money in vs. out',
    templates: [
      () => "Money came in, money went out. Here's how it balanced.",
      () => 'The big picture: what arrived and what left.',
    ],
    figures: ({ stats }) => [
      money('Income', stats.income),
      money('Expenses', stats.expense),
      money('Net', stats.net),
      plain('Savings rate', stats.savingsRate === null ? '—' : formatPercent(stats.savingsRate)),
    ],
  },
  vsLastYear: {
    title: 'vs. last year',
    templates: [
      (_card, year) => `${year} against the same stretch of ${year - 1}.`,
      (_card, year) => `${year} vs. ${year - 1}: the rematch.`,
    ],
    figures: (card) => [
      plain('Income', delta(card.incomeDelta)),
      plain('Expenses', delta(card.expenseDelta)),
      plain('Savings rate (points)', delta(card.savingsRateDelta)),
    ],
  },
  topCategories: {
    title: 'Top categories',
    templates: [
      (card) => `Where most of it went: ${card.categories.map((c) => c.category.name).join(', ')}.`,
      () => 'Your biggest spending categories, and their slice of the pie.',
    ],
    figures: (card) =>
      card.categories.map(({ category, share }, index) =>
        plain(`#${index + 1} ${category.name}`, formatPercent(share)),
      ),
  },
  biggestExpense: {
    title: 'Biggest expense',
    templates: [
      () => 'One payment stood out above the rest.',
      () => 'The single biggest thing you paid for.',
      () => 'Someone had a big moment.',
    ],
    figures: ({ transaction, amount }) => [
      money('Your share', amount),
      plain('Paid to', transaction.counterpartyName ?? transaction.rawDescription),
      plain('On', formatDate(transaction.bookingDate)),
    ],
  },
  topMerchant: {
    title: 'Top merchant',
    templates: [
      (card) => `Your most-paid counterparty: ${card.name}.`,
      (card) => `${card.name} saw you ${card.paymentCount} times.`,
    ],
    figures: (card) => [
      plain('Merchant', card.name),
      money('Total paid', card.total),
      plain('Payments', String(card.paymentCount)),
    ],
  },
  months: {
    title: 'Busiest and quietest month',
    templates: [
      () => 'Your spending had its seasons.',
      () => 'Some months were busier than others.',
    ],
    figures: ({ busiest, quietest }) => [
      plain('Busiest', monthName(busiest.month)),
      money(`Spent in ${monthName(busiest.month)}`, busiest.total),
      plain('Quietest', monthName(quietest.month)),
      money(`Spent in ${monthName(quietest.month)}`, quietest.total),
    ],
  },
  netWorth: {
    title: 'Net-worth change',
    templates: [
      () => 'Net worth, first day versus last.',
      () => 'Where you started the year, and where you are now.',
    ],
    figures: (card, { from, to }) => [
      money(`On ${formatDateSpelled(from)}`, card.start),
      money(`On ${formatDateSpelled(to)}`, card.end),
      money('Change', card.change),
    ],
  },
  loanPrincipal: {
    title: 'Loan principal paid',
    templates: [
      () => 'Every payment chipped away at what you owe.',
      () => 'Your loans got a little lighter.',
    ],
    figures: (card) => [
      money('Principal paid', card.principalPaid),
      plain('Loans', String(card.loanCount)),
    ],
  },
};

const toVm = <K extends WrappedCard['kind']>(
  card: CardOf<K>,
  wrappedYear: WrappedYear,
): WrappedCardVm => {
  const spec = CARD_SPECS[card.kind] as CardSpec<K>;
  return {
    kind: card.kind,
    title: spec.title,
    copy: spec.templates[wrappedYear.year % spec.templates.length](card, wrappedYear.year),
    figures: spec.figures(card, wrappedYear),
  };
};

/** The visible cards in spec §5 order — hidden (`null`) ones are dropped, so the stepper never lands on them. */
export const wrappedCardVms = (cards: WrappedCards, wrappedYear: WrappedYear): WrappedCardVm[] =>
  cards.flatMap((card) => (card ? [toVm(card, wrappedYear)] : []));
