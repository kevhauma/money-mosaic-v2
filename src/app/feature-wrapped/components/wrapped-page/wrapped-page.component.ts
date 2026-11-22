import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  type OnInit,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { computeYearWrapped, wrappedYearFor } from '@/core/stats';
import {
  AccountsStore,
  AppSettingsStore,
  CategoriesStore,
  LoansStore,
  TransactionsStore,
  TransfersStore,
} from '@/core/state';
import { savingsAccountIbans } from '@/core/transfers';
import { UiPreferencesService } from '@/core/ui-preferences';
import {
  ButtonComponent,
  EmptyStateComponent,
  PageHeaderComponent,
  PaperComponent,
  PrivacyBlurComponent,
  PrivacyToggleComponent,
  TypographyComponent,
} from '@/shared/ui';
import { formatDateSpelled, todayIso } from '@/shared/utils';
import { wrappedCardVms } from '../../wrapped-card-vm';

/**
 * The `/wrapped` page (TICKET-WRAP-02, docs/wrapped/spec.md §3.3/§4/§7): one card at a time with a
 * manual stepper, then a summary of every visible card. It renders `computeYearWrapped`'s output and
 * nothing else — copy and formatting come from `wrapped-card-vm.ts`.
 */
@Component({
  selector: 'app-wrapped-page',
  imports: [
    NgTemplateOutlet,
    ButtonComponent,
    EmptyStateComponent,
    PageHeaderComponent,
    PaperComponent,
    PrivacyBlurComponent,
    PrivacyToggleComponent,
    TypographyComponent,
  ],
  templateUrl: './wrapped-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.arrowleft)': 'back()',
    '(document:keydown.arrowright)': 'next()',
  },
})
export class WrappedPageComponent implements OnInit {
  private readonly transactionsStore = inject(TransactionsStore);
  private readonly categoriesStore = inject(CategoriesStore);
  private readonly accountsStore = inject(AccountsStore);
  private readonly transfersStore = inject(TransfersStore);
  private readonly loansStore = inject(LoansStore);
  private readonly appSettingsStore = inject(AppSettingsStore);
  private readonly uiPreferences = inject(UiPreferencesService);

  private readonly today = todayIso();
  private readonly wrappedYear = wrappedYearFor(this.today);

  protected readonly privacy = this.appSettingsStore.privacyModeEnabled;
  protected readonly loading = computed(() => !this.transactionsStore.hydrated());

  private readonly wrapped = computed(() =>
    computeYearWrapped({
      wrappedYear: this.wrappedYear,
      transactions: this.transactionsStore.transactions(),
      categoriesById: this.categoriesStore.categoriesById(),
      accounts: this.accountsStore.accounts(),
      loans: this.loansStore.loans(),
      ownSavingsIbans: savingsAccountIbans(this.accountsStore.accounts()),
      transfersByTransactionId: this.transfersStore.transferByTransactionId(),
    }),
  );

  protected readonly title = `${this.wrappedYear.year} wrapped`;
  protected readonly emptyTitle = `Nothing to wrap for ${this.wrappedYear.year} yet`;
  /** The December edition's label (spec §2), `null` for a complete year. */
  protected readonly partialLabel = this.wrappedYear.partial
    ? `${this.wrappedYear.year} so far — until ${formatDateSpelled(this.today)}`
    : null;

  protected readonly cards = computed(() => {
    const wrapped = this.wrapped();
    return wrapped.empty ? [] : wrappedCardVms(wrapped.cards, wrapped.wrappedYear);
  });
  protected readonly dataFromNote = computed(() => {
    const wrapped = this.wrapped();
    return !wrapped.empty && wrapped.dataFrom
      ? `Based on data from ${formatDateSpelled(wrapped.dataFrom)}`
      : null;
  });

  /** `cards().length` is the summary — one index walks the cards and lands on it last. */
  protected readonly index = signal(0);
  protected readonly onSummary = computed(() => this.index() >= this.cards().length);
  protected readonly current = computed(() => this.cards()[this.index()] ?? null);
  protected readonly position = computed(
    () => `Card ${this.index() + 1} of ${this.cards().length}`,
  );

  ngOnInit(): void {
    // Opening the page counts as having seen this edition (spec §3.3).
    void this.uiPreferences.markWrappedViewed(this.today);
  }

  protected next(): void {
    this.index.update((index) => Math.min(index + 1, this.cards().length));
  }

  protected back(): void {
    this.index.update((index) => Math.max(index - 1, 0));
  }

  protected skipToSummary(): void {
    this.index.set(this.cards().length);
  }
}
