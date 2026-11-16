import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  Injector,
  isDevMode,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  tablerArrowsExchange,
  tablerBook2,
  tablerBuildingBank,
  tablerBulb,
  tablerChartSankey,
  tablerFileImport,
  tablerHelpCircle,
  tablerHistory,
  tablerHome,
  tablerLogout,
  tablerMenu2,
  tablerReceipt2,
  tablerRepeat,
  tablerSettings,
  tablerTags,
  tablerTargetArrow,
  tablerTrendingUp,
  tablerUsers,
} from '@ng-icons/tabler-icons';
import { SessionStore } from '@/core/auth';
import { FailureNoticeService } from '@/core/failure-notice';
import { ServerStatusService } from '@/core/server-status';
import { AppSettingsStore, TransactionsStore } from '@/core/state';
// Imported directly (not via the @/shared/ui barrel) to keep the rest of shared/ui — and the
// @angular/forms it drags in via InputComponent/SelectComponent — out of the eager bundle;
// Angular's @Component decorator has side effects, so esbuild can't tree-shake unused barrel
// re-exports once anything from the barrel is imported eagerly.
import { AlertComponent } from '@/shared/ui/alert/alert.component';
import { ButtonComponent } from '@/shared/ui/button/button.component';
import { TypographyComponent } from '@/shared/ui/typography/typography.component';
import { BackupReminderComponent } from '../backup-reminder/backup-reminder.component';
import { DefaultPasswordNoticeComponent } from '../default-password-notice/default-password-notice.component';

/** Sidebar nav item — default look is Deformable UI's soft rounded (not full-pill — TICKET-UI-21) primary tint on `.menu-active` (docs/releases/v1.9_deformable_ui_redesign/design-language.md §7); the `mm-nav-item` marker is a theme-style hook other themes' scoped CSS restyles (every other theme sets its own `.mm-nav-item` radius, so this base class only governs the default theme). Defined once and bound identically to every nav `<a>` rather than repeating the same utility string per item. */
const NAV_ITEM_CLASS =
  'mm-nav-item rounded-field text-base-content/70 transition-colors [&.menu-active]:bg-primary/15 [&.menu-active]:text-primary [&.menu-active]:font-semibold';

/**
 * Skip links (TICKET-UI-31) — off-screen until focused, then a real button pinned to the top-left
 * of the viewport. `sr-only` rather than `opacity: 0` or a negative offset, so the link is reachable
 * by tab but absent from the accessible tree's reading order; `focus:not-sr-only` undoes every part
 * of that in one variant. `fixed` (not `absolute`) because `.drawer-content` is a scrolling flex
 * column — an absolutely-positioned link would ride the scroll off the top of a long page.
 */
const SKIP_LINK_CLASS =
  'sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-field focus:bg-primary focus:px-4 focus:py-2 focus:font-semibold focus:text-primary-content focus:shadow-lg';

/**
 * The authenticated-app shell (drawer/sidebar nav) wrapping every routed feature page. It owns no
 * date range: TICKET-UI-23 moved the switcher into the header of each page that has one, so
 * narrowing the Dashboard no longer re-scopes the Accounts chart.
 *
 * Rendered as a lazy layout route (`app.routes.ts`) around the existing feature
 * children — the landing page (TICKET-PUB-01, `feature-home`) is a sibling top-level route
 * rendered outside this shell entirely, since it's meant to look like a distinct "before you're
 * in the app" page, not just another tab inside the drawer.
 */
@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    NgIcon,
    AlertComponent,
    ButtonComponent,
    BackupReminderComponent,
    DefaultPasswordNoticeComponent,
    TypographyComponent,
  ],
  templateUrl: './app-shell.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  viewProviders: [
    provideIcons({
      tablerMenu2,
      tablerHome,
      tablerLogout,
      tablerTrendingUp,
      tablerRepeat,
      tablerChartSankey,
      tablerTargetArrow,
      tablerBuildingBank,
      tablerReceipt2,
      tablerFileImport,
      tablerArrowsExchange,
      tablerTags,
      tablerBulb,
      tablerBook2,
      tablerHelpCircle,
      tablerHistory,
      tablerSettings,
      tablerUsers,
    }),
  ],
})
export class AppShellComponent {
  protected readonly transactionsStore = inject(TransactionsStore);
  protected readonly sessionStore = inject(SessionStore);
  protected readonly serverStatus = inject(ServerStatusService);
  protected readonly failureNotice = inject(FailureNoticeService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  // Unused otherwise — injecting it is the point. `AppSettingsStore` only hydrates and wires up
  // its settings-application effects (accent color, TICKET-SET-03's currency symbol/position) the
  // first time something injects it (`providedIn: 'root'` + onInit, TICKET-PERF-07); previously
  // nothing in the persistent app shell did, so those settings silently never applied outside of
  // whichever page load happened to visit /settings first.
  private readonly appSettingsStore = inject(AppSettingsStore);

  /** Mobile drawer open state — the toggle button and the checkbox-driven CSS drawer both read/write this. */
  protected readonly drawerOpen = signal(false);

  protected readonly navItemClass = NAV_ITEM_CLASS;

  protected readonly skipLinkClass = SKIP_LINK_CLASS;

  private readonly mainRegion = viewChild.required<ElementRef<HTMLElement>>('mainRegion');
  private readonly navRegion = viewChild.required<ElementRef<HTMLElement>>('navRegion');

  constructor() {
    // Dev-only sample-data seed (TICKET-DEV-01), moved here from `provideAppInitializer` by
    // TICKET-SRV-06. It cannot run at bootstrap any more: the data it writes lives on the server
    // behind a session, so seeding before anyone is signed in would be a handful of 401s. The
    // shell is the first thing that renders only once somebody *is* signed in, which makes it the
    // earliest correct moment. The dynamic import keeps the seed module and its dataset in a chunk
    // of their own, and `isDevMode()` is what stops a production browser ever requesting it — a
    // runtime gate, so the chunk is emitted either way (TICKET-SRV-08 measured it: ~4.4 kB).
    if (isDevMode()) {
      void import('@/dev-seed/dev-seed.service')
        .then(({ DevSeedService }) => this.injector.get(DevSeedService).seedIfEmpty())
        .catch((error: unknown) => console.error('Dev seed failed', error));
    }
  }

  /**
   * Moves focus (not just the scroll position) into `main`/`nav`, so the next Tab continues *inside*
   * the region rather than resuming where the skip link sat — a bare fragment jump scrolls without
   * moving focus, which is exactly the half that matters here. Both targets live in this persistent
   * shell rather than in the routed page, so this survives client-side navigation without re-binding
   * anything: the `<main>` element is the same one across every route, only its content changes.
   */
  protected skipTo(region: 'content' | 'nav', event: Event): void {
    event.preventDefault();
    // `focus()` scrolls the element into view on its own (that is its default, short of
    // `preventScroll`), so there is no separate scroll call to keep in step with it.
    (region === 'content' ? this.mainRegion() : this.navRegion()).nativeElement.focus();
  }

  /**
   * Ends the session and leaves the app (TICKET-AUTH-02). `logout()` empties every registered
   * store before this navigates, so the login screen cannot be reached with the previous user's
   * figures still rendered behind it.
   */
  protected async signOut(): Promise<void> {
    // Swallowed on purpose: `logout()` clears the session locally whatever the server answered, so
    // an unreachable server must not strand the user inside an app they are no longer signed in to.
    await this.sessionStore.logout().catch(() => undefined);
    await this.router.navigateByUrl('/login');
  }

  protected onDrawerCheckboxChange(event: Event): void {
    this.drawerOpen.set((event.target as HTMLInputElement).checked);
  }
}
