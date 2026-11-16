# TICKET-SRV-21 — The server skips already-present fingerprints on import commit

- **Area:** Server
- **Released in:** _unreleased_
- **Type:** Bug fix
- **Traceability:** FR-IMP-6 (de-duplication), FR-IMP-7 (batch counts), TICKET-IMP-14 (import-anyway); CR6-18, part, and CR6-A4 ([code review](../../releases/v3_code_review_2/code-review.md))

## User story

As someone importing a bank file, I want the same rows committed twice, for example from two open tabs, to land only once, so my balances never double.

## Description

Duplicate detection runs only in the browser. It reads the account's stored fingerprints before posting the commit, and the server inserts whatever it is sent. Two commits of the same file that overlap in time both pass the browser's check, so every row is inserted twice.

## Current situation (as-is)

- `ImportService.commitImport` in [`import.service.ts`](../../../src/app/core/import/import.service.ts) (from line 189):
  - reads the account's transactions with `getByAccount`;
  - partitions the rows with `partitionByFingerprint` (lines 97–136);
  - posts the accepted rows to `/import/commit`.
- `POST /import/commit` in [`import.ts`](../../../server/src/routes/import.ts) (lines 141–172) inserts every row it is sent through `insertImported` (lines 96–111). It never looks at fingerprints.
- `transactions_userId_fingerprint_idx` ([`transactions.ts`](../../../server/src/schema/transactions.ts) line 75) is a plain index, not a unique one, so SQLite doesn't refuse the second copy either.
- Accepted rows always carry a fingerprint the account doesn't hold yet, including "import anyway" rows (TICKET-IMP-14). `partitionByFingerprint` walks past every stored occurrence key (`<fingerprint>|<n>`). So a stored match at commit time can only mean another commit got there first.

## Desired result (to-be)

- Inside the commit transaction, the server skips any submitted row whose fingerprint the user already holds **for that account**. That is the same scope as the client's `getByAccount` check.
- The skipped rows are counted. The stored batch's `rowsAdded` and `rowsDuplicate` match what was actually inserted and skipped, and the response's `addedTransactions` and `duplicateCount` say the same, so the client store and the import history agree.
- A commit whose rows are all skipped still records its batch, with 0 added.
- Rows that are new are inserted exactly as today. The backfill patches are unchanged.

## Acceptance criteria

> **Implementation note (2026-11-16).** "Already holds the fingerprint" is decided the way the client decides it since TICKET-IMP-24, not by matching stored `fingerprint` strings: legacy rows carry a raw-IBAN hash, and an undo leaves gaps in occurrence numbers (stored `|1`, `|3`), so a string match would drop a row the client rightly sent as new. The server recomputes each existing row's base fingerprint from its stored columns, counts them per base, and skips a submitted `<base>|<n>` when `n <=` that count. To hash identically, `computeFingerprint` and `normalizeIban` moved from `src/app/shared/utils/` into the repo-root `shared/` workspace (`shared/fingerprint.ts`, `shared/iban.ts`), re-exported from their old paths like `shared/rule-matching.ts`. No schema change.

- [x] Posting the same commit body twice inserts each transaction once. The second batch reports 0 added and all rows as duplicates. (`import.spec.ts` → new case "skips rows whose fingerprint the account already holds".) (`server/src/routes/import.spec.ts` › rows the account already holds (TICKET-SRV-21) › skips rows whose fingerprint the account already holds: second commit answers `addedTransactions: []`, `duplicateCount: 2`, batch `rowsAdded: 0, rowsDuplicate: 2`, one stored copy each; plus › counts held rows by their columns, so an undo gap or a legacy hash agrees with the client)
- [x] A fingerprint held by the same user on a **different** account, or by another user, is not skipped. (`import.spec.ts`, second case.) (› does not skip a fingerprint held on another account or by another user; `heldCounts` in `server/src/routes/import.ts` filters on the session's `userId` and the rows' `accountId`s)
- [x] An "import anyway" commit (occurrence keys `|2`, `|3`, …) is still inserted in full. (`import.spec.ts`, third case.) (› inserts an import-anyway commit in full, past the occurrences already held: `|2`, `|3` over a held `|1` → 2 added, 0 duplicates, 3 stored)
- [x] The client applies the response's `addedTransactions` and `duplicateCount` and adds no rows the server skipped. (`import.service.spec.ts`, new case.) (`src/app/core/import/import.service.spec.ts` › rows the server skipped (TICKET-SRV-21) › reports what the server added and counted, not what it sent; `ImportBatchesStore.commitImport` adds only `result.addedTransactions`)
- [x] `categoryManual` on existing transactions is untouched by a skipped row. (the first SRV-21 case hand-categorises a committed row, re-commits it with no category, and asserts it keeps `categoryId` + `categoryManual: true`; a skipped row is never written at all)
- [x] `npm run test:server`, `npm --prefix server run lint`, `npm --prefix server run typecheck`, `ng lint`, `ng test` and `ng build --configuration development` pass. (2026-11-16: server 40 files / 526 tests, lint + typecheck clean; `ng lint` clean; `ng test` 351 files / 4011 tests; dev build OK)
- [x] Verified via the fallow skill and coding-conventions skill. (`fallow dead-code --baseline` and `fallow health --complexity` both exit 0; the `shared/` move follows the `shared/rule-matching.ts` re-export precedent, `shared-module.spec.ts` passes with the new sibling import, and `project-map` lists the two new `shared/` modules)

## Notes

- **No unique index.** Existing databases may already hold duplicate fingerprints from earlier double commits, so a unique index would fail its migration. Skipping inside the transaction is enough, because SQLite serialises writers.
- **Build after [TICKET-IMP-24](../../import/tickets/TICKET-IMP-24-fingerprint-normalised-iban.md)**, which normalises the IBAN inside the fingerprint (the other half of CR6-18). Otherwise this check compares fingerprints that IMP-24 is about to change.
- The review marks the double-commit case _likely_ (not reproduced). The code path above is confirmed.
