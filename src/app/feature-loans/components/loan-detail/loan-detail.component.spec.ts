import { Component, input } from '@angular/core';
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
import { AppErrorHandler, FailureNoticeService } from '@/core/failure-notice';
import { ApiError, ServerUnreachableError } from '@/core/server-status';
import { TransactionsStore } from '@/core/state';
import { LoansStore } from '../../loans.store';
import { LoanAmortizationTableComponent } from '../loan-amortization-table/loan-amortization-table.component';
import { LoanBalanceChartComponent } from '../loan-balance-chart/loan-balance-chart.component';
import { LoanCompositionChartComponent } from '../loan-composition-chart/loan-composition-chart.component';
import { LoanFormComponent } from '../loan-form/loan-form.component';
import { LoanWhatIfComponent } from '../loan-what-if/loan-what-if.component';
import { LoanDetailComponent } from './loan-detail.component';
import { provideFakeApi } from '@/core/data-access/fake-api.testing';

/**
 * Stands in for the real `<app-loan-balance-chart>` (TICKET-LOAN-07) in every test here — none of
 * them are about the chart itself (that's `loan-balance-chart.component.spec.ts`'s job), and a real
 * `NgxEchartsDirective` needs a working canvas 2D context, which jsdom doesn't provide. Mounting the
 * real directive anyway "works" for an initial render, but an *update* transition (exactly what an
 * archive/unarchive click triggers, since the chart's `loan` input changes) drives zrender's
 * animation ticker into a repaint against a canvas jsdom never gave it a context for — a real
 * `Cannot read properties of null (reading 'clearRect')`, not a false assertion to route around.
 */
@Component({ selector: 'app-loan-balance-chart', template: '' })
class LoanBalanceChartStub {
  readonly loan = input.required<Loan>();
  readonly payments = input<Transaction[]>([]);
}

/**
 * The same treatment for the schedule panel's composition chart, which is a *grandchild* here — the
 * page mounts the real `<app-loan-amortization-table>` (the tests below assert on it), so the stub
 * has to be swapped into that child's own `imports`, not this page's.
 */
@Component({ selector: 'app-loan-composition-chart', template: '' })
class LoanCompositionChartStub {
  readonly loan = input.required<Loan>();
}

/**
 * And the same for the What-if tab (TICKET-LOAN-13), which carries a chart of its own. The tests
 * here only ask *which* panel a tab shows; what the simulator computes is
 * `loan-what-if.component.spec.ts`'s job.
 */
@Component({ selector: 'app-loan-what-if', template: 'what-if panel' })
class LoanWhatIfStub {
  readonly loan = input.required<Loan>();
  readonly payments = input<Transaction[]>([]);
}

// jsdom has no ResizeObserver; keep the polyfill in case a future test here reaches the real chart.
class ResizeObserverStub {
  observe = (): void => {};
  unobserve = (): void => {};
  disconnect = (): void => {};
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

const loan = (overrides: Partial<Loan> = {}): Loan => ({
  id: 1,
  name: 'Home mortgage',
  loanType: 'mortgage',
  principal: 200000,
  interestRate: 6,
  termMonths: 360,
  startDate: '2024-01-01',
  categoryId: 1,
  archived: false,
  sortOrder: 0,
  ...overrides,
});

const loansRepository = {
  getAll: vi.fn().mockResolvedValue([]),
  add: vi.fn().mockResolvedValue(9),
  update: vi.fn().mockResolvedValue(1),
  remove: vi.fn().mockResolvedValue(undefined),
};
const transactionsRepository = { getAll: vi.fn().mockResolvedValue([]) };
const categoriesRepository = { getAll: vi.fn().mockResolvedValue([]) };

/** Mounts `/loans/:id` without waiting for either store — the repositories answer however they're set up. */
const mount = async (id: string): Promise<ComponentFixture<LoanDetailComponent>> => {
  await TestBed.configureTestingModule({
    imports: [LoanDetailComponent],
    providers: [
      ...provideFakeApi(),
      // `deleteConfirmed()` navigates to `/loans` after removal — a real route so that resolves.
      provideRouter([{ path: 'loans', children: [] }]),
      { provide: LoansRepository, useValue: loansRepository },
      { provide: TransactionsRepository, useValue: transactionsRepository },
      // The header's edit dialog mounts `app-loan-form`, whose category picker reads CategoriesStore.
      { provide: CategoriesRepository, useValue: categoriesRepository },
    ],
  })
    .overrideComponent(LoanDetailComponent, {
      remove: { imports: [LoanBalanceChartComponent, LoanWhatIfComponent] },
      add: { imports: [LoanBalanceChartStub, LoanWhatIfStub] },
    })
    .overrideComponent(LoanAmortizationTableComponent, {
      remove: { imports: [LoanCompositionChartComponent] },
      add: { imports: [LoanCompositionChartStub] },
    })
    .compileComponents();

  const fixture = TestBed.createComponent(LoanDetailComponent);
  fixture.componentRef.setInput('id', id);
  fixture.detectChanges();
  return fixture;
};

const createFixture = async (
  loans: Loan[],
  id: string,
  transactions: Transaction[] = [],
): Promise<ComponentFixture<LoanDetailComponent>> => {
  vi.clearAllMocks();
  loansRepository.getAll.mockResolvedValue(loans);
  transactionsRepository.getAll.mockResolvedValue(transactions);
  const fixture = await mount(id);
  await Promise.all([
    TestBed.inject(LoansStore).hydrate(),
    TestBed.inject(TransactionsStore).hydrate(),
  ]);
  fixture.detectChanges();
  return fixture;
};

describe('LoanDetailComponent (TICKET-LOAN-06)', () => {
  it('resolves the loan by id and shows its name in the header', async () => {
    const fixture = await createFixture([loan({ id: 1, name: 'Home mortgage' })], '1');
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('mm-page-header')?.textContent).toContain('Home mortgage');
  });

  it('shows a "not found" state when the id matches no loan', async () => {
    const fixture = await createFixture([loan({ id: 1, name: 'Home mortgage' })], '999');
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('mm-page-header')).toBeNull();
    expect(host.textContent).toContain('Loan not found');
  });

  it('renders the ahead/behind-schedule badge and interest-saved caption (TICKET-LOAN-10)', async () => {
    const fixture = await createFixture([loan({ id: 1 })], '1');
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('mm-badge')).not.toBeNull();
    expect(host.textContent).toMatch(/ahead of schedule|behind schedule|On schedule/);
    expect(host.textContent).toMatch(/interest saved so far|extra interest so far/);
  });

  it('renders the amortization schedule table (TICKET-LOAN-08)', async () => {
    const fixture = await createFixture([loan({ id: 1 })], '1');
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('app-loan-amortization-table')).not.toBeNull();
    expect(host.textContent).toContain('Amortization schedule');
  });

  it('renders the linked payments list (TICKET-LOAN-09)', async () => {
    const fixture = await createFixture([loan({ id: 1 })], '1');
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('app-loan-payments-list')).not.toBeNull();
    expect(host.textContent).toContain('Linked payments');
  });

  it('hands the chart and the payments list the store’s paymentsById, never filtering itself (TICKET-LOAN-16)', async () => {
    const row = (id: number, amount: number): Transaction => ({
      id,
      accountId: 1,
      categoryId: 1,
      bookingDate: '2024-02-01',
      amount,
      currency: 'EUR',
      rawDescription: 'Loan payment',
      fingerprint: `fp-${id}`,
      createdAt: '2024-02-01T00:00:00.000Z',
    });
    const fixture = await createFixture([loan({ id: 1, categoryId: 1 })], '1', [
      row(1, -900),
      row(2, 15000), // a payout in the loan category — not a repayment
    ]);
    const storeList = TestBed.inject(LoansStore).paymentsById().get(1);
    const inputOf = (selector: string): Transaction[] =>
      fixture.debugElement.query(By.css(selector)).componentInstance.payments();

    expect(storeList?.map((payment) => payment.id)).toEqual([1]);
    expect(inputOf('app-loan-balance-chart')).toBe(storeList);
    expect(inputOf('app-loan-payments-list')).toBe(storeList);
  });

  it('opens with the schedule expanded and the linked payments collapsed (loan feedback)', async () => {
    const fixture = await createFixture([loan({ id: 1 })], '1');
    const host = fixture.nativeElement as HTMLElement;

    const scheduleCollapse = host.querySelector('app-loan-amortization-table .collapse');
    const paymentsCollapse = host.querySelector('app-loan-payments-list .collapse');

    expect(scheduleCollapse?.classList).toContain('collapse-open');
    expect(paymentsCollapse?.classList).not.toContain('collapse-open');
  });
});

describe('LoanDetailComponent: edit (loan feedback)', () => {
  const editButtonOf = (host: HTMLElement): HTMLButtonElement | undefined =>
    [...host.querySelectorAll('button')].find(
      (element) => element.textContent?.trim() === 'Edit',
    ) as HTMLButtonElement | undefined;

  it('offers an Edit action beside Archive and Delete, closed until clicked', async () => {
    const fixture = await createFixture([loan({ id: 1 })], '1');
    const host = fixture.nativeElement as HTMLElement;

    expect(editButtonOf(host)).toBeDefined();
    expect(fixture.componentInstance['editFormOpen']()).toBe(false);
  });

  it('opens the loan form pre-filled with this loan when Edit is clicked', async () => {
    const fixture = await createFixture([loan({ id: 1, name: 'Home mortgage' })], '1');
    const host = fixture.nativeElement as HTMLElement;

    editButtonOf(host)?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance['editFormOpen']()).toBe(true);
    const form = host.querySelector('app-loan-form');
    // "Edit loan"/"Save changes", not the add-mode copy — the form got a `loan`, not `null`.
    expect(form?.textContent).toContain('Edit loan');
    expect(form?.textContent).toContain('Save changes');
  });

  it('persists an edit through LoansStore.updateLoan, never the API directly', async () => {
    const fixture = await createFixture([loan({ id: 1 })], '1');

    await fixture.componentInstance['saveEdit']({
      name: 'Refinanced mortgage',
      loanType: 'mortgage',
      principal: 180000,
      interestRate: 3.5,
      termMonths: 300,
      startDate: '2024-01-01',
      categoryId: 1,
    });

    expect(loansRepository.update).toHaveBeenCalledWith(1, {
      name: 'Refinanced mortgage',
      loanType: 'mortgage',
      principal: 180000,
      interestRate: 3.5,
      termMonths: 300,
      startDate: '2024-01-01',
      categoryId: 1,
    });
  });
});

describe('LoanDetailComponent: a refused write is shown (TICKET-NG-13)', () => {
  afterEach(() => {
    loansRepository.update.mockResolvedValue(1);
  });

  it("keeps the edit dialog open with the server's message, and the loan unchanged, when the update is refused", async () => {
    const fixture = await createFixture([loan({ id: 1, name: 'Home mortgage' })], '1');
    loansRepository.update.mockRejectedValue(new ApiError('Principal must be positive', 400));
    fixture.componentInstance['editFormOpen'].set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const form = fixture.debugElement.query(By.directive(LoanFormComponent))
      .componentInstance as LoanFormComponent;
    form['form'].patchValue({ name: 'Refinanced mortgage' });

    await form['submit']();
    fixture.detectChanges();

    expect(fixture.componentInstance['editFormOpen']()).toBe(true);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('app-loan-form')?.textContent,
    ).toContain('Principal must be positive');
    expect(TestBed.inject(LoansStore).loans()[0].name).toBe('Home mortgage');
  });

  it('closes the edit dialog and shows the new name when the update succeeds', async () => {
    const fixture = await createFixture([loan({ id: 1, name: 'Home mortgage' })], '1');
    fixture.componentInstance['editFormOpen'].set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const form = fixture.debugElement.query(By.directive(LoanFormComponent))
      .componentInstance as LoanFormComponent;
    form['form'].patchValue({ name: 'Refinanced mortgage' });

    await form['submit']();
    fixture.detectChanges();

    expect(fixture.componentInstance['editFormOpen']()).toBe(false);
    expect(TestBed.inject(LoansStore).loans()[0].name).toBe('Refinanced mortgage');
  });

  for (const archived of [false, true]) {
    it(`leaves archived=${archived} alone and hands the 500's message to the shared notice when the toggle is refused`, async () => {
      const fixture = await createFixture([loan({ id: 1, archived })], '1');
      const failure = new ApiError('Internal Server Error', 500);
      loansRepository.update.mockRejectedValue(failure);

      // The click drops this promise, so in the app it is an unhandled rejection — which
      // `provideBrowserGlobalErrorListeners` hands to `AppErrorHandler`, as done by hand below.
      await expect(fixture.componentInstance['toggleArchive']()).rejects.toBe(failure);
      TestBed.runInInjectionContext(() => new AppErrorHandler()).handleError(failure);

      expect(TestBed.inject(LoansStore).loans()[0].archived).toBe(archived);
      expect(TestBed.inject(FailureNoticeService).message()).toBe('Internal Server Error');
    });
  }
});

describe('LoanDetailComponent: archive/unarchive/delete (TICKET-LOAN-11)', () => {
  for (const loanType of ['mortgage', 'auto'] as const) {
    it(`archives a ${loanType}-type loan through LoansStore.archiveLoan, never the API directly`, async () => {
      const fixture = await createFixture([loan({ id: 1, loanType, archived: false })], '1');
      const host = fixture.nativeElement as HTMLElement;

      const archiveButton = [...host.querySelectorAll('button')].find((element) =>
        element.textContent?.includes('Archive'),
      );
      archiveButton?.click();
      await fixture.whenStable();

      expect(loansRepository.update).toHaveBeenCalledWith(1, { archived: true });
    });

    it(`unarchives an already-archived ${loanType}-type loan through LoansStore.unarchiveLoan, never the API directly`, async () => {
      const fixture = await createFixture([loan({ id: 1, loanType, archived: true })], '1');
      const host = fixture.nativeElement as HTMLElement;

      const unarchiveButton = [...host.querySelectorAll('button')].find((element) =>
        element.textContent?.includes('Unarchive'),
      );
      unarchiveButton?.click();
      await fixture.whenStable();

      expect(loansRepository.update).toHaveBeenCalledWith(1, { archived: false });
    });
  }

  it('reads "this loan," never a type-specific word, in the delete confirmation', async () => {
    const fixture = await createFixture([loan({ id: 1, loanType: 'mortgage' })], '1');
    const host = fixture.nativeElement as HTMLElement;

    const deleteButton = [...host.querySelectorAll('button')].find((element) =>
      element.textContent?.includes('Delete'),
    );
    deleteButton?.click();
    fixture.detectChanges();

    const dialogText = host.querySelector('mm-confirm-dialog')?.textContent ?? '';
    expect(dialogText).toContain('Delete this loan?');
    expect(dialogText.toLowerCase()).not.toContain('mortgage');
  });

  for (const loanType of ['mortgage', 'auto'] as const) {
    it(`deletes only the ${loanType}-type Loan row through LoansStore.removeLoan, leaving transactions in its category untouched`, async () => {
      const linkedTransaction: Transaction = {
        id: 1,
        accountId: 1,
        categoryId: 1,
        bookingDate: '2024-02-01',
        amount: -100,
        currency: 'EUR',
        rawDescription: 'Loan payment',
        fingerprint: 'fp-1',
        createdAt: '2024-02-01T00:00:00.000Z',
      };
      const fixture = await createFixture([loan({ id: 1, loanType, categoryId: 1 })], '1', [
        linkedTransaction,
      ]);
      await TestBed.inject(TransactionsStore).hydrate({ force: true });
      const getAllCallsBeforeDelete = transactionsRepository.getAll.mock.calls.length;

      await fixture.componentInstance['deleteConfirmed']();

      expect(loansRepository.remove).toHaveBeenCalledWith(1);
      // Deleting a loan never reaches into transactions at all — no further repository
      // interaction, and the category's transaction is still exactly there afterwards.
      expect(transactionsRepository.getAll.mock.calls.length).toBe(getAllCallsBeforeDelete);
      expect(TestBed.inject(TransactionsStore).transactions()).toEqual([linkedTransaction]);
    });
  }
});

describe('LoanDetailComponent tabs (TICKET-LOAN-13)', () => {
  const tabLabels = (host: HTMLElement): string[] =>
    [...host.querySelectorAll('mm-tabs [role="tab"], mm-tabs a, mm-tabs button')].map((tab) =>
      (tab.textContent ?? '').trim(),
    );

  const clickTab = async (
    fixture: ComponentFixture<LoanDetailComponent>,
    label: string,
  ): Promise<void> => {
    const host = fixture.nativeElement as HTMLElement;
    const tab = [...host.querySelectorAll('mm-tabs *')].find(
      (element) => (element.textContent ?? '').trim() === label && element.children.length === 0,
    );
    (tab as HTMLElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  it('renders an Overview and a What-if tab, opening on Overview', async () => {
    const fixture = await createFixture([loan({ id: 1 })], '1');
    const host = fixture.nativeElement as HTMLElement;

    expect(tabLabels(host)).toEqual(expect.arrayContaining(['Overview', 'What-if']));
    expect(host.querySelector('app-loan-balance-chart')).not.toBeNull();
    expect(host.querySelector('app-loan-what-if')).toBeNull();
  });

  it("keeps the Overview tab's panels in their pre-tab order, none dropped", async () => {
    const fixture = await createFixture([loan({ id: 1 })], '1');
    const host = fixture.nativeElement as HTMLElement;

    const panels = [
      ...host.querySelectorAll(
        'app-loan-balance-chart, app-loan-amortization-table, app-loan-payments-list',
      ),
    ].map((element) => element.tagName.toLowerCase());
    expect(panels).toEqual([
      'app-loan-balance-chart',
      'app-loan-amortization-table',
      'app-loan-payments-list',
    ]);
  });

  it('swaps to the What-if panel on click, without navigating, keeping the header and badge', async () => {
    const fixture = await createFixture([loan({ id: 1 })], '1');
    const host = fixture.nativeElement as HTMLElement;

    await clickTab(fixture, 'What-if');

    expect(host.querySelector('app-loan-what-if')).not.toBeNull();
    expect(host.querySelector('app-loan-balance-chart')).toBeNull();
    expect(host.querySelector('app-loan-amortization-table')).toBeNull();
    // The loan's own header and schedule badge describe the loan, not one view of it.
    expect(host.querySelector('mm-page-header')?.textContent).toContain('Home mortgage');
    expect(host.querySelector('mm-badge')).not.toBeNull();
  });

  it('returns to the Overview panels on switching back', async () => {
    const fixture = await createFixture([loan({ id: 1 })], '1');
    const host = fixture.nativeElement as HTMLElement;

    await clickTab(fixture, 'What-if');
    await clickTab(fixture, 'Overview');

    expect(host.querySelector('app-loan-what-if')).toBeNull();
    expect(host.querySelector('app-loan-balance-chart')).not.toBeNull();
    expect(host.querySelector('app-loan-payments-list')).not.toBeNull();
  });
});

describe('LoanDetailComponent waits for its stores (TICKET-LOAN-19)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    loansRepository.getAll.mockResolvedValue([loan({ id: 5, name: 'Home mortgage' })]);
    transactionsRepository.getAll.mockResolvedValue([]);
  });

  it('shows a skeleton, not "Loan not found", while loans are loading', async () => {
    loansRepository.getAll.mockReturnValue(new Promise<Loan[]>(() => undefined));
    const fixture = await mount('5');
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('mm-hydration-boundary > mm-loading-skeleton')).not.toBeNull();
    expect(host.textContent).not.toContain('Loan not found');
  });

  it('shows a skeleton, not the schedule badge, while transactions are loading', async () => {
    transactionsRepository.getAll.mockReturnValue(new Promise<Transaction[]>(() => undefined));
    const fixture = await mount('5');
    await TestBed.inject(LoansStore).hydrate();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('mm-hydration-boundary > mm-loading-skeleton')).not.toBeNull();
    expect(host.querySelector('mm-badge')).toBeNull();
  });

  it('reports a failed read with Try again instead of "Loan not found", and Try again re-reads only that store', async () => {
    loansRepository.getAll.mockRejectedValue(new ServerUnreachableError());
    const fixture = await mount('5');
    const store = TestBed.inject(LoansStore);
    await store.hydrate().catch(() => undefined);
    await TestBed.inject(TransactionsStore).hydrate();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.textContent).toContain('Cannot reach the server');
    expect(host.textContent).not.toContain('Loan not found');

    loansRepository.getAll.mockResolvedValue([loan({ id: 5, name: 'Home mortgage' })]);
    [...host.querySelectorAll('button')]
      .find((button) => button.textContent?.trim() === 'Try again')!
      .click();
    await store.hydrate();
    fixture.detectChanges();

    expect(loansRepository.getAll).toHaveBeenCalledTimes(2);
    expect(transactionsRepository.getAll).toHaveBeenCalledTimes(1);
    expect(host.querySelector('mm-page-header')?.textContent).toContain('Home mortgage');
  });

  it('still says "Loan not found" once both stores have loaded and none has this id', async () => {
    const fixture = await createFixture([loan({ id: 5 })], '999');

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Loan not found');
  });
});
