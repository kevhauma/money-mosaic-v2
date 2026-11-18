import { accountBalance, transactionTotalsByAccount } from './balance';

describe('balance rule (TICKET-SOLID-09)', () => {
  const rows = [
    { accountId: 1, bookingDate: '2026-01-10', amount: 100 },
    { accountId: 1, bookingDate: '2026-02-10', amount: -40 },
    { accountId: 2, bookingDate: '2026-01-05', amount: 7 },
  ];

  it('adds the transaction total to the opening balance', () => {
    expect(accountBalance(1000, -250.5)).toBe(749.5);
  });

  it('totals every row per account, or only rows booked on or before upTo', () => {
    expect(transactionTotalsByAccount(rows, '2026-01-31').get(1)).toBe(100);
    expect(transactionTotalsByAccount(rows).get(1)).toBe(60);
    expect(transactionTotalsByAccount(rows).get(2)).toBe(7);
  });

  it('includes the upTo day itself', () => {
    expect(transactionTotalsByAccount(rows, '2026-02-10').get(1)).toBe(60);
  });

  it('counts a nullified row — a balance is the bank figure', () => {
    const withNullified = [
      ...rows,
      { accountId: 1, bookingDate: '2026-02-11', amount: -10, nullified: true },
    ];

    expect(transactionTotalsByAccount(withNullified).get(1)).toBe(50);
  });
});
