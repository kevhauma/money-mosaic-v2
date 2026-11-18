# TICKET-SOLID-09 — Client and MCP share one balance formula

- **Area:** Root `shared/` + core/state (`AccountsStore`) + server MCP read tools
- **Released in:** _unreleased_
- **Type:** Refactor
- **Traceability:** CR6-A4 (balance-formula part); FR-STAT-1 (per-account balance) as shown in the app and returned by MCP `get_balances` (read tools of TICKET-MCP-01; `get_balances` itself added untracked in `fb5d1b75`)

## User story

As a user asking an agent for my balances, I want the same figures the Accounts page shows, so the two can never disagree after one side changes how a balance is counted.

## Description

The real bank balance — opening balance plus every transaction amount, joint accounts in full — is written once in `AccountsStore.balancesById` and again in the MCP `get_balances` tool, whose comment says it copies the client. Root `shared/` exists for exactly this: logic both workspaces run. Moving the definition there makes "what counts toward a balance" one function with one spec.

## Current situation (as-is)

- Client: [accounts.store.ts:55-76](../../../src/app/core/state/accounts.store.ts) — `transactionTotalsByAccountId` sums `amount` per account; `balancesById` adds `account.openingBalance`.
- Client history: [account-balance-history.ts:26-50](../../../src/app/core/stats/account-balance-history.ts) — starts a running total at `openingBalance` and adds amounts up to each bucket end.
- Server: [read-tools.ts:55-102](../../../server/src/mcp/read-tools.ts) — `totalsByAccount` (SQL `sum(amount)` per account, optionally `bookingDate <= upTo`) and `getBalances`: `cents(openingBalance + total)`; the docblock (lines 76-79) names the client formula it mirrors.
- Neither side excludes `nullified` rows (a balance is the bank's figure); that agreement is by convention only.

## Desired result (to-be)

- A framework-free module in root `shared/` (e.g. `shared/balance.ts`) exporting `accountBalance(openingBalance, transactionTotal)` and `transactionTotalsByAccount(transactions, upTo?)`, with the rule documented once: all rows count, nullified included, joint at 100%, `bookingDate <= upTo` when given.
- `AccountsStore.balancesById` and `computeAccountBalanceHistory` use it on the client.
- `getBalances` uses `accountBalance` for the addition and either keeps its SQL `sum` (so a 50k-row history isn't loaded into memory) with a comment that the SQL filter must match `transactionTotalsByAccount`, or calls the shared totaller over selected rows. Pick one and justify it in the code; a server spec compares the two either way.
- `shared/` imports nothing, as `server/src/shared-module.spec.ts` enforces.

## Acceptance criteria

- [x] `accountBalance(1000, -250.5)` is 749.5; `transactionTotalsByAccount` over rows dated 2026-01-10 (+100) and 2026-02-10 (−40) with `upTo` 2026-01-31 gives 100 for that account, and 60 without `upTo`; a nullified row is included. (`shared/balance.ts`; `src/app/core/stats/balance.spec.ts` covers each case, plus the `upTo` day itself)
- [x] `AccountsStore.balancesById` and MCP `get_balances` return the same balance for the same seeded data (server spec seeds a joint account at 50% and a nullified row, and asserts the full-amount balance). (`server/src/mcp/read-tools.spec.ts` "adds every transaction…" seeds a joint account at `ownershipShare: 0.5` plus a nullified −20 row and asserts 30.3; `src/app/core/state/accounts.store.spec.ts` "shows a joint account at 50% in full…" hydrates the same rows and asserts the same 30.3)
- [x] `get_balances` history entries match `accountBalance` with the same `upTo`. (`read-tools.spec.ts` "the SQL totals match the shared transactionTotalsByAccount rule…" compares current and four history dates against `cents(accountBalance(opening, transactionTotalsByAccount(rows, upTo)))`; SQL `sum` kept in `read-tools.ts` to avoid loading the history into memory, justified in its docblock)
- [x] No second definition of the opening-plus-sum rule remains in `src/` or `server/src` (grep the two call sites). (grep `openingBalance +` over `src/app` and `server/src` finds only a doc comment in `account-balance-trend.ts`; `AccountsStore` lost its private `transactionTotalsByAccountId`, `computeAccountBalanceHistory` and `getBalances` call `accountBalance`)
- [x] `shared-module.spec.ts` passes (the new module imports nothing). (`shared/balance.ts` imports only `./entities.js`, type-only; suite green in `npm run test:server`)
- [x] `npm --prefix server run lint`, `npm --prefix server run typecheck`, `npm run test:server` pass. (all three green: lint clean, tsc clean, 41 files / 536 tests passed)
- [x] `ng lint`, `ng test`, `ng build --configuration development` pass. (lint clean; 357 files / 4278 tests passed; development build succeeded)
- [x] Verified via the fallow skill and coding-conventions skill. (fallow dead-code against baseline and health complexity gate both exit 0; coding-conventions: re-export from the owning `core/stats` module like `rule-matching`, and its `shared/` line updated to name this kind of shared rule)

## Notes

- The arithmetic is one addition; the value is the single named rule and the cross-workspace spec. Don't grow it into a balance service.
- No visible change, so no browser check.
- `percentDelta` (the other CR6-A4 duplicate) is [TICKET-SOLID-12](./TICKET-SOLID-12-one-percent-delta.md); IBAN normalisation is CAT-14.
