import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppSettingsStore, RangeStore } from '@/core/state';
import {
  LoadingSkeletonComponent,
  PaperComponent,
  PrivacyBlurComponent,
  TypographyComponent,
} from '@/shared/ui';
import { buildTransactionDrilldownParams, formatCurrency } from '@/shared/utils';
import { StatsStore } from '../../stats.store';
import { drilldownCategoryId } from '../../transfer-categories';

/** Transaction with its category name/colour joined in, formatted amount, and its own drill-down link — the template stays method-free (CR-2.5). */
type TopTransactionVm = {
  id: number;
  bookingDate: string;
  description: string;
  categoryName: string;
  categoryColor: string;
  /** The amount it ranks at — the user's share of a joint row on the Dashboard. */
  formattedAmount: string;
  /** The booked amount, only when it differs from `formattedAmount` ("€500 of €1,000", TICKET-STAT-55). */
  formattedBookedAmount: string | null;
  queryParams: Record<string, string>;
};

const UNCATEGORISED_COLOR = '#9ca3af';

/**
 * The selected range's largest individual expense transactions (FR-STAT-12), independent of
 * category, so a one-off big expense doesn't hide inside a category total. Reuses
 * `StatsStore.topTransactions`. Each row links to `/transactions` narrowed to that transaction's
 * own booking date + account + category — the tightest scope the transactions list's existing
 * filter/query-param support offers, since there's no per-transaction-id filter (TICKET-STAT-08).
 */
@Component({
  selector: 'app-top-transactions-panel',
  imports: [
    RouterLink,
    LoadingSkeletonComponent,
    PaperComponent,
    PrivacyBlurComponent,
    TypographyComponent,
  ],
  templateUrl: './top-transactions-panel.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TopTransactionsPanelComponent {
  private readonly statsStore = inject(StatsStore);
  protected readonly rangeStore = inject(RangeStore);

  /** Blurs each row's amount while privacy mode is on (TICKET-PRIV-01); the description and date stay legible. */
  protected readonly privacyMode = inject(AppSettingsStore).privacyModeEnabled;

  /** `TransactionsStore` hydrates in the background (TICKET-PERF-05) — gates the list below so a still-loading range doesn't briefly read as "no data". */
  protected readonly dataReady = this.statsStore.dataReady;

  protected readonly entries = computed<TopTransactionVm[]>(() => {
    const categoriesById = this.statsStore.categoriesById();

    return this.statsStore.topTransactions().map(({ transaction, amount }) => {
      const category =
        transaction.categoryId != null ? categoriesById.get(transaction.categoryId) : undefined;

      return {
        id: transaction.id!,
        bookingDate: transaction.bookingDate,
        description: transaction.counterpartyName ?? transaction.rawDescription,
        categoryName: category?.name ?? 'Uncategorised',
        categoryColor: category?.color ?? UNCATEGORISED_COLOR,
        formattedAmount: formatCurrency(-amount),
        formattedBookedAmount:
          amount === -transaction.amount ? null : formatCurrency(transaction.amount),
        queryParams: buildTransactionDrilldownParams({
          from: transaction.bookingDate,
          to: transaction.bookingDate,
          accountId: transaction.accountId,
          categoryId: drilldownCategoryId(transaction.categoryId),
        }),
      };
    });
  });
}
