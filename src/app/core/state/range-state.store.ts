import { inject, Injector, untracked } from '@angular/core';
import { patchState, signalStore, withHooks, withMethods, withState } from '@ngrx/signals';
import { computeFullHistoryRange, type DateRange } from '@/core/stats';
import { registerStoreReset } from '@/core/store-reset';
import {
  ALL_TIME_QUICK_RANGE_ID,
  alignedCalendarUnit,
  parseRangeExpression,
  quickRangeById,
  resolveQuickRange,
  resolveRangeExpression,
  shiftRangeByCalendarUnit,
  shiftRangeByDayCount,
} from '@/shared/utils';
import { AccountsStore } from './accounts.store';
import { AppSettingsStore } from './app-settings.store';
import { TransactionsStore } from './transactions.store';

/**
 * The pages that own a date range (TICKET-UI-23). Adding one here is the whole cost of giving a
 * new page its own range; a page that isn't listed has no range control and never reads one.
 */
export type RangePageKey = 'dashboard' | 'accounts' | 'account-detail' | 'explore';

const RANGE_PAGE_KEYS: readonly RangePageKey[] = [
  'dashboard',
  'accounts',
  'account-detail',
  'explore',
];

/**
 * `quickRangeId` is a plain id into `quick-ranges.ts`'s `QUICK_RANGES` catalogue (TICKET-STAT-37),
 * or `null` for a hand-built range (today's `'custom'`). `fromExpr`/`toExpr` are canonical
 * `range-expression` text (STAT-35): an ISO date for an absolute range, or `now±NX(/X)?` for a
 * relative one. They're only read back when `quickRangeId` is `null` — every quick range re-resolves
 * on read instead (through the catalogue, or from the data for `all-time`, TICKET-STAT-53), which is
 * what makes a stale-dated store self-correct.
 */
type RangeState = {
  quickRangeId: string | null;
  fromExpr: string;
  toExpr: string;
};

type RangeStoreState = {
  byPage: Record<RangePageKey, RangeState>;
};

const todayIso = (): string => new Date().toISOString().slice(0, 10);

/** `fiscalYearStartMonth` unset means January — today's exact calendar behaviour (TICKET-SET-09). */
const DEFAULT_FISCAL_YEAR_START_MONTH = 1;

type RangeEdge = 'from' | 'to';

/** The raw expression text for `edge`, ignoring any live catalogue resolution — what the URL mirror writes. */
const rawExpr = (state: RangeState, edge: RangeEdge): string =>
  edge === 'from' ? state.fromExpr : state.toExpr;

/**
 * A quick range always re-resolves fresh against `today`/the fiscal setting rather than trusting the
 * expressions last written for it — that's the fix for a store seeded days ago still reporting the
 * old boundaries. `all-time` re-resolves from the current account/transaction data too
 * (TICKET-STAT-53), so a later import or a new day widens it. Returns `null` for hand-built states
 * and for an id the catalogue no longer recognises, whose boundary comes from the stored expression
 * instead (see `resolveBoundary`/`resolveRawBoundary`).
 */
const resolvedCatalogueBoundary = (
  state: RangeState,
  today: string,
  fiscalYearStartMonth: number,
  edge: RangeEdge,
  allTimeRange: () => DateRange,
): string | null => {
  if (state.quickRangeId === ALL_TIME_QUICK_RANGE_ID) {
    return allTimeRange()[edge];
  }
  const entry = state.quickRangeId ? quickRangeById(state.quickRangeId) : undefined;
  if (!entry || 'external' in entry) {
    return null;
  }
  return resolveQuickRange(entry, today, fiscalYearStartMonth)[edge];
};

/**
 * Hand-built states resolve their stored expression: an absolute date, or a relative expression
 * like `now-30d`.
 */
const resolveBoundary = (
  state: RangeState,
  today: string,
  fiscalYearStartMonth: number,
  edge: RangeEdge,
  allTimeRange: () => DateRange,
): string => {
  const catalogueBoundary = resolvedCatalogueBoundary(
    state,
    today,
    fiscalYearStartMonth,
    edge,
    allTimeRange,
  );
  if (catalogueBoundary !== null) {
    return catalogueBoundary;
  }
  const text = rawExpr(state, edge);
  const parsed = parseRangeExpression(text);
  return parsed.ok ? resolveRangeExpression(parsed.value, today, edge) : text;
};

/** Same resolution rule as `resolveBoundary`, but returns the unresolved expression text for a hand-built range instead of a resolved date — what the URL mirror needs so a relative range round-trips as text. */
const resolveRawBoundary = (
  state: RangeState,
  today: string,
  fiscalYearStartMonth: number,
  edge: RangeEdge,
  allTimeRange: () => DateRange,
): string =>
  resolvedCatalogueBoundary(state, today, fiscalYearStartMonth, edge, allTimeRange) ??
  rawExpr(state, edge);

const defaultRangeState = (): RangeState => {
  const entry = quickRangeById('this-month');
  if (!entry || 'external' in entry) {
    throw new Error('"this-month" must be a resolvable quick range');
  }
  // 'this-month' is always a plain expression entry — never fiscal — so the fiscal param below
  // is unused; DEFAULT_FISCAL_YEAR_START_MONTH is passed only because `resolveQuickRange` always
  // takes one.
  const range = resolveQuickRange(entry, todayIso(), DEFAULT_FISCAL_YEAR_START_MONTH);
  return { quickRangeId: 'this-month', fromExpr: range.from, toExpr: range.to };
};

const defaultStoreState = (): RangeStoreState => ({
  byPage: Object.fromEntries(RANGE_PAGE_KEYS.map((page) => [page, defaultRangeState()])) as Record<
    RangePageKey,
    RangeState
  >,
});

/**
 * Date-range state (FR-STAT-7), held **per range-owning page** (TICKET-UI-23): narrowing the
 * Dashboard to last month no longer re-scopes the Accounts chart someone set up five minutes ago.
 * Every accessor and mutator takes the page it acts on, and each page defaults to `this-month`
 * exactly as the single shared range did.
 *
 * Keyed root store rather than a route-level provider — the choice TICKET-UI-23 asked us to record.
 * `StatsStore` is `providedIn: 'root'` and injects this store, and a root-provided store cannot see
 * a route-level provider, so one instance per lazy route would mean making `StatsStore` (and every
 * root consumer after it) route-scoped too. A `Record<pageKey, …>` keeps the injector graph as-is
 * and makes the isolation testable in one place.
 *
 * Ephemeral UI state only — nothing is persisted, and it resets to the current-month default on
 * reload and on sign-out. Bucket granularity is not part of this store: it is per-chart, seeded from a page's range
 * on first mount
 * via `pickGranularityForSpan` (TICKET-STAT-15) and then held for the session by `ChartOptionsStore`
 * (TICKET-STAT-27), alongside each chart's hidden series and dragged zoom window.
 */
/**
 * Registered for the sign-out wipe (TICKET-AUTH-02, since TICKET-STAT-53): a range is picked from,
 * and shows, the signed-in user's history, so the next person on this tab starts on the defaults.
 */
export const RangeStore = signalStore(
  { providedIn: 'root' },
  withState<RangeStoreState>(defaultStoreState()),
  withMethods((store) => {
    const appSettingsStore = inject(AppSettingsStore);
    const injector = inject(Injector);
    const stateFor = (page: RangePageKey): RangeState => store.byPage()[page];
    const fiscalYearStartMonth = (): number =>
      appSettingsStore.fiscalYearStartMonth() ?? DEFAULT_FISCAL_YEAR_START_MONTH;

    /**
     * `all-time` resolves here, on every read, rather than in `pageRangeControl` (TICKET-STAT-53):
     * `StatsStore` and a dozen panels read `from`/`to` straight off this store, so this is the one
     * place every reader follows a new import or a new day. The entity stores are looked up on the
     * first `all-time` read instead of injected with this store, so a page that never picks it
     * never hydrates `TransactionsStore` (TICKET-PERF-07); `untracked` because that first injection
     * starts their hydration, which writes signals — not allowed from inside a `computed`.
     */
    const allTimeRange = (): DateRange => {
      const [accountsStore, transactionsStore] = untracked(
        () => [injector.get(AccountsStore), injector.get(TransactionsStore)] as const,
      );
      return computeFullHistoryRange(
        accountsStore.activeAccounts(),
        transactionsStore.transactions(),
        todayIso(),
      );
    };
    const boundary = (page: RangePageKey, edge: RangeEdge): string =>
      resolveBoundary(stateFor(page), todayIso(), fiscalYearStartMonth(), edge, allTimeRange);
    const rawBoundary = (page: RangePageKey, edge: RangeEdge): string =>
      resolveRawBoundary(stateFor(page), todayIso(), fiscalYearStartMonth(), edge, allTimeRange);

    const patchPage = (page: RangePageKey, next: Partial<RangeState>): void => {
      patchState(store, ({ byPage }) => ({
        byPage: { ...byPage, [page]: { ...byPage[page], ...next } },
      }));
    };

    return {
      // `quickRangeId` doubles as today's preset id: `null` only ever means a hand-built range
      // (today's `'custom'`).
      preset: (page: RangePageKey): string => stateFor(page).quickRangeId ?? 'custom',
      from: (page: RangePageKey): string => boundary(page, 'from'),
      to: (page: RangePageKey): string => boundary(page, 'to'),

      /**
       * The unresolved expression backing `from(page)`/`to(page)` — an ISO date for an absolute
       * range, `now-30d`-style text for a relative one. Nothing outside `core/state` should read
       * these; they exist for `pageRangeControl`'s URL mirror, which needs to write the
       * expression back so a bookmarked relative range survives a reload as relative, not the
       * date it happened to resolve to on save.
       */
      fromExpr: (page: RangePageKey): string => rawBoundary(page, 'from'),
      toExpr: (page: RangePageKey): string => rawBoundary(page, 'to'),

      /**
       * The stored expressions are a snapshot no quick range reads back — every one re-resolves on
       * read. For `all-time` (an `external` entry) they are a today–today placeholder, so nothing
       * derived from the user's data is frozen in (TICKET-STAT-53).
       */
      setPreset: (page: RangePageKey, id: string): void => {
        const entry = quickRangeById(id);
        const range =
          entry && !('external' in entry)
            ? resolveQuickRange(entry, todayIso(), fiscalYearStartMonth())
            : { from: todayIso(), to: todayIso() };
        patchPage(page, { quickRangeId: id, fromExpr: range.from, toExpr: range.to });
      },

      /**
       * `from`/`to` are canonical `range-expression` text (STAT-35) — an ISO date or a relative
       * expression like `now-30d`. Both come through here unresolved: the absolute date pickers
       * pass an ISO date, and a URL carrying `?from=now-30d` passes that text straight through, so
       * the range stays relative rather than freezing into whatever it resolved to at save time.
       */
      setCustomRange: (page: RangePageKey, from: string, to: string): void => {
        patchPage(page, { quickRangeId: null, fromExpr: from, toExpr: to });
      },

      /**
       * Selecting "Custom" deliberately keeps from/to so the previously-active range stays as the
       * starting point for the now-enabled date pickers (TICKET-STAT-03, folds in the TICKET-STAT-01
       * enable-inputs bug fix). It writes down what that range resolves to *now*, since a quick
       * range's stored expressions are only a snapshot (`all-time`'s a placeholder, TICKET-STAT-53).
       */
      selectCustomPreset: (page: RangePageKey): void => {
        patchPage(page, {
          quickRangeId: null,
          fromExpr: rawBoundary(page, 'from'),
          toExpr: rawBoundary(page, 'to'),
        });
      },

      /**
       * Steps that page's active range back/forward by its own length: `-1` (previous) shifts
       * backward in time, `1` (next) shifts forward. Entries with no fixed, repeatable length
       * ("so far" variants, `all-time`) are a no-op here — `QuickRangeEntry.steppingDisabled`
       * (TICKET-STAT-37; the switcher also disables the buttons in that state). Every shift
       * resolves the current boundaries fresh, then clears `quickRangeId` (TICKET-STAT-36) —
       * STAT-16's existing flip-to-Custom rule, since a shifted range generally no longer matches
       * the named preset's semantics — and writes the shifted result back as absolute expressions.
       *
       * Once `quickRangeId` is already `null` (i.e. this isn't the first shift), the named preset
       * is gone, so whether to keep shifting by whole calendar units is decided from the *actual*
       * from/to boundaries instead (`alignedCalendarUnit`) — otherwise a chain of "previous" clicks
       * on a year/month/quarter range would silently degrade to a fixed day-count shift after the
       * first click and drift off the real boundaries (e.g. across a leap year).
       */
      shiftRange: (page: RangePageKey, direction: -1 | 1): void => {
        const state = stateFor(page);
        const entry = state.quickRangeId ? quickRangeById(state.quickRangeId) : undefined;
        if (entry?.steppingDisabled) {
          return;
        }

        const from = boundary(page, 'from');
        const to = boundary(page, 'to');
        const unit = entry?.calendarUnit ?? alignedCalendarUnit(from, to);
        const range = unit
          ? shiftRangeByCalendarUnit(from, to, unit, -direction)
          : shiftRangeByDayCount(from, to, -direction);

        patchPage(page, { quickRangeId: null, fromExpr: range.from, toExpr: range.to });
      },

      /** Every page back on its default range — the sign-out wipe (TICKET-STAT-53). */
      reset: (): void => {
        patchState(store, defaultStoreState());
      },
    };
  }),
  withHooks({
    onInit(store) {
      // Nothing to load: the ranges live in memory only, so re-hydrating is a no-op.
      registerStoreReset('RangeStore', store.reset, () => Promise.resolve());
    },
  }),
);
