# TICKET-WRAP-03 — Dashboard banner and Settings link

- **Area:** Year wrapped (feature-wrapped, feature-dashboard, feature-settings)
- **Released in:** _unreleased_
- **Type:** Feature
- **Traceability:** [spec.md](../spec.md) §3.1, §3.2

## User story

As a user, I want a nudge on the Dashboard when my year's recap is ready, and a permanent way to find it in Settings, so I don't miss it in winter and can still open it in summer.

## Description

The two ways into `/wrapped`: a Dashboard banner shown Dec 1 – end of February (once per edition, until viewed or dismissed), and an always-present link in Settings → Reporting.

## Current situation (as-is)

- The Dashboard page is [dashboard-overview](../../../src/app/feature-dashboard/components/dashboard-overview/dashboard-overview.component.ts); it has no seasonal banner.
- Settings → Reporting is [settings-reporting-section](../../../src/app/feature-settings/components/settings-reporting-section/settings-reporting-section.component.ts).
- Every other dismiss in the app is per-visit component state ([app-db.ts](../../../src/app/core/data-access/app-db.ts), the `seenGuideSlugs` docblock); this one is persisted on purpose — a banner returning on every reload for three months would nag.

## Desired result (to-be)

- A banner component in `feature-wrapped`, exported through its barrel and placed at the top of the Dashboard, visible iff `isWrappedBannerVisible(today, wrappedLastViewed, hasData)` (TICKET-WRAP-01).
- Banner text names the year and, in December, says it's a preview ("Your 2026 so far is wrapped →"); clicking it opens `/wrapped`; its ✕ stamps `wrappedLastViewed` with today.
- A "Year wrapped — <year>" link in Settings → Reporting, always shown, using `wrappedYearFor(today)`.

## Acceptance criteria

- [x] The banner shows from Dec 1 through the end of February and never March–November. (`WrappedBannerComponent.visible` is `isWrappedBannerVisible(today, …)`; `wrapped-banner.component.spec.ts` table: shown on 2026-12-01, 12-31, 01-01, 02-28; hidden on 03-01, 07-15, 11-30)
- [x] The banner is hidden once `/wrapped` has been opened or ✕ pressed in the current edition, and comes back for the January edition after a December view. (both write `wrappedLastViewed`, the page via its `ngOnInit` from TICKET-WRAP-02 and ✕ via `dismiss()`; `wrapped-banner.component.spec.ts` "stays hidden once this edition has been viewed" (12-02 view, 12-20 today), "comes back for the January edition after a December view" (2025-12-10 view, 2026-01-05 today), "✕ stamps today … and hides the banner")
- [x] The banner is hidden when the wrapped year has no transactions. (`hasData` = any `TransactionsStore` booking inside `wrappedYearFor(today)`'s from/to, a cheap scan rather than `computeYearWrapped`; `wrapped-banner.component.spec.ts` "stays hidden when the wrapped year has no transactions")
- [x] ✕ writes `wrappedLastViewed` through `AppSettingsStore`/`AppSettingsRepository`. (`dismiss()` → `AppSettingsStore.setWrappedLastViewed(today)` → `AppSettingsRepository.setWrappedLastViewed`; `wrapped-banner.component.spec.ts` asserts the faked repository's `setWrappedLastViewed` was called exactly once with '2026-12-05')
- [x] The banner is keyboard-reachable, and ✕ has an accessible label. (the link is an `mm-button link` → native `<a href="/wrapped">` and ✕ is a native `<button aria-label="Dismiss the year wrapped banner">`, the icon `aria-hidden`; `wrapped-banner.component.spec.ts` "is two native, keyboard-reachable controls …")
- [x] Settings → Reporting shows "Year wrapped — <year>" all year, linking to `/wrapped`, with the year from `wrappedYearFor`. (`SettingsReportingSectionComponent.wrappedLinkLabel` from `wrappedYearFor(todayIso()).year`, rendered unconditionally as an `mm-button variant="link" link="/wrapped"` under a "Your year in review" fieldset; `settings-reporting-section.component.spec.ts` "the year-wrapped link" block: 2026-12-05 → 2026, 2026-07-15 → 2025, 2027-01-02 → 2026)
- [x] The Dashboard imports the banner through `@/feature-wrapped`, not by deep path. (`dashboard-overview.component.ts` `import { WrappedBannerComponent } from '@/feature-wrapped'`; `<app-wrapped-banner />` sits right under the page header. The dev build keeps `wrapped-page-component` in its own 24 kB lazy chunk; the barrel, routes plus banner, is a 5 kB lazy chunk, not in `main.js`)
- [x] Unit tests cover: banner visible/hidden by date and by `wrappedLastViewed`, ✕ persisting, Settings link label per month (December vs. other months). (`wrapped-banner.component.spec.ts` 14 cases; `settings-reporting-section.component.spec.ts` +3 cases; full suite 3789/3789)
- [ ] Live browser check (ask the user first, per CLAUDE.md). — not ticked: browser verification pending, ran headless in ticket-worker
- [x] Verified via the fallow skill and coding-conventions skill. (`fallow dead-code --baseline … --fail-on-issues` exit 0, so `isWrappedBannerVisible` now has its consumer; `fallow health --complexity …` exit 0; conventions: the component has its own folder, OnPush, `inject()`, signals; display text resolved in the class; cross-feature import through the barrel; house `mm-alert`/`mm-button` primitives with layout utilities only; persistence goes store → repository)

## Notes

- Visibility logic lives in TICKET-WRAP-01's pure helper — the component only reads it.
