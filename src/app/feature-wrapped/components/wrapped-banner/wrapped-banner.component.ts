import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { tablerX } from '@ng-icons/tabler-icons';
import { isWrappedBannerVisible, wrappedYearFor } from '@/core/stats';
import { TransactionsStore } from '@/core/state';
import { UiPreferencesService } from '@/core/ui-preferences';
import { AlertComponent, ButtonComponent } from '@/shared/ui';
import { todayIso } from '@/shared/utils';

/**
 * The Dashboard's seasonal nudge towards `/wrapped` (TICKET-WRAP-03, docs/wrapped/spec.md §3.1).
 * Visibility is entirely `isWrappedBannerVisible`; ✕ stamps `wrappedLastViewed`, which is persisted
 * per account (`uiPreferences`, TICKET-WRAP-04) on purpose — unlike the app's per-visit dismissals, a banner returning on every reload for three
 * months would nag.
 */
@Component({
  selector: 'app-wrapped-banner',
  imports: [NgIcon, AlertComponent, ButtonComponent],
  templateUrl: './wrapped-banner.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  viewProviders: [provideIcons({ tablerX })],
})
export class WrappedBannerComponent {
  private readonly transactionsStore = inject(TransactionsStore);
  private readonly uiPreferences = inject(UiPreferencesService);

  private readonly today = todayIso();
  private readonly wrappedYear = wrappedYearFor(this.today);

  protected readonly label = this.wrappedYear.partial
    ? `Your ${this.wrappedYear.year} so far is wrapped →`
    : `Your ${this.wrappedYear.year} is wrapped →`;

  /** "Has data" is a cheap any-booking-in-range scan, not a full `computeYearWrapped` run. */
  protected readonly visible = computed(() => {
    const { from, to } = this.wrappedYear;
    const hasData = this.transactionsStore
      .transactions()
      .some(({ bookingDate }) => bookingDate >= from && bookingDate <= to);
    return isWrappedBannerVisible(this.today, this.uiPreferences.wrappedLastViewed(), hasData);
  });

  protected dismiss(): void {
    void this.uiPreferences.markWrappedViewed(this.today);
  }
}
