# TICKET-NG-18 — Reorder swaps within the visible list, not with hidden archived rows

- **Area:** Entity stores (core/state) + accounts/categories pages
- **Released in:** _unreleased_
- **Type:** Bug fix
- **Traceability:** CR6-20 (hidden-neighbour part); fixes the reorder controls of TICKET-ACC-04 / TICKET-ACC-09 and TICKET-CAT-03

## User story

As a user with "show archived" off, I want the up/down arrows to swap the account or category with the one I can see next to it, so a click never seems to do nothing because it swapped with something hidden.

## Description

The stores swap with the neighbour in the full list, archived rows included, while the pages show only active rows by default. When the neighbour is archived, the click moves the item past an invisible row and the visible order doesn't change.

## Current situation (as-is)

- [accounts.store.ts:255-260](../../../src/app/core/state/accounts.store.ts) — `moveAccount` runs `computeReorderUpdates(store.accounts(), …)` over every account. The page lists `activeAccounts()` unless "show archived" is on ([accounts-overview.component.ts:68-74](../../../src/app/feature-accounts/components/accounts-overview/accounts-overview.component.ts), [account-list-order.ts](../../../src/app/feature-accounts/account-list-order.ts)).
- [categories.store.ts:114-119](../../../src/app/core/state/categories.store.ts) — `moveCategory` uses `store.categories()`. [categories-overview.component.ts:102-122](../../../src/app/feature-categories/components/categories-overview/categories-overview.component.ts) shows `activeCategories()` by default and documents that `isFirst`/`isLast` are measured against the full list "so the reorder arrows still refer to the order actually being edited" — so the first visible row can show an enabled up arrow that swaps with a hidden archived row.
- Example: categories Food (active), Old (archived), Fuel (active); archived hidden. Up on Fuel swaps Fuel with Old; the page still shows Food, Fuel.
- Rules are not affected: they have no archived state, and reordering is disabled while a filter hides rows ([rules-overview.component.ts:102-107](../../../src/app/feature-categories/components/rules-overview/rules-overview.component.ts)).

## Desired result (to-be)

- `moveAccount`/`moveCategory` take the list the user is looking at (or a "visible only" flag) and swap with the nearest _visible_ neighbour; hidden rows keep their positions relative to each other.
- `isFirst`/`isLast` (and the accounts page's equivalent) are measured against the visible list, so an arrow is disabled exactly when the item is first/last on screen.

## Acceptance criteria

- [x] Food, Old (archived), Fuel with archived hidden: up on Fuel shows Fuel, Food; Old keeps its place between them in the full order. (`computeReorderUpdates` in [sortable.ts](../../../src/app/shared/utils/sortable.ts) takes an `isVisible` predicate and swaps with the nearest visible row; `CategoriesStore.moveCategory(id, direction, includeArchived)` passes `!archived` when the page hides archived, and the page passes `showArchived()`. Specs: `categories.store.spec.ts` "archived hidden: up on Fuel swaps it with Food…" (writes Fuel=0, Food=2, full order Fuel, Old, Food); `categories-overview.component.spec.ts` "archived hidden: up on Fuel shows Fuel, Food…" (rendered rows); `sortable.spec.ts` "computeReorderUpdates within the visible rows (TICKET-NG-18)", which also covers a renumber giving the hidden row a fresh, untied value.)
- [x] With "show archived" on, the same click swaps Fuel with Old, as today. (`categories.store.spec.ts` "archived shown: up on Fuel swaps it with Old, as before"; `categories-overview.component.spec.ts` "archived shown: up on Fuel swaps it with Old…" → Food, Fuel, Old.)
- [x] The first visible row's up arrow and the last visible row's down arrow are disabled, with archived rows hidden or shown. (Categories: `categoryRows` in [categories-overview.component.ts](../../../src/app/feature-categories/components/categories-overview/categories-overview.component.ts) now measures `isFirst`/`isLast` by index in `visibleCategories()`; both component specs above assert the flags hidden and shown. Accounts: see the next line.)
- [x] Same behaviour on the accounts page (whose visual order is the reverse of the stored order, TICKET-ACC-09). (`AccountsStore.moveAccount` always swaps with the nearest account in the **same archived state** — no flag needed, since the page lists active and archived accounts as two separate runs ([account-list-order.ts](../../../src/app/feature-accounts/account-list-order.ts)) and a hidden archived account can't be clicked. Implementation note, 2026-11-16: with "show archived" on, a swap across those runs would never show on screen, so each run's ends count as ends — the last active card's down arrow and the first archived card's up arrow are disabled too ([accounts-overview.component.ts](../../../src/app/feature-accounts/components/accounts-overview/accounts-overview.component.ts) `accountCards`). Specs: `accounts.store.spec.ts` "swaps an active account with the nearest active one, past an archived account" and "moves an archived account only among the archived ones"; `accounts-overview.component.spec.ts` "skips a hidden archived account: a visual "up" swaps with the card above it" and "with archived shown, each run’s ends disable their arrows".)
- [x] Writes go through the stores' repositories; no component calls the API. (Both moves still write via `updateAccount`/`updateCategory` → `AccountsRepository`/`CategoriesRepository.update`; the components only call the stores. The store specs assert the `repository.update` calls.)
- [x] Store and component specs cover the cases above. (`sortable.spec.ts`, `categories.store.spec.ts`, `accounts.store.spec.ts`, `categories-overview.component.spec.ts`, `accounts-overview.component.spec.ts` — cases named on the lines above.)
- [x] `ng lint`, `ng test`, `ng build --configuration development` pass. (2026-11-16: lint clean; 354 files / 4210 tests passed; development build complete.)
- [ ] Live browser check: archive a middle category, hide archived, move the row below it up; it visibly moves. — not ticked: the user waived the browser check for this batch; ran headless in ticket-worker. The component spec "archived hidden: up on Fuel shows Fuel, Food…" covers the same scenario against the rendered rows.
- [x] Verified via the fallow skill and coding-conventions skill. (2026-11-16: `fallow dead-code --baseline` and `fallow health --complexity` both exit 0; reviewed against coding-conventions — stores write through repositories, components only call stores, pure logic tested without TestBed in `sortable.spec.ts`.)

## Notes

- Siblings from CR6-20: [TICKET-NG-17](./TICKET-NG-17-reorder-ties-renumbered.md) (ties), [TICKET-NG-20](./TICKET-NG-20-atomic-reorder.md) (atomic writes).
