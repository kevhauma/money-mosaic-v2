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

- [ ] The banner shows from Dec 1 through the end of February and never March–November.
- [ ] The banner is hidden once `/wrapped` has been opened or ✕ pressed in the current edition, and comes back for the January edition after a December view.
- [ ] The banner is hidden when the wrapped year has no transactions.
- [ ] ✕ writes `wrappedLastViewed` through `AppSettingsStore`/`AppSettingsRepository`.
- [ ] The banner is keyboard-reachable, and ✕ has an accessible label.
- [ ] Settings → Reporting shows "Year wrapped — <year>" all year, linking to `/wrapped`, with the year from `wrappedYearFor`.
- [ ] The Dashboard imports the banner through `@/feature-wrapped`, not by deep path.
- [ ] Unit tests cover: banner visible/hidden by date and by `wrappedLastViewed`, ✕ persisting, Settings link label per month (December vs. other months).
- [ ] Live browser check (ask the user first, per CLAUDE.md).
- [ ] Verified via the fallow skill and coding-conventions skill.

## Notes

- Visibility logic lives in TICKET-WRAP-01's pure helper — the component only reads it.
