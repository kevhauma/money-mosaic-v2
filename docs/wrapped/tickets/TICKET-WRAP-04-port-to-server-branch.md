# TICKET-WRAP-04 — Port year wrapped to the server branch

- **Area:** Year wrapped (server, core/ui-preferences)
- **Released in:** _unreleased_
- **Type:** Feature
- **Traceability:** [spec.md](../spec.md) §9; follows TICKET-SRV-10 (interface state lives in `uiPreferences`)

## User story

As a user of the self-hosted server build, I want year wrapped there too, with its "already seen" flag saved to my account, so the recap and its banner behave the same on every device I sign in from.

## Description

Year wrapped ships on `main` (browser-only, IndexedDB). This ticket brings it to `feature/v3-server-accounts`, where every byte of user data — interface state included — lives on the server, scoped to the signed-in account.

## Current situation (as-is)

- On `main`, `wrappedLastViewed` is an additive field on `AppSettings` in IndexedDB (TICKET-WRAP-02/-03).
- On the server branch, interface flags (theme, landing-page, backup-reminder) live in the per-account `uiPreferences` row (`server/src/schema/ui-preferences.ts`, TICKET-SRV-10), read and written through `UiPreferencesService` / `UiPreferencesRepository`. No `localStorage`, `sessionStorage` or IndexedDB on that branch.
- `main` has been merged into the server branch before (TICKET-SRV-13, merge commit `83c7ca36`).

## Desired result (to-be)

- `main` merged into `feature/v3-server-accounts`.
- `wrappedLastViewed` is a nullable column on the `uiPreferences` table, added through a new Drizzle migration, with the shared entity type and the repository updated.
- The banner, the page and the Settings link read and write it through the `uiPreferences` path instead of `AppSettings`; the `AppSettings` field is gone on this branch.

## Acceptance criteria

- [x] `main` is merged into `feature/v3-server-accounts` with conflicts resolved. (`git merge --no-ff --no-commit main`, merge-base `c06d104e`, left staged for the merge commit. Import-side conflicts (IMP-16 and the transfer-counterpart commit, both already on this branch in a later form) kept this branch's side; generated dependency graphs kept ours, then regenerated; `app-db.ts` stays deleted; `year-over-year.ts` keeps this branch's shape and `year-wrapped.ts` imports `percentDelta` from `percent-delta.ts` (TICKET-SOLID-12); `computeTopTransactions` takes STAT-55's `classifyExpenses` body, which keeps ACC-14's cashflow behaviour and STAT-54's nullified rule through `classifyForStats`; `LoansStore` lands in `core/state` with this branch's server changes; changelog, dashboard overview, project-map and the dashboard template are unions.)
- [x] `server/src/schema/ui-preferences.ts` gains `wrappedLastViewed`; `npm run server:migrate` generated a new migration, renamed descriptively with its `tag` updated in `server/drizzle/meta/_journal.json`; no shipped migration edited. (`wrappedLastViewed: text('wrappedLastViewed')`, nullable; generated `0005_peaceful_luke_cage.sql` renamed to [0005_ui_preferences_wrapped_last_viewed.sql](../../../server/drizzle/0005_ui_preferences_wrapped_last_viewed.sql), one `ALTER TABLE … ADD`; journal idx 5 tag updated; 0000–0004 untouched. `DATA_SCHEMA_VERSION` raised 18 → 19 in `server/src/routes/data.ts`, as its own comment requires for a change to what an export carries.)
- [x] The column is scoped by the session's `userId` like the rest of the row — never taken from a body, query or path. (No route change: `uiPreferences` is served by the generic `createSettingsRouter`, which reads and writes `where userId = authUserOf(req).id`; `server/src/routes/settings.spec.ts` "keeps one user's date invisible to another".)
- [x] The shared entity type and `UiPreferencesRepository` carry the field; components and stores never call the API directly. (`shared/entities.ts` `UiPreferences.wrappedLastViewed`, `DEFAULT_UI_PREFERENCES` in `shared/seed-data.ts`; `UiPreferencesRepository.setWrappedLastViewed` (one-field PATCH, pinned in `ui-preferences.repository.spec.ts` and `server/src/routes/api.spec.ts`); `UiPreferencesService.wrappedLastViewed` / `markWrappedViewed`; `wrapped-banner` and `wrapped-page` inject the service only.)
- [x] Nothing on this branch reads or writes `wrappedLastViewed` via IndexedDB, `localStorage` or `sessionStorage`. (`app-db.ts` stays deleted; the field and `setWrappedLastViewed` are removed from `AppSettingsRepository`/`AppSettingsStore` and their specs (both back to this branch's pre-merge shape); grep of `src/` for `appDb`/`wrappedLastViewed` finds only the `uiPreferences` path.)
- [x] Server tests cover: reading the default (null), writing a date, one user's value invisible to another. (`server/src/routes/settings.spec.ts` › `/api/settings/uiPreferences` › `wrappedLastViewed`: "reads as never seen, both with no row and with a row that never set it", "stores the date it is given", "keeps one user's date invisible to another".)
- [x] Client specs from TICKET-WRAP-02/-03 pass against the `uiPreferences` path. (`wrapped-page.component.spec.ts` and `wrapped-banner.component.spec.ts` now provide `fakeUiPreferences(...)` and assert `setWrappedLastViewed` on its repository; `ui-preferences.service.spec.ts` covers `markWrappedViewed` and the restored value.)
- [x] `ng lint`, `ng test`, `ng build --configuration development`, `npm --prefix server run lint`, `npm --prefix server run typecheck`, `npm run test:server` all pass. (2026-11-22: lint clean; `ng test` 362 files / 4376 tests; dev build OK; server lint and typecheck clean; server 41 files / 539 tests.)
- [ ] Live browser check (ask the user first, per CLAUDE.md). — not ticked: browser verification pending, ran headless in ticket-worker.
- [x] Verified via the fallow skill and coding-conventions skill. (Both fallow CI gates exit 0. Conventions: persistence through the repository and a `core/` service, a shared `*.testing.ts` fake in specs, and `todayIso` from `@/shared/utils` (local date, TICKET-SOLID-08) in place of main's UTC copies in the two wrapped components.)

## Notes

- Never merge the server branch back into `main` — `main` stays browser-only.
- `WRAP` IDs don't collide with anything on the server branch (spec §9).
