# TICKET-WRAP-02 — The `/wrapped` page: stepper, cards and summary

- **Area:** Year wrapped (feature-wrapped)
- **Released in:** _unreleased_
- **Type:** Feature
- **Traceability:** [spec.md](../spec.md) §1, §3.3, §4, §7, §8

## User story

As a user, I want to step through my year's highlights one card at a time and then see them all together, so the recap feels like an event rather than another report.

## Description

The page that renders TICKET-WRAP-01's cards: a lazy `/wrapped` route with a manual stepper, a "Skip to summary" shortcut, a summary view, cheeky-but-kind copy templates, privacy-mode blurring and the empty/partial-data states. Opening it stamps `wrappedLastViewed`.

## Current situation (as-is)

- No `/wrapped` route; routes live in [app.routes.ts](../../../src/app/app.routes.ts).
- No carousel/story component and no carousel library. The closest pattern is the import wizard's daisyUI steps band (TICKET-IMP-09).
- [privacy-blur](../../../src/app/shared/ui/privacy-blur/privacy-blur.component.ts) already blurs figures when `AppSettings.privacyMode` is on.
- [AppSettings](../../../src/app/core/data-access/app-db.ts) gains fields additively (no Dexie version bump); written through [AppSettingsStore](../../../src/app/core/state/app-settings.store.ts) → [AppSettingsRepository](../../../src/app/core/data-access/app-settings.repository.ts).

## Desired result (to-be)

- New `src/app/feature-wrapped/` with an `index.ts` barrel and a lazy `wrapped` route.
- The page feeds `computeYearWrapped` for `wrappedYearFor(today)` and renders its non-`null` cards in order.
- Manual stepper: Next/Back buttons and ←/→ keys, no auto-advance; "Skip to summary" always visible; the summary shows every visible card together.
- 2–3 copy templates per card, chosen by `year % templates.length`; names are interpolated as values only (spec §1).
- Amounts go through `privacy-blur`; percentages, ranks, counts and names stay visible.
- Empty state linking to Import when the year has no data; a "Based on data from <date>" note for a mid-year start; a "so far — until <date>" label in the December edition.
- New additive field `AppSettings.wrappedLastViewed: string | undefined`, set to today when the page opens.

## Acceptance criteria

- [ ] `/wrapped` is lazy-loaded, has no nav-bar item, and works on any date.
- [ ] Only non-`null` cards render, in spec §5 order; the stepper skips hidden ones.
- [ ] Next/Back buttons and ←/→ move one card; nothing advances on its own.
- [ ] "Skip to summary" is visible on every card and jumps to the summary, which shows all visible cards at once.
- [ ] The current card is announced to screen readers; stepper controls are labelled `<button>`s.
- [ ] Card entry fades in, and does not animate under `prefers-reduced-motion: reduce`.
- [ ] Each card has 2–3 templates; the same year always picks the same template; no copy branches on a category or merchant name.
- [ ] With privacy mode on, every amount is blurred and percentages/ranks/counts/names are not.
- [ ] Empty year → empty state with a link to Import; mid-year start → "Based on data from …"; December → "so far — until …".
- [ ] Opening the page writes today to `AppSettings.wrappedLastViewed` through `AppSettingsStore`/`AppSettingsRepository` — no direct DB access from the component.
- [ ] No calculation in components — everything shown comes from `computeYearWrapped`.
- [ ] Unit tests cover: hidden cards skipped, keyboard navigation, skip-to-summary, deterministic template choice, privacy blur on amounts only, empty and partial states, `wrappedLastViewed` stamped on open.
- [ ] No bundle-budget change in `angular.json`; the feature stays out of the eager chunk.
- [ ] Live browser check (ask the user first, per CLAUDE.md).
- [ ] Verified via the fallow skill and coding-conventions skill.

## Notes

- No export, no year picker, no confetti (spec §10).
