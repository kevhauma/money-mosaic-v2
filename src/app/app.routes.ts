import { Routes } from '@angular/router';
import { adminGuard, authGuard } from '@/core/auth';
import { homeRedirectGuard, markVisitedGuard } from '@/core/onboarding';

export const routes: Routes = [
  {
    // The only unguarded route, and the only one rendered outside the shell (TICKET-AUTH-02) —
    // everything below it needs a session, and `authGuard` sends a signed-out visitor here with
    // the URL it stopped.
    path: 'login',
    loadChildren: () => import('@/feature-auth').then((m) => m.AUTH_ROUTES),
  },
  {
    // First-time visitor lands on the public landing page (TICKET-PUB-01); a returning one
    // (homeRedirectGuard sees the account's `hasVisited` flag already set) is redirected to
    // /dashboard.
    path: '',
    pathMatch: 'full',
    canActivate: [authGuard, homeRedirectGuard],
    loadChildren: () => import('@/feature-home').then((m) => m.HOME_ROUTES),
  },
  {
    // The landing page stays reachable at an explicit route even after the "seen it" flag is
    // set — linked from Settings rather than the primary sidebar nav.
    path: 'home',
    canActivate: [authGuard],
    loadChildren: () => import('@/feature-home').then((m) => m.HOME_ROUTES),
  },
  {
    // The authenticated-app shell (drawer/sidebar) wraps every feature route below as a
    // lazy layout route — the landing page above is a sibling route rendered outside it.
    path: '',
    // One guard on the layout route covers every feature child below it — a page added later is
    // guarded by existing there, rather than by remembering to guard it (TICKET-AUTH-02).
    canActivate: [authGuard],
    loadComponent: () => import('@/core/layout').then((m) => m.AppShellComponent),
    children: [
      {
        path: 'dashboard',
        canActivate: [markVisitedGuard],
        loadChildren: () => import('@/feature-dashboard').then((m) => m.DASHBOARD_ROUTES),
      },
      {
        path: 'income',
        loadChildren: () => import('@/feature-income').then((m) => m.INCOME_ROUTES),
      },
      {
        path: 'recurring',
        loadChildren: () => import('@/feature-recurring').then((m) => m.RECURRING_ROUTES),
      },
      {
        path: 'explore',
        loadChildren: () => import('@/feature-explore').then((m) => m.EXPLORE_ROUTES),
      },
      {
        path: 'future',
        loadChildren: () => import('@/feature-future').then((m) => m.FUTURE_ROUTES),
      },
      {
        // Year wrapped (TICKET-WRAP-02): reachable by URL all year, deliberately no nav-bar item —
        // the Dashboard banner and the Settings link are its entry points (docs/wrapped/spec.md §3).
        path: 'wrapped',
        loadChildren: () => import('@/feature-wrapped').then((m) => m.WRAPPED_ROUTES),
      },
      {
        path: 'accounts',
        loadChildren: () => import('@/feature-accounts').then((m) => m.ACCOUNTS_ROUTES),
      },
      {
        path: 'loans',
        loadChildren: () => import('@/feature-loans').then((m) => m.LOANS_ROUTES),
      },
      {
        // Imported directly (not via the @/feature-transactions barrel). TICKET-SOLID-05 moved the
        // entity stores that used to create a cycle here (AccountsStore/TransactionsStore) into
        // core/state, so the barrel itself is cycle-free now — but this deep import is a deliberate,
        // already-decided exception per CLAUDE.md and stays as-is rather than being "fixed" back.
        path: 'transactions',
        loadChildren: () =>
          import('./feature-transactions/transactions.routes').then((m) => m.TRANSACTIONS_ROUTES),
      },
      {
        path: 'import',
        loadChildren: () => import('@/feature-import').then((m) => m.IMPORT_ROUTES),
      },
      {
        path: 'categories',
        loadChildren: () => import('@/feature-categories').then((m) => m.CATEGORIES_ROUTES),
      },
      {
        // Named for what the page is, not for what the model does to get there (TICKET-UI-32) —
        // "Learning" sat two items above "How-to's" and "FAQ" and read as a third of them.
        path: 'auto-categoriser',
        loadChildren: () => import('@/feature-learning').then((m) => m.LEARNING_ROUTES),
      },
      {
        // The old path stays alive rather than 404-ing: it shipped in TICKET-ML-06 and is the URL
        // in any bookmark or note written since. The feature *folder* keeps its `learning` name —
        // renaming that is churn with no user-visible payoff.
        path: 'learning',
        pathMatch: 'full',
        redirectTo: 'auto-categoriser',
      },
      {
        path: 'help',
        loadChildren: () => import('@/feature-help').then((m) => m.HELP_ROUTES),
      },
      {
        path: 'changelog',
        loadChildren: () => import('@/feature-changelog').then((m) => m.CHANGELOG_ROUTES),
      },
      {
        path: 'settings',
        loadChildren: () => import('@/feature-settings').then((m) => m.SETTINGS_ROUTES),
      },
      {
        // Account management (TICKET-AUTH-03), admin-only. `adminGuard` on top of the shell's
        // `authGuard`: it redirects a signed-in non-admin rather than rendering a page whose every
        // request would answer 403. The nav entry is hidden for them too, but the guard is what makes
        // the URL unreachable.
        path: 'admin',
        canActivate: [adminGuard],
        loadChildren: () => import('@/feature-auth').then((m) => m.ADMIN_ROUTES),
      },
    ],
  },
];
