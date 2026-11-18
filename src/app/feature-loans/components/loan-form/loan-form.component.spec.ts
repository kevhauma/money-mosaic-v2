import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { CategoriesRepository, type Category, type Loan } from '@/core/data-access';
import { ApiError } from '@/core/server-status';
import { CategoriesStore } from '@/core/state';
import { LoanFormComponent, type LoanFormValue } from './loan-form.component';
import { provideFakeApi } from '@/core/data-access/fake-api.testing';

const category = (id: number, name: string): Category => ({
  id,
  name,
  kind: 'expense',
  color: '#7F77DD',
  icon: 'tag',
  archived: false,
  isSystem: false,
});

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

const categories = [
  category(1, 'Mortgage payment'),
  category(2, 'Car payment'),
  category(3, 'Groceries'),
];

/** The parent's write; resolves unless a test makes it reject. */
const save = vi.fn<(value: LoanFormValue) => Promise<void>>();

const setup = async (existingLoans: Loan[] = []): Promise<ComponentFixture<LoanFormComponent>> => {
  save.mockReset().mockResolvedValue(undefined);
  await TestBed.configureTestingModule({
    imports: [LoanFormComponent],
    providers: [
      ...provideFakeApi(),
      {
        provide: CategoriesRepository,
        useValue: { getAll: vi.fn().mockResolvedValue(categories) },
      },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(LoanFormComponent);
  await TestBed.inject(CategoriesStore).hydrate();
  fixture.componentRef.setInput('existingLoans', existingLoans);
  fixture.componentRef.setInput('save', save);
  fixture.componentRef.setInput('open', true);
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture;
};

describe('LoanFormComponent: submission (TICKET-LOAN-03)', () => {
  const saved = (): LoanFormValue[] => save.mock.calls.map(([value]) => value);

  it('submits a valid mortgage-type loan', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;

    component['form'].setValue({
      name: 'Home mortgage',
      loanType: 'mortgage',
      principal: '250000',
      interestRate: '3.5',
      termMonths: '240',
      startDate: '2024-01-01',
      categoryId: '1',
    });
    await component['submit']();

    expect(saved()).toEqual([
      {
        name: 'Home mortgage',
        loanType: 'mortgage',
        principal: 250000,
        interestRate: 3.5,
        termMonths: 240,
        startDate: '2024-01-01',
        categoryId: 1,
      },
    ]);
  });

  it('submits a valid auto-type loan on a different category', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;

    component['form'].setValue({
      name: 'Car loan',
      loanType: 'auto',
      principal: '20000',
      interestRate: '4.5',
      termMonths: '60',
      startDate: '2024-06-01',
      categoryId: '2',
    });
    await component['submit']();

    expect(saved()).toEqual([
      {
        name: 'Car loan',
        loanType: 'auto',
        principal: 20000,
        interestRate: 4.5,
        termMonths: 60,
        startDate: '2024-06-01',
        categoryId: 2,
      },
    ]);
  });

  it('rejects submission when required fields are missing', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;

    await component['submit']();

    expect(saved()).toEqual([]);
    expect(component['form'].invalid).toBe(true);
    expect(component['form'].controls.name.hasError('required')).toBe(true);
    expect(component['form'].controls.loanType.hasError('required')).toBe(true);
    expect(component['form'].controls.principal.hasError('required')).toBe(true);
    expect(component['form'].controls.interestRate.hasError('required')).toBe(true);
    expect(component['form'].controls.termMonths.hasError('required')).toBe(true);
    expect(component['form'].controls.categoryId.hasError('required')).toBe(true);
  });
});

describe('LoanFormComponent: the dialog closes only on a successful save (TICKET-NG-13)', () => {
  const fillValidLoan = (component: LoanFormComponent): void =>
    component['form'].setValue({
      name: 'Car loan',
      loanType: 'auto',
      principal: '20000',
      interestRate: '4.5',
      termMonths: '60',
      startDate: '2024-06-01',
      categoryId: '2',
    });

  it('closes once the save resolves', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    fillValidLoan(component);

    await component['submit']();

    expect(component.open()).toBe(false);
    expect(component['saveError']()).toBe('');
  });

  it('stays open while the save runs, with the submit button disabled', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    let finish!: () => void;
    save.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    fillValidLoan(component);

    const submitting = component['submit']();
    fixture.detectChanges();

    expect(component.open()).toBe(true);
    const submit = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      'button[type="submit"]',
    )!;
    expect(submit.disabled).toBe(true);

    finish();
    await submitting;
    expect(component.open()).toBe(false);
  });

  it("stays open with the server's message and the typed values when the save rejects", async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    save.mockRejectedValue(new ApiError('Principal must be positive', 400));
    fillValidLoan(component);

    await component['submit']();
    fixture.detectChanges();

    expect(component.open()).toBe(true);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent,
    ).toContain('Principal must be positive');
    expect(component['form'].controls.name.value).toBe('Car loan');
  });

  it('shows a generic line for a bug and logs it with its stack', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    const bug = new TypeError("Cannot read properties of undefined (reading 'id')");
    save.mockRejectedValue(bug);
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fillValidLoan(component);

    await component['submit']();

    expect(component.open()).toBe(true);
    expect(component['saveError']()).toBe('Could not save your change.');
    expect(log).toHaveBeenCalledWith(bug);
    log.mockRestore();
  });

  it('clears an earlier failure when the dialog is opened again', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    save.mockRejectedValue(new ApiError('Principal must be positive', 400));
    fillValidLoan(component);
    await component['submit']();

    fixture.componentRef.setInput('open', false);
    await fixture.whenStable();
    fixture.componentRef.setInput('open', true);
    await fixture.whenStable();

    expect(component['saveError']()).toBe('');
  });
});

describe('LoanFormComponent: duplicate-category validation (TICKET-LOAN-03)', () => {
  it('rejects a categoryId already linked to another active loan, naming it, regardless of loanType', async () => {
    const existing = loan({ id: 1, name: 'Home mortgage', loanType: 'mortgage', categoryId: 1 });
    const fixture = await setup([existing]);
    const component = fixture.componentInstance;

    // A different loanType (auto) reusing the mortgage's category.
    component['form'].patchValue({ loanType: 'auto', categoryId: '1' });

    expect(component['form'].hasError('duplicateCategory')).toBe(true);
    expect(component['duplicateCategoryError']).toBe(
      'This category is already linked to Home mortgage.',
    );
  });

  it('excludes the loan being edited from the duplicate check', async () => {
    const editing = loan({ id: 1, name: 'Home mortgage', loanType: 'mortgage', categoryId: 1 });
    const fixture = await setup([editing]);
    fixture.componentRef.setInput('loan', editing);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    // Re-saving the same loan against its own category must not trip the duplicate check.
    component['form'].patchValue({ categoryId: '1' });

    expect(component['form'].hasError('duplicateCategory')).toBe(false);
  });

  it('still flags a genuine conflict while editing a different loan', async () => {
    const other = loan({ id: 2, name: 'Car loan', loanType: 'auto', categoryId: 2 });
    const editing = loan({ id: 1, name: 'Home mortgage', loanType: 'mortgage', categoryId: 1 });
    const fixture = await setup([other, editing]);
    fixture.componentRef.setInput('loan', editing);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    // Editing loan 1 but pointing it at loan 2's category is still a real conflict.
    component['form'].patchValue({ categoryId: '2' });

    expect(component['form'].hasError('duplicateCategory')).toBe(true);
    expect(component['duplicateCategoryError']).toBe(
      'This category is already linked to Car loan.',
    );
  });
});
