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

- [ ] `main` is merged into `feature/v3-server-accounts` with conflicts resolved.
- [ ] `server/src/schema/ui-preferences.ts` gains `wrappedLastViewed`; `npm run server:migrate` generated a new migration, renamed descriptively with its `tag` updated in `server/drizzle/meta/_journal.json`; no shipped migration edited.
- [ ] The column is scoped by the session's `userId` like the rest of the row — never taken from a body, query or path.
- [ ] The shared entity type and `UiPreferencesRepository` carry the field; components and stores never call the API directly.
- [ ] Nothing on this branch reads or writes `wrappedLastViewed` via IndexedDB, `localStorage` or `sessionStorage`.
- [ ] Server tests cover: reading the default (null), writing a date, one user's value invisible to another.
- [ ] Client specs from TICKET-WRAP-02/-03 pass against the `uiPreferences` path.
- [ ] `ng lint`, `ng test`, `ng build --configuration development`, `npm --prefix server run lint`, `npm --prefix server run typecheck`, `npm run test:server` all pass.
- [ ] Live browser check (ask the user first, per CLAUDE.md).
- [ ] Verified via the fallow skill and coding-conventions skill.

## Notes

- Never merge the server branch back into `main` — `main` stays browser-only.
- `WRAP` IDs don't collide with anything on the server branch (spec §9).
