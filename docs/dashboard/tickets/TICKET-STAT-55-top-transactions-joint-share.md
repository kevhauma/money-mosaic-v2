# TICKET-STAT-55 — Biggest transactions ignore joint-account shares and stats exclusions

- **Area:** Dashboard (core/stats)
- **Released in:** _unreleased_
- **Type:** Bug fix
- **Traceability:** FR-STAT-12; consistency with TICKET-STAT-47 (`classifyForStats`)

## User story

As a user with a joint account, I want the Dashboard's biggest transactions counted at my share, like every other Dashboard figure, so a €1,000 shared payment doesn't outrank my own €700 purchase when only €500 of it was mine.

## Description

The "Biggest transactions" panel uses its own filter instead of the shared stats classifier, so it disagrees with the rest of the Dashboard: joint-account rows count at full value, and nullified rows and `neutral`-category rows can appear.

## Current situation (as-is)

- [top-transactions.ts:28-50](../../../src/app/core/stats/top-transactions.ts) — `computeTopTransactions` filters on `transferId`/`isSavingsMovement` and `amount < 0` itself. It never calls `classifyForStats`, so:
  - joint rows are not weighted by `ownershipShare`/`coOwners`/`attributionOverride` (the docblock states "The joint modes don't change this list: it already shows raw amounts");
  - `nullified` rows are not excluded;
  - `neutral`-category rows are not excluded.
- Every other Dashboard aggregation goes through [classify-for-stats.ts](../../../src/app/core/stats/classify-for-stats.ts) (TICKET-STAT-47).
- Consumers: [top-transactions-panel](../../../src/app/feature-dashboard/components/top-transactions-panel/top-transactions-panel.component.ts) via [stats.store.ts](../../../src/app/feature-dashboard/stats.store.ts).

## Desired result (to-be)

- `computeTopTransactions` ranks expenses by `classifyForStats`'s `expense` results, so exclusions and joint weighting match the rest of the Dashboard in every `StatsMode` (`share`, `raw`, `cashflow`).
- The panel shows the user's share as the ranked amount and indicates when it differs from the booked amount (e.g. "€500 of €1,000").

## Acceptance criteria

- [x] Ranking uses the classifier's amount: a €1,000 joint expense at 50% ranks as €500 under `share`. (`computeTopTransactions` in `src/app/core/stats/top-transactions.ts` now ranks `classifyExpenses` — a new helper in `classify-for-stats.ts`, also used by Year wrapped — and returns `{ transaction, amount }`; spec `top-transactions.spec.ts` "ranks a joint expense at the user's share under 'share'" expects €700 own then €500 joint)
- [x] Nullified rows and `neutral`-category rows never appear. (specs "never lists a nullified row, in any mode" and "never lists a neutral-category row on the Dashboard" in `top-transactions.spec.ts`)
- [x] `raw` mode ranks by the full booked amount; `cashflow` keeps TICKET-ACC-14's behaviour (transfers and savings movements included). (specs "ranks a joint expense at its full booked amount under 'raw'" and "keeps transfer legs, savings movements and the full joint amount under 'cashflow'"; `stats-scope.spec.ts` account-detail cases still pass on the new shape)
- [x] When the share differs from the booked amount, the panel shows both. (`top-transactions-panel` VM gains `formattedBookedAmount`, rendered as a muted "of €1.000,00" line under the share, both through `mm-privacy-blur`; panel spec "ranks a joint expense at the user's share and shows the booked amount beside it")
- [x] The docblock no longer claims the joint modes don't affect the list. (`computeTopTransactions` docblock rewritten: share/raw/cashflow amounts described)
- [x] Unit tests cover: joint share vs. full value, nullified excluded, neutral excluded, `raw` and `cashflow` modes, the existing tie-break. (`src/app/core/stats/top-transactions.spec.ts`, 14 cases incl. "breaks ties on equal amount by booking date descending"; full `ng test` 320 files / 3794 tests green)
- [ ] Live browser check (ask the user first, per CLAUDE.md). — not ticked: browser verification pending, ran headless in ticket-worker
- [x] Verified via the fallow skill and coding-conventions skill. (`fallow dead-code --baseline` and `fallow health --complexity` both exit 0; diff checked against coding-conventions: VM-resolved display facts, `mm-privacy-blur` on every amount, `withCleanFormatSettings` in the panel spec)

## Notes

- Numbered 55 because STAT-48..54 already exist on `feature/v3-server-accounts`; IDs are unique per prefix across the project.
- Year wrapped (TICKET-WRAP-01) deliberately does not depend on this fix — it ranks through `classifyForStats` directly.
