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

- [x] `/wrapped` is lazy-loaded, has no nav-bar item, and works on any date. (`app.routes.ts` `loadChildren` → `WRAPPED_ROUTES` → `loadComponent`; the production build emits its own `wrapped-page-component` lazy chunk; `app.routes.spec.ts` "resolves /wrapped"; `app-shell.component.html` has no `/wrapped` link; the page always resolves `wrappedYearFor(today)` — `wrapped-page.component.spec.ts` runs it on 2026-03-10 and 2026-12-22)
- [x] Only non-`null` cards render, in spec §5 order; the stepper skips hidden ones. (`wrappedCardVms` drops `null` entries — `wrapped-card-vm.spec.ts` "keeps spec §5 order and drops hidden (null) cards"; `wrapped-page.component.spec.ts` "walks only the visible cards" steps through 5 of 9)
- [x] Next/Back buttons and ←/→ move one card; nothing advances on its own. (`wrapped-page.component.spec.ts` "walks only the visible cards with Next/Back … never advances on its own" and "moves one card per ←/→ key press"; there is no timer in the component)
- [x] "Skip to summary" is visible on every card and jumps to the summary, which shows all visible cards at once. (the button sits in the stepper bar outside the card `@if`; `wrapped-page.component.spec.ts` "Skip to summary jumps from any card to every visible card at once" — 5 papers; Next past the last card lands on the same summary)
- [x] The current card is announced to screen readers; stepper controls are labelled `<button>`s. (`<section aria-live="polite" aria-atomic="true">` wraps the card plus an `sr-only` "Card N of M"; Back/Next are `mm-button` → `<button aria-label="Previous card"/"Next card">` — asserted in "walks only the visible cards")
- [x] Card entry fades in, and does not animate under `prefers-reduced-motion: reduce`. (the current card is re-keyed by `@for … track card.kind`, so each step mounts a fresh element with `starting:opacity-0` + `motion-safe:transition-opacity motion-safe:duration-500` — the transition only exists under `motion-safe`; spec "fades a card in only under motion-safe")
- [x] Each card has 2–3 templates; the same year always picks the same template; no copy branches on a category or merchant name. (`CARD_SPECS` in `feature-wrapped/wrapped-card-vm.ts`, `templates[year % length]`; `wrapped-card-vm.spec.ts` "picks the same copy for the same year", "cycles every card through 2–3 distinct templates", "interpolates names as values")
- [x] With privacy mode on, every amount is blurred and percentages/ranks/counts/names are not. (each figure carries `amount`; the template wraps it in `mm-privacy-blur [blurred]="figure.amount && privacy()"`; `wrapped-card-vm.spec.ts` "marks money figures as amounts"; `wrapped-page.component.spec.ts` "blurs every amount under privacy mode" — 7 blurred, all `€`, none a name or `%`. The page header also carries `mm-privacy-toggle`, as the insight pages do)
- [x] Empty year → empty state with a link to Import; mid-year start → "Based on data from …"; December → "so far — until …". (spec cases "shows the empty state with a link to Import", "notes a mid-year start", "labels the December edition". _Implementation note 2026-11-22:_ both dates use the existing `formatDateSpelled`, so they read "12 Jun 2025" / "until 22 Dec 2026" rather than spec §2/§7's year-less "12 Jun" / "22 Dec" — no day-month formatter exists and the year does no harm)
- [x] Opening the page writes today to `AppSettings.wrappedLastViewed` through `AppSettingsStore`/`AppSettingsRepository` — no direct DB access from the component. (`ngOnInit` → `AppSettingsStore.setWrappedLastViewed(today)` → `AppSettingsRepository.setWrappedLastViewed` read-merge-put; additive field in `app-db.ts`, no version bump; specs: page "stamps today as wrappedLastViewed", `app-settings.store.spec.ts`, `app-settings.repository.spec.ts`, export/import round-trip in `data-management.repository.spec.ts`)
- [x] No calculation in components — everything shown comes from `computeYearWrapped`. (the component only wires store signals into `computeYearWrapped` and indexes the result; `wrapped-card-vm.ts` formats and picks copy, with no arithmetic)
- [x] Unit tests cover: hidden cards skipped, keyboard navigation, skip-to-summary, deterministic template choice, privacy blur on amounts only, empty and partial states, `wrappedLastViewed` stamped on open. (`wrapped-card-vm.spec.ts` 5 cases, `wrapped-page.component.spec.ts` 9 cases; full suite 3772/3772)
- [x] No bundle-budget change in `angular.json`; the feature stays out of the eager chunk. (`angular.json` untouched; production build: `wrapped-page-component` lazy chunk 8.82 kB; initial total 853.39 kB vs 852.43 kB with WRAP-01+02 stashed — +1 kB for the route entry and the store setter. The initial-budget warning itself predates this ticket)
- [ ] Live browser check (ask the user first, per CLAUDE.md). — not ticked: browser verification pending, ran headless in ticket-worker
- [x] Verified via the fallow skill and coding-conventions skill. (`fallow health` clean; `fallow dead-code --baseline` reports only `isWrappedBannerVisible`, deliberately unconsumed until TICKET-WRAP-03; conventions: own folder per component, OnPush, `type` VMs in a feature-root `*-vm.ts`, `LoansStore` promoted from `feature-loans/` to `core/state/` now that a second feature reads it, per the store-placement lookup and the project-map's own note, store → repository persistence)

## Notes

- No export, no year picker, no confetti (spec §10).
