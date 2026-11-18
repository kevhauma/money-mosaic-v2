import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import {
  CategoriesRepository,
  LoansRepository,
  TransactionsRepository,
  type Loan,
  type Transaction,
} from '@/core/data-access';
import { ApiError, ServerUnreachableError } from '@/core/server-status';
import { TransactionsStore } from '@/core/state';
import { LoansStore } from '../../loans.store';
import { LoanFormComponent } from '../loan-form/loan-form.component';
import { LoansOverviewComponent } from './loans-overview.component';

const loansRepository = {
  getAll: vi.fn().mockResolvedValue([]),
  add: vi.fn().mockResolvedValue(9),
  update: vi.fn().mockResolvedValue(1),
  remove: vi.fn().mockResolvedValue(undefined),
};
const transactionsRepository = { getAll: vi.fn().mockResolvedValue([]) };

/** Mounts `/loans` without waiting for either store — the repositories answer however they're set up. */
const mount = async (): Promise<ComponentFixture<LoansOverviewComponent>> => {
  await TestBed.configureTestingModule({
    imports: [LoansOverviewComponent],
    providers: [
      provideRouter([]),
      { provide: LoansRepository, useValue: loansRepository },
      { provide: TransactionsRepository, useValue: transactionsRepository },
      { provide: CategoriesRepository, useValue: { getAll: vi.fn().mockResolvedValue([]) } },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(LoansOverviewComponent);
  fixture.detectChanges();
  return fixture;
};

const createFixture = async (
  initialLoans: Loan[] = [],
  transactions: Transaction[] = [],
): Promise<ComponentFixture<LoansOverviewComponent>> => {
  vi.clearAllMocks();
  loansRepository.getAll.mockResolvedValue(initialLoans);
  transactionsRepository.getAll.mockResolvedValue(transactions);
  const fixture = await mount();
  await Promise.all([
    TestBed.inject(LoansStore).hydrate(),
    TestBed.inject(TransactionsStore).hydrate(),
  ]);
  fixture.detectChanges();
  return fixture;
};

const tryAgainButton = (host: HTMLElement): HTMLButtonElement | undefined =>
  [...host.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Try again');

const loan = (overrides: Partial<Loan> = {}): Loan => ({
  id: 1,
  name: 'Car loan',
  loanType: 'auto',
  principal: 20000,
  interestRate: 4.5,
  termMonths: 60,
  startDate: '2024-01-01',
  categoryId: 1,
  archived: false,
  sortOrder: 0,
  ...overrides,
});

describe('LoansOverviewComponent (TICKET-LOAN-02)', () => {
  it('renders a page header titled "Loans"', async () => {
    const fixture = await createFixture();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('mm-page-header')?.textContent).toContain('Loans');
  });

  it('renders a present-tense empty state when there are no loans yet (TICKET-LOAN-18)', async () => {
    const fixture = await createFixture();
    const emptyState = (fixture.nativeElement as HTMLElement).querySelector('mm-empty-state');

    expect(emptyState?.textContent).toContain('No loans tracked yet');
    expect(emptyState?.textContent).not.toMatch(/on its way|will appear/);
  });

  it("opens the add-loan form from the empty state's own button (TICKET-LOAN-18)", async () => {
    const fixture = await createFixture();
    const host = fixture.nativeElement as HTMLElement;

    host.querySelector<HTMLButtonElement>('mm-empty-state button')?.click();
    fixture.detectChanges();

    expect(host.querySelector('mm-empty-state button')?.textContent).toContain('Add loan');
    expect(fixture.componentInstance['editingLoan']()).toBeNull();
    expect(fixture.componentInstance['formOpen']()).toBe(true);
  });
});

describe('LoansOverviewComponent: add-loan wiring (TICKET-LOAN-03)', () => {
  it('opens the loan form in create mode from the "Add loan" button', async () => {
    const fixture = await createFixture();
    const host = fixture.nativeElement as HTMLElement;
    const button = [...host.querySelectorAll('button')].find((element) =>
      element.textContent?.includes('Add loan'),
    );

    button?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance['editingLoan']()).toBeNull();
    expect(fixture.componentInstance['formOpen']()).toBe(true);
  });

  it('delegates a new loan to LoansStore.addLoan, never the API directly', async () => {
    const fixture = await createFixture();

    await fixture.componentInstance['saveLoan']({
      name: 'Car loan',
      loanType: 'auto',
      principal: 20000,
      interestRate: 4.5,
      termMonths: 60,
      startDate: '2024-01-01',
      categoryId: 1,
    });

    expect(loansRepository.add).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Car loan', archived: false }),
    );
  });
});

describe('LoansOverviewComponent: the add dialog closes only on success (TICKET-NG-13)', () => {
  afterEach(() => {
    loansRepository.add.mockResolvedValue(9);
  });

  /** Opens "Add loan" (the header's, or the one in `from`), fills the real form with a valid loan and submits it. */
  const addLoanThroughDialog = async (
    fixture: ComponentFixture<LoansOverviewComponent>,
    from = 'mm-page-header',
  ): Promise<void> => {
    const host = fixture.nativeElement as HTMLElement;
    [...host.querySelectorAll<HTMLButtonElement>(`${from} button`)]
      .find((element) => element.textContent?.includes('Add loan'))
      ?.click();
    fixture.detectChanges();
    await fixture.whenStable();
    const form = fixture.debugElement.query(By.directive(LoanFormComponent))
      .componentInstance as LoanFormComponent;
    form['form'].setValue({
      name: 'Car loan',
      loanType: 'auto',
      principal: '20000',
      interestRate: '4.5',
      termMonths: '60',
      startDate: '2024-01-01',
      categoryId: '1',
    });
    await form['submit']();
    fixture.detectChanges();
  };

  it("keeps the dialog open with the server's message, and lists no loan, when the add is refused", async () => {
    const fixture = await createFixture();
    loansRepository.add.mockRejectedValue(new ApiError('Principal must be positive', 400));

    await addLoanThroughDialog(fixture);

    expect(fixture.componentInstance['formOpen']()).toBe(true);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('app-loan-form')?.textContent,
    ).toContain('Principal must be positive');
    expect(TestBed.inject(LoansStore).loans()).toEqual([]);
  });

  it('closes the dialog and lists the loan when the add succeeds', async () => {
    const fixture = await createFixture();

    await addLoanThroughDialog(fixture);

    expect(fixture.componentInstance['formOpen']()).toBe(false);
    expect(TestBed.inject(LoansStore).loans()).toEqual([
      expect.objectContaining({ id: 9, name: 'Car loan' }),
    ]);
  });

  it("replaces the empty state with the loan's card when added from the empty state (TICKET-LOAN-18)", async () => {
    const fixture = await createFixture();
    const host = fixture.nativeElement as HTMLElement;

    await addLoanThroughDialog(fixture, 'mm-empty-state');

    expect(loansRepository.add).toHaveBeenCalledTimes(1);
    expect(host.querySelector('mm-empty-state')).toBeNull();
    expect(host.querySelectorAll('app-loan-card').length).toBe(1);
  });
});

describe('LoansOverviewComponent: overview cards (TICKET-LOAN-06)', () => {
  it('renders one card per active loan, excluding archived ones', async () => {
    const fixture = await createFixture([
      loan({ id: 1, name: 'Car loan', archived: false }),
      loan({ id: 2, name: 'Paid-off loan', archived: true }),
    ]);
    const host = fixture.nativeElement as HTMLElement;

    const cards = host.querySelectorAll('app-loan-card');
    expect(cards.length).toBe(1);
    expect(host.textContent).toContain('Car loan');
    expect(host.textContent).not.toContain('Paid-off loan');
  });

  it('renders a mortgage-type and an auto-type loan with the same card component, badges only differing by text', async () => {
    const fixture = await createFixture([
      loan({ id: 1, name: 'Home mortgage', loanType: 'mortgage', categoryId: 1 }),
      loan({ id: 2, name: 'Car loan', loanType: 'auto', categoryId: 2 }),
    ]);
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelectorAll('app-loan-card').length).toBe(2);
    expect(host.textContent).toContain('Mortgage');
    expect(host.textContent).toContain('Auto');
  });

  it('a loan with categorised payments shows progress while an untouched one stays at 0%', async () => {
    const fixture = await createFixture(
      [
        loan({ id: 1, name: 'Home mortgage', categoryId: 1, principal: 1000, interestRate: 0 }),
        loan({ id: 2, name: 'Car loan', categoryId: 2, principal: 1000, interestRate: 0 }),
      ],
      [
        {
          id: 1,
          accountId: 1,
          categoryId: 1,
          bookingDate: '2024-02-01',
          amount: -100,
          currency: 'EUR',
          rawDescription: 'Mortgage payment',
          fingerprint: 'fp-1',
          createdAt: '2024-02-01T00:00:00.000Z',
        },
      ],
    );

    const paidCard = fixture.componentInstance['loanCards']().find((vm) => vm.loan.id === 1);
    const untouchedCard = fixture.componentInstance['loanCards']().find((vm) => vm.loan.id === 2);

    expect(paidCard?.percentPaidOff).toBeGreaterThan(0);
    expect(untouchedCard?.percentPaidOff).toBe(0);
  });
});

describe('LoansOverviewComponent waits for its stores (TICKET-LOAN-19)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    loansRepository.getAll.mockResolvedValue([loan()]);
    transactionsRepository.getAll.mockResolvedValue([]);
  });

  it('shows a skeleton, not the empty state, while loans are loading', async () => {
    loansRepository.getAll.mockReturnValue(new Promise<Loan[]>(() => undefined));
    const fixture = await mount();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('mm-hydration-boundary > mm-loading-skeleton')).not.toBeNull();
    expect(host.querySelector('mm-empty-state')).toBeNull();
    // The header's action stays usable while the page loads.
    expect(host.textContent).toContain('Add loan');
  });

  it('shows no card (so no "0% paid off" or schedule badge) while transactions are loading', async () => {
    transactionsRepository.getAll.mockReturnValue(new Promise<Transaction[]>(() => undefined));
    const fixture = await mount();
    await TestBed.inject(LoansStore).hydrate();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('app-loan-card')).toBeNull();
    expect(host.querySelector('mm-hydration-boundary > mm-loading-skeleton')).not.toBeNull();
  });

  it('reports a failed transactions read with Try again, which re-reads only that store', async () => {
    transactionsRepository.getAll.mockRejectedValue(new ServerUnreachableError());
    const fixture = await mount();
    const transactionsStore = TestBed.inject(TransactionsStore);
    await transactionsStore.hydrate().catch(() => undefined);
    await TestBed.inject(LoansStore).hydrate();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.textContent).toContain('Cannot reach the server');
    expect(host.querySelector('mm-empty-state')).toBeNull();
    expect(host.querySelector('app-loan-card')).toBeNull();

    transactionsRepository.getAll.mockResolvedValue([]);
    tryAgainButton(host)!.click();
    await transactionsStore.hydrate();
    fixture.detectChanges();

    expect(transactionsRepository.getAll).toHaveBeenCalledTimes(2);
    expect(loansRepository.getAll).toHaveBeenCalledTimes(1);
    expect(host.querySelectorAll('app-loan-card').length).toBe(1);
  });

  it('reports a failed loans read with Try again instead of the empty state', async () => {
    loansRepository.getAll.mockRejectedValue(new ServerUnreachableError());
    const fixture = await mount();
    await TestBed.inject(LoansStore)
      .hydrate()
      .catch(() => undefined);
    await TestBed.inject(TransactionsStore).hydrate();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.textContent).toContain('Cannot reach the server');
    expect(host.querySelector('mm-empty-state')).toBeNull();
    expect(tryAgainButton(host)).toBeDefined();
  });
});
