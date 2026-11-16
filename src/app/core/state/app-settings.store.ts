import { computed, effect, inject } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withMethods,
  withState,
} from '@ngrx/signals';
import {
  AppSettingsRepository,
  DEFAULT_APP_SETTINGS,
  type AppSettings,
  type RecentRange,
} from '@/core/data-access';
import {
  accentColorById,
  DEFAULT_THEME_STYLE_IDS,
  ThemeService,
  type AccentColorId,
} from '@/core/theme';
import { optimisticWrite, syncFormatSettings, type CurrencySymbolPosition } from '@/shared/utils';
import { createHydration, registerStoreReset, withHydrationState } from '@/core/store-reset';

export const AppSettingsStore = signalStore(
  { providedIn: 'root' },
  withState<AppSettings>(DEFAULT_APP_SETTINGS),
  withComputed(({ privacyMode }) => ({
    /**
     * `privacyMode` resolved against its off-by-default (TICKET-PRIV-01). Every consumer reads this
     * rather than `privacyMode() ?? false` — the stored field is a tri-state-via-`undefined` like
     * its neighbours, and the screens honouring it grew from one to four (TICKET-PRIV-02), so the
     * `??` belongs in one place instead of at each new call site.
     */
    privacyModeEnabled: computed(() => privacyMode() ?? false),
  })),
  withHydrationState(),
  withMethods((store) => {
    const appSettingsRepository = inject(AppSettingsRepository);

    /**
     * `hydrate` is idempotent and triggered on first injection (`withHooks` below,
     * TICKET-PERF-07); `retry` re-reads after a failed load and `reset` empties the store when the
     * signed-in user changes (TICKET-SRV-06, TICKET-AUTH-02).
     */
    const { hydrate, retry, reset } = createHydration(store, (patch) =>
      appSettingsRepository.get().then((settings) => {
        patch(settings);
      }),
    );

    return {
      reset,
      hydrate,
      retry,

      setPrimaryColor: async (primaryColor: AccentColorId | undefined): Promise<void> => {
        await appSettingsRepository.setPrimaryColor(primaryColor);
        patchState(store, { primaryColor });
      },

      setCurrencySymbol: async (currencySymbol: string): Promise<void> => {
        await appSettingsRepository.setCurrencySymbol(currencySymbol);
        patchState(store, { currencySymbol });
      },

      setCurrencySymbolPosition: async (
        currencySymbolPosition: CurrencySymbolPosition,
      ): Promise<void> => {
        await appSettingsRepository.setCurrencySymbolPosition(currencySymbolPosition);
        patchState(store, { currencySymbolPosition });
      },

      setLocale: async (locale: string): Promise<void> => {
        await appSettingsRepository.setLocale(locale);
        patchState(store, { locale });
      },

      // The three list settings are toggled one id at a time, so they patch at once and save in
      // click order — a quick second click must build on the first (TICKET-NG-22).
      setExcludedIncomeCategoryIds: optimisticWrite(
        () => store.excludedIncomeCategoryIds() ?? [],
        (excludedIncomeCategoryIds) => patchState(store, { excludedIncomeCategoryIds }),
        appSettingsRepository.setExcludedIncomeCategoryIds,
      ),

      /** Categories the Dashboard's spending heatmap leaves out entirely (TICKET-STAT-32). */
      setHeatmapExcludedCategoryIds: optimisticWrite(
        () => store.heatmapExcludedCategoryIds() ?? [],
        (heatmapExcludedCategoryIds) => patchState(store, { heatmapExcludedCategoryIds }),
        appSettingsRepository.setHeatmapExcludedCategoryIds,
      ),

      setCareerStartDate: async (careerStartDate: string | undefined): Promise<void> => {
        await appSettingsRepository.setCareerStartDate(careerStartDate);
        patchState(store, { careerStartDate });
      },

      setSmoothedBonusCategoryIds: optimisticWrite(
        () => store.smoothedBonusCategoryIds() ?? [],
        (smoothedBonusCategoryIds) => patchState(store, { smoothedBonusCategoryIds }),
        appSettingsRepository.setSmoothedBonusCategoryIds,
      ),

      setGrossColor: async (grossColor: AccentColorId | undefined): Promise<void> => {
        await appSettingsRepository.setGrossColor(grossColor);
        patchState(store, { grossColor });
      },

      setMainIncomeCategoryId: async (mainIncomeCategoryId: number | undefined): Promise<void> => {
        await appSettingsRepository.setMainIncomeCategoryId(mainIncomeCategoryId);
        patchState(store, { mainIncomeCategoryId });
      },

      /** Blurs every figure on the insight pages while on — Dashboard, Income, Recurring, Explore (TICKET-PRIV-01, widened by TICKET-PRIV-02). */
      setPrivacyMode: async (privacyMode: boolean): Promise<void> => {
        await appSettingsRepository.setPrivacyMode(privacyMode);
        patchState(store, { privacyMode });
      },

      /** The month (1–12) a fiscal year begins in (TICKET-SET-09); read by `RangeStore` to resolve the two fiscal quick ranges (TICKET-STAT-37). */
      setFiscalYearStartMonth: async (fiscalYearStartMonth: number): Promise<void> => {
        await appSettingsRepository.setFiscalYearStartMonth(fiscalYearStartMonth);
        patchState(store, { fiscalYearStartMonth });
      },

      /** Records that a guide's first-visit intro has been shown (TICKET-PUB-08); idempotent. */

      /**
       * Records an applied range (TICKET-STAT-40) — most-recent-first, deduped by its expression
       * pair (re-applying a listed range moves it to the top rather than adding a second row), and
       * capped at 10. Global across pages: one list, not one per page, because a range is worth
       * remembering for having been built, not for where the user was standing.
       */
      recordRecentRange: async (fromExpr: string, toExpr: string): Promise<void> => {
        const withoutDuplicate = (store.recentRanges() ?? []).filter(
          (range) => range.fromExpr !== fromExpr || range.toExpr !== toExpr,
        );
        const recentRanges: RecentRange[] = [{ fromExpr, toExpr }, ...withoutDuplicate].slice(
          0,
          10,
        );
        await appSettingsRepository.setRecentRanges(recentRanges);
        patchState(store, { recentRanges });
      },
    };
  }),
  withHooks({
    onInit(store) {
      // Registers this store for the sign-out wipe (TICKET-AUTH-02), before hydration starts.
      registerStoreReset('AppSettingsStore', store.reset, store.hydrate);

      // Fire-and-forget on first injection instead of app bootstrap (TICKET-PERF-07).
      // `.catch` because nothing awaits this: the failure is already on the store's `error` for the
      // page to render, and un-caught it would be an unhandled rejection too (TICKET-SRV-06).
      void store.hydrate().catch(() => undefined);

      // Applies/clears the `--color-primary`/`--color-primary-content` override as inline styles
      // on <html> — inline style wins over the theme's own CSS-variable declaration by
      // specificity, and clearing it (no accent picked, or a non-default theme active) lets the
      // active theme's own baked-in accent show through untouched (TICKET-SET-02).
      const themeService = inject(ThemeService);
      effect(() => {
        const accent = accentColorById(store.primaryColor());
        const styleId = themeService.style();
        const pair =
          accent && DEFAULT_THEME_STYLE_IDS.includes(styleId)
            ? styleId === 'deformable-dark'
              ? accent.dark
              : accent.light
            : null;

        const rootStyle = document.documentElement.style;
        if (pair) {
          rootStyle.setProperty('--color-primary', pair.primary);
          rootStyle.setProperty('--color-primary-content', pair.primaryContent);
        } else {
          rootStyle.removeProperty('--color-primary');
          rootStyle.removeProperty('--color-primary-content');
        }
      });

      // Keeps `shared/utils/format-settings.ts`'s module-level signals in sync with the store —
      // covers both initial hydration and later edits, so every formatter call site (pipes,
      // dashboard formatters, chart tooltips) reformats without its own wiring. One sync point for
      // symbol/position/locale together (TICKET-SET-03/TICKET-SET-04/TICKET-NG-10 — previously two
      // separate effects, one per module-signal channel).
      effect(() => {
        syncFormatSettings({
          currencySymbol: store.currencySymbol(),
          currencySymbolPosition: store.currencySymbolPosition(),
          locale: store.locale(),
        });
      });
    },
  }),
);
