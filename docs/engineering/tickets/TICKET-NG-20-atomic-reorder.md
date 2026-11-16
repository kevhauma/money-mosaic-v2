# TICKET-NG-20 — Moving an account or category saves both positions atomically

- **Area:** Entity stores (core/state) + data access + server routes
- **Released in:** _unreleased_
- **Type:** Bug fix
- **Traceability:** CR6-20 (non-atomic write part); fixes TICKET-ACC-04 / TICKET-CAT-03 reorders the way `PATCH /goals/sort-order` already makes goal reorders atomic

## User story

As a user reordering accounts or categories on a flaky connection, I want a move to either happen completely or not at all, so two rows never end up claiming the same position.

## Description

A move writes two `sortOrder`s (and the first time, a backfill for every row without one) as independent PATCH requests via `Promise.all`. If one fails, the other has already landed and two rows share a value, which then breaks later swaps (see TICKET-NG-17). Goals already solve this with one bulk request applied in one server transaction.

## Current situation (as-is)

- [accounts.store.ts:255-260](../../../src/app/core/state/accounts.store.ts) — `moveAccount`: `Promise.all(updates.map((u) => store.updateAccount(u.id, { sortOrder: u.sortOrder })))`.
- [categories.store.ts:114-119](../../../src/app/core/state/categories.store.ts) — `moveCategory`: the same.
- Reference: [goals.repository.ts:28-31](../../../src/app/core/data-access/goals.repository.ts) `bulkUpdateSortOrder` → `PATCH /goals/sort-order`, handled in [goals.ts:21-55](../../../server/src/routes/goals.ts) inside one `db.transaction`, 404-ing the whole batch on any id the user doesn't own; [goals.store.ts:59-67](../../../src/app/core/state/goals.store.ts) patches the store after it resolves.

## Desired result (to-be)

- `PATCH /accounts/sort-order` and `PATCH /categories/sort-order`, applied in one transaction and scoped to the session's user like the goals route. The validation and transaction body move into one helper shared by the three routes, not copied.
- `AccountsRepository.bulkUpdateSortOrder` / `CategoriesRepository.bulkUpdateSortOrder` (no-op on an empty list), and `moveAccount`/`moveCategory` send one request and patch the store only after it succeeds.

## Acceptance criteria

- [x] Moving an account sends exactly one request (`PATCH /api/accounts/sort-order`) carrying every update; same for categories. (`moveAccount`/`moveCategory` now call `AccountsRepository`/`CategoriesRepository.bulkUpdateSortOrder` once and never `update` — "persists moveAccount/moveCategory as one atomic sortOrder swap…" in `accounts.store.spec.ts`/`categories.store.spec.ts` assert one call with the whole list; "bulkUpdateSortOrder sends the whole reorder as one request" in `accounts.repository.spec.ts`/`categories.repository.spec.ts` assert the single `PATCH /api/<name>/sort-order` via `withApiTesting`, plus no request at all for an empty list)
- [x] Server: a batch containing another user's id answers 404 and changes no row (spec for accounts and categories). (`server/src/routes/sort-order.spec.ts` "answers 404 and applies none of it when one row belongs to another user", run for `/api/accounts` and `/api/categories`; the caller's own row listed first, so the rollback is what keeps it unchanged)
- [x] Server: a non-integer `sortOrder` answers 400 and changes no row. (`sort-order.spec.ts` "answers 400 for a non-integer sortOrder and writes nothing" — a valid entry followed by `1.5`, for both routes)
- [x] A rejected request leaves the client store unchanged. (stores patch only after `bulkUpdateSortOrder` resolves; "leaves the order untouched when the reorder request is rejected (TICKET-NG-20)" in both store specs)
- [x] The goals route behaves as before (existing `goals.spec.ts` passes) after moving to the shared helper. (validation + transaction body moved verbatim from `goals.ts` into `server/src/routes/sort-order.ts` `sortOrderHandler(db, table)`, mounted by goals, accounts and categories; `goals.spec.ts` unchanged, 3/3 pass. The handler is per table, so a later `PATCH /rules/priority` can generalise the column without touching these routes)
- [x] Writes go through repositories; no component calls the API. (stores call the new repository methods; no component changed; `server/src/routes/api.spec.ts` maps both new methods to their endpoints and `repository-surface.spec.ts` pins them)
- [x] `npm --prefix server run lint`, `npm --prefix server run typecheck`, `npm run test:server` pass. (lint clean, typecheck clean, 41 files / 532 tests pass)
- [x] `ng lint`, `ng test`, `ng build --configuration development` pass. (lint clean; 354 files / 4216 tests pass; build succeeds — its only warning, NG8113 in `IncomeSettingsPageComponent`, is in a file this ticket does not touch)
- [x] `server/README.md` endpoint list gains the two routes. (the Goals bullet under "The entity API" now lists goals, accounts and categories `PATCH …/sort-order`)
- [ ] Live browser check: reorder accounts and categories; the order survives a reload. — not ticked: browser check waived by the user for this batch (ran headless in ticket-worker)
- [x] Verified via the fallow skill and coding-conventions skill. (`fallow dead-code --baseline` and `fallow health --complexity` both exit 0; matches coding-conventions: stores await the repository before patching, the repository surface change is pinned in `repository-surface.spec.ts`, request-shape specs use `withApiTesting`)

## Notes

- `moveRule` ([rules.store.ts:78-88](../../../src/app/feature-categories/rules.store.ts)) has the same two-PATCH pattern on `priority`; not in this ticket's scope, but the shared helper should not preclude a `PATCH /rules/priority` later.
- No schema change; no migration.
- Siblings from CR6-20: [TICKET-NG-17](./TICKET-NG-17-reorder-ties-renumbered.md), [TICKET-NG-18](./TICKET-NG-18-reorder-within-visible-list.md), [TICKET-NG-19](./TICKET-NG-19-accounts-store-no-raw-remove.md).
