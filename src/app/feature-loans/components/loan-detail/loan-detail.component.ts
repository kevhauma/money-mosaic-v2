import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { tablerArchive, tablerArchiveOff, tablerPencil, tablerTrash } from '@ng-icons/tabler-icons';
import {
  BadgeComponent,
  ButtonComponent,
  ConfirmDialogComponent,
  EmptyStateComponent,
  FlexComponent,
  HydrationBoundaryComponent,
  PageHeaderComponent,
  TabsComponent,
  TypographyComponent,
  type TabDefinition,
} from '@/shared/ui';
import { TransactionsStore } from '@/core/state';
import { computeAmortizationSchedule, computeScheduleComparison } from '@/core/loans';
import { hydrationOf } from '@/shared/utils';
import { LoanAmortizationTableComponent } from '../loan-amortization-table/loan-amortization-table.component';
import { LoanBalanceChartComponent } from '../loan-balance-chart/loan-balance-chart.component';
import { LoanFormComponent, type LoanFormValue } from '../loan-form/loan-form.component';
import { LoanPaymentsListComponent } from '../loan-payments-list/loan-payments-list.component';
import { LoanWhatIfComponent } from '../loan-what-if/loan-what-if.component';
import { loanScheduleStatusFor } from '../../loan-schedule-status';
import { LoansStore } from '../../loans.store';

/** The two views of a loan (TICKET-LOAN-13) — everything the page showed before, plus the simulator. */
type LoanDetailTab = 'overview' | 'what-if';

const DETAIL_TABS: TabDefinition[] = [
  { label: 'Overview', value: 'overview' },
  { label: 'What-if', value: 'what-if' },
];

/**
 * The `/loans/:id` detail route (TICKET-LOAN-06). LOAN-07 (balance chart), LOAN-08 (amortization
 * table), LOAN-09 (linked payments), and LOAN-10 (ahead/behind indicator) fill in every panel. The
 * header's archive/delete actions (TICKET-LOAN-11) are real: the `AccountsDetailComponent` shape,
 * with every message reading "this loan," never "this mortgage," since a mortgage, a car loan, and
 * a personal loan are archived/deleted identically.
 *
 * Edit is here and **only** here (loan feedback, 2026-08-22): this page is the one place that
 * already shows every term the form edits, so a wrong figure is corrected where it was spotted. The
 * overview's cards still link through rather than opening a dialog of their own — LOAN-03's
 * `app-loan-form` is reused as-is, so the duplicate-category check keeps working against the same
 * `activeLoans()` list either way.
 */
@Component({
  selector: 'app-loan-detail',
  imports: [
    BadgeComponent,
    ButtonComponent,
    ConfirmDialogComponent,
    EmptyStateComponent,
    FlexComponent,
    HydrationBoundaryComponent,
    LoanAmortizationTableComponent,
    LoanBalanceChartComponent,
    LoanFormComponent,
    LoanPaymentsListComponent,
    LoanWhatIfComponent,
    NgIcon,
    PageHeaderComponent,
    TabsComponent,
    TypographyComponent,
  ],
  templateUrl: './loan-detail.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  viewProviders: [provideIcons({ tablerArchive, tablerArchiveOff, tablerPencil, tablerTrash })],
})
export class LoanDetailComponent {
  readonly id = input.required<string>();

  private readonly router = inject(Router);
  protected readonly loansStore = inject(LoansStore);
  private readonly transactionsStore = inject(TransactionsStore);

  /** "Loan not found" and every figure below wait for both stores (TICKET-LOAN-19). */
  protected readonly hydration = hydrationOf(this.loansStore, this.transactionsStore);

  protected readonly loan = computed(
    () => this.loansStore.loans().find((loan) => String(loan.id) === this.id()) ?? null,
  );

  /** This loan's linked-category transactions, the only filtering `core/loans`' pure functions expect done for them (TICKET-LOAN-05's Notes). */
  protected readonly payments = computed(() => {
    const loan = this.loan();
    if (!loan) return [];
    return this.transactionsStore
      .transactions()
      .filter((transaction) => transaction.categoryId === loan.categoryId);
  });

  /** The same ahead/behind-schedule + interest-saved badge the overview cards show (TICKET-LOAN-10) — one shared builder, so the two can't phrase the same figure two different ways. */
  protected readonly scheduleStatus = computed(() => {
    const loan = this.loan();
    if (loan?.id == null) return null;
    const progress = this.loansStore.progressById().get(loan.id);
    if (!progress) return null;

    const schedule = computeAmortizationSchedule(
      loan.principal,
      loan.interestRate,
      loan.termMonths,
      loan.startDate,
    );
    return loanScheduleStatusFor(computeScheduleComparison(loan, schedule, progress));
  });

  protected readonly archiveToggle = computed(() =>
    this.loan()?.archived
      ? { label: 'Unarchive', icon: 'tablerArchiveOff' }
      : { label: 'Archive', icon: 'tablerArchive' },
  );

  protected readonly detailTabs = DETAIL_TABS;

  /**
   * Which view of this loan is open (TICKET-LOAN-13). A plain `signal`, not a route param or
   * `ChartOptionsStore`: the Overview/What-if split is a reading choice with nothing worth
   * deep-linking and nothing echarts owns, so it lives and dies with the page.
   */
  protected readonly activeTab = signal<LoanDetailTab>('overview');

  protected readonly deleteConfirmOpen = signal(false);
  protected readonly editFormOpen = signal(false);

  /**
   * Saves an edit through the store, which patches entity state in place — `loan()` is a `computed`
   * over `loans()`, so the header, the badge, the chart, and the schedule all re-derive from the new
   * terms in the same cycle. Nothing here needs to close the dialog: `app-loan-form` awaits this and
   * clears its own `open` model once it resolves — and keeps the dialog open with the server's
   * message when it rejects (TICKET-NG-13). An arrow so `this` survives the hand-off.
   */
  protected readonly saveEdit = async (value: LoanFormValue): Promise<void> => {
    const loan = this.loan();
    if (loan?.id == null) {
      return;
    }
    await this.loansStore.updateLoan(loan.id, value);
  };

  /**
   * Returned rather than `void`-ed so a spec can await it; the click handler drops it either way, so
   * a rejection still reaches `AppErrorHandler` as an unhandled one and is shown there (TICKET-NG-13).
   */
  protected toggleArchive(): Promise<void> {
    const loan = this.loan();
    if (loan?.id == null) {
      return Promise.resolve();
    }
    return loan.archived
      ? this.loansStore.unarchiveLoan(loan.id)
      : this.loansStore.archiveLoan(loan.id);
  }

  /** `mm-tabs` emits the raw `string | undefined` its `TabDefinition[]` carries; narrow it rather than casting, as `loan-composition-chart` does for its basis. */
  protected selectTab(value: string | undefined): void {
    if (value === 'overview' || value === 'what-if') {
      this.activeTab.set(value);
    }
  }

  protected async deleteConfirmed(): Promise<void> {
    const loan = this.loan();
    if (loan?.id == null) {
      return;
    }
    await this.loansStore.removeLoan(loan.id);
    await this.router.navigate(['/loans']);
  }
}
