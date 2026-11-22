import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import {
  AccountsRepository,
  CategoriesRepository,
  type Account,
  type Category,
} from '@/core/data-access';
import { AccountsStore, CategoriesStore, RangeStore, TransactionsStore } from '@/core/state';
import { TopTransactionsPanelComponent } from './top-transactions-panel.component';
import { withCleanFormatSettings } from '@/shared/utils/format-settings.testing';
import { provideFakeApi } from '@/core/data-access/fake-api.testing';

const groceries: Category = {
  id: 1,
  name: 'Groceries',
  kind: 'expense',
  color: '#ff0000',
  icon: 'shopping-cart',
  archived: false,
  isSystem: false,
};

const jointAccount: Account = {
  id: 2,
  name: 'Joint',
  type: 'joint',
  currency: 'EUR',
  openingBalance: 0,
  openingBalanceDate: '2026-01-01',
  color: '#000000',
  icon: 'users',
  archived: false,
  ownershipShare: 0.5,
};

describe('TopTransactionsPanelComponent', () => {
  // These assertions read formatted currency, and format-settings.ts's signals are process-global
  // under isolate:false — pin them so another spec file's locale/symbol can't reach in here.
  withCleanFormatSettings();

  let fixture: ComponentFixture<TopTransactionsPanelComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TopTransactionsPanelComponent],
      providers: [
        ...provideFakeApi(),
        provideRouter([]),
        {
          provide: CategoriesRepository,
          // CategoriesStore self-hydrates on injection (TICKET-PERF-07); tests seed via addCategory.
          useValue: { add: vi.fn().mockResolvedValue(1), getAll: vi.fn().mockResolvedValue([]) },
        },
        {
          provide: AccountsRepository,
          useValue: { getAll: vi.fn().mockResolvedValue([jointAccount]) },
        },
      ],
    }).compileComponents();

    TestBed.inject(RangeStore).setCustomRange('dashboard', '2026-07-01', '2026-07-31');
    // Hydrated up front (against the empty fake backend) so `dataReady()` is true
    // before each test's `addMany` seeds local state — otherwise the panel would show its loading
    // skeleton instead of the real content (TICKET-PERF-05).
    await TestBed.inject(TransactionsStore).hydrate();
    await TestBed.inject(AccountsStore).hydrate();

    fixture = TestBed.createComponent(TopTransactionsPanelComponent);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('shows an empty state when there is no expense data for the range', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No expense transactions for this range.');
  });

  it('lists the biggest expense transactions sorted by amount, with category name resolved', async () => {
    await TestBed.inject(CategoriesStore).addCategory(groceries);
    TestBed.inject(TransactionsStore).addMany([
      {
        id: 1,
        accountId: 1,
        bookingDate: '2026-07-05',
        amount: -75,
        currency: 'EUR',
        rawDescription: 'Supermarket',
        fingerprint: 'fp-1',
        createdAt: '2026-07-05T00:00:00.000Z',
        categoryId: 1,
      },
      {
        id: 2,
        accountId: 1,
        bookingDate: '2026-07-06',
        amount: -800,
        currency: 'EUR',
        rawDescription: 'Appliance store',
        fingerprint: 'fp-2',
        createdAt: '2026-07-06T00:00:00.000Z',
      },
    ]);

    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Appliance store');
    expect(text).toContain('€800,00');
    expect(text).toContain('Supermarket');
    expect(text).toContain('Groceries');

    const rows = fixture.nativeElement.querySelectorAll('a');
    expect(rows[0].textContent).toContain('Appliance store');
  });

  it("ranks a joint expense at the user's share and shows the booked amount beside it (TICKET-STAT-55)", () => {
    TestBed.inject(TransactionsStore).addMany([
      {
        id: 1,
        accountId: jointAccount.id!,
        bookingDate: '2026-07-05',
        amount: -1000,
        currency: 'EUR',
        rawDescription: 'Shared sofa',
        fingerprint: 'fp-1',
        createdAt: '2026-07-05T00:00:00.000Z',
      },
      {
        id: 2,
        accountId: 1,
        bookingDate: '2026-07-06',
        amount: -700,
        currency: 'EUR',
        rawDescription: 'Own laptop',
        fingerprint: 'fp-2',
        createdAt: '2026-07-06T00:00:00.000Z',
      },
    ]);

    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll('a');
    expect(rows[0].textContent).toContain('Own laptop');
    expect(rows[0].textContent).not.toContain(' of ');
    expect(rows[1].textContent).toContain('Shared sofa');
    expect(rows[1].textContent).toMatch(/€500,00\s+of\s+\S*€1\.000,00/);
  });

  it('excludes income transactions from the list', async () => {
    TestBed.inject(TransactionsStore).addMany([
      {
        id: 1,
        accountId: 1,
        bookingDate: '2026-07-05',
        amount: 2000,
        currency: 'EUR',
        rawDescription: 'Salary',
        fingerprint: 'fp-1',
        createdAt: '2026-07-05T00:00:00.000Z',
      },
    ]);

    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('No expense transactions for this range.');
  });

  it('builds a drill-down link scoped to the transaction’s own date, account, and category', async () => {
    await TestBed.inject(CategoriesStore).addCategory(groceries);
    TestBed.inject(TransactionsStore).addMany([
      {
        id: 1,
        accountId: 3,
        bookingDate: '2026-07-05',
        amount: -75,
        currency: 'EUR',
        rawDescription: 'Supermarket',
        fingerprint: 'fp-1',
        createdAt: '2026-07-05T00:00:00.000Z',
        categoryId: 1,
      },
    ]);

    fixture.detectChanges();

    const link = fixture.nativeElement.querySelector('a');
    expect(link.getAttribute('href')).toContain('from=2026-07-05');
    expect(link.getAttribute('href')).toContain('to=2026-07-05');
    expect(link.getAttribute('href')).toContain('accountId=3');
    expect(link.getAttribute('href')).toContain('categoryId=1');
  });
});
