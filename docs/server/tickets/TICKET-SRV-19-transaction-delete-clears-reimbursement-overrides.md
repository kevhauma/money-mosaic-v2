# TICKET-SRV-19 — Deleting transactions clears overrides naming their deleted transfers

- **Area:** Server
- **Released in:** _unreleased_
- **Type:** Bug fix
- **Traceability:** FR-TXN-4 (unlink a transfer), TICKET-TXN-03 (attribution override, reimbursement); CR6-7 ([code review](../../releases/v3_code_review_2/code-review.md))

## User story

As someone who marks joint expenses as reimbursed, I want undoing an import or deleting transactions to also clear any "reimbursed by" link to a transfer that disappeared with them, so my stats stay right and I can still edit those expenses.

## Description

Unlinking a transfer already clears every `attributionOverride.reimbursementTransferId` that pointed at it. Deleting the transfer's transactions doesn't. Import undo, account delete or clear, and bulk delete all remove the transfer but leave expenses naming it, and the client store never hears about it.

## Current situation (as-is)

- `cleanupTransfersForRemovedTransactions` in [`transfer-cleanup.ts`](../../../server/src/operations/transfer-cleanup.ts) (lines 67–112) deletes the transfers touching the doomed rows and clears the surviving leg's `transferId`. It doesn't look at `reimbursementTransferId`. `TransferCleanupResult` (lines 37–42) has no field for it.
- `clearDanglingOverrides` in [`transfers.ts`](../../../server/src/routes/transfers.ts) (lines 99–130) does exactly that job, but only the unlink route calls it (line 187, returned as `clearedAttributionOverrides`).
- Every delete path goes through `removeTransactionsWithTransferCleanup` and so skips it:
  - [`import.ts`](../../../server/src/routes/import.ts) `POST /:batchId/undo`, lines 203–217, which also passes on only two named fields of the result;
  - [`accounts.ts`](../../../server/src/routes/accounts.ts) `cascadeTransactions`, lines 49–58, behind both account routes;
  - [`transactions.ts`](../../../server/src/routes/transactions.ts) `POST /delete`, lines 208–235.
- Example: joint expense T is reimbursed by transfer R, whose legs came from batch 7. Undo batch 7: R is gone but T still names it. Stats treat T as not reimbursed, and editing T fails with "The selected reimbursement transfer no longer exists." ([`attribution-override.ts`](../../../src/app/core/transactions/attribution-override.ts) line 47).
- Client mirrors read only the two existing lists:
  - [`transactions.store.ts`](../../../src/app/core/state/transactions.store.ts) line 157;
  - [`import-batches.store.ts`](../../../src/app/core/state/import-batches.store.ts) line 173;
  - [`accounts.store.ts`](../../../src/app/core/state/accounts.store.ts) lines 215 and 236.

## Desired result (to-be)

- `clearDanglingOverrides` moves into `operations/transfer-cleanup.ts`. `cleanupTransfersForRemovedTransactions` runs it for every transfer it deletes, skipping transactions that are themselves being removed. The unlink route calls the moved function.
- `TransferCleanupResult` gains `clearedAttributionOverrides: { id, attributionOverride }[]` on the server and in [`transfer-cleanup-result.ts`](../../../src/app/core/transfers/transfer-cleanup-result.ts). Import undo, both account routes and `POST /delete` return it.
- Each store that mirrors a cleanup result patches those transactions' `attributionOverride`, the way `TransfersStore.unlink` already does ([`transfers.store.ts`](../../../src/app/core/state/transfers.store.ts) lines 91–97).
- Only `reimbursementTransferId` is dropped; `mode` and `jointAccountId` stay, as on unlink.

## Acceptance criteria

- [x] Undoing a batch whose transfer reimbursed a surviving expense clears that expense's `reimbursementTransferId`, in the JSON and the derived column, and reports it in `clearedAttributionOverrides`. (`import.spec.ts`, new case.) (`server/src/routes/import.spec.ts` "clears a surviving expense's reimbursement by a transfer the undo removed": asserts the response field, the stored override `{ mode, jointAccountId }`, and an empty `?reimbursementTransferId=` lookup; `routes/import.ts` undo now returns the field)
- [x] The same holds for `POST /transactions/delete`, `DELETE /accounts/:id` and `POST /accounts/:id/transactions/delete`. (`transfer-cleanup.spec.ts` covers the shared function; one route spec per path asserts the response field.) (`operations/transfer-cleanup.spec.ts` "clears a surviving expense override ... JSON and column"; `routes/transactions.spec.ts` "deletes the rows and repairs the transfer", `routes/accounts.spec.ts` DELETE "removes the account, its transactions..." and clear "clears the transactions and their transfers" each assert `clearedAttributionOverrides` via the shared `reimbursedExpense` helper in `routes/samples.testing.ts`)
- [x] An override on a transaction that is itself being deleted isn't reported. Another user's transactions are never touched. (`operations/transfer-cleanup.spec.ts` "does not report or rewrite an override on a transaction that is itself being removed" and "never touches another user's transaction, even one naming the same transfer id"; `clearDanglingOverrides` takes the doomed ids as `skip` and filters on `userId`)
- [x] The unlink route's existing "clears dangling overrides" cases still pass against the moved function. (`routes/transfers.ts` unlink now calls `clearDanglingOverrides` from `operations/transfer-cleanup.ts`; `routes/transfers.spec.ts` "clears an attributionOverride that pointed at the transfer, and the column behind it" passes unchanged)
- [x] `TransactionsStore`, `ImportBatchesStore` and `AccountsStore` apply `clearedAttributionOverrides` to the affected transactions. (One spec case per store.) (all three now patch through `cleanupPatches` in `core/transfers/transfer-cleanup-result.ts`; new TICKET-SRV-19 cases in `transactions.store.spec.ts`, `import-batches.store.spec.ts` and `accounts.store.spec.ts` (`clearTransactions`), plus `transfer-cleanup-result.spec.ts` for merging a row present in both lists)
- [x] `categoryManual` and `categoryId` on the affected transactions are unchanged. (only `attributionOverride` is written; `transfer-cleanup.spec.ts` reads back `categoryManual: true`/`categoryId: null`, `import.spec.ts` asserts `categoryManual: true` after undo, and the transactions/accounts store cases assert `categoryId: 9, categoryManual: true` survive)
- [x] Persistence stays behind the existing repositories and operation services; no new direct API calls from stores or components. (no new `ApiClient` caller: the stores read the field from `ImportService.undoImport`, `AccountDeletionService` and `TransactionDeletionService`, whose result types now alias `TransferCleanupResult`/`RemoveTransactionsWithCleanupResult`)
- [x] `ng lint`, `ng test`, `ng build --configuration development`, `npm run test:server`, `npm --prefix server run lint` and `npm --prefix server run typecheck` pass. (2026-11-16: ng lint clean; ng test 351 files / 3984 tests; dev build OK; test:server 40 files / 518 tests; server lint and typecheck clean)
- [x] Verified via the fallow skill and coding-conventions skill. (`fallow dead-code --baseline` and `fallow health --complexity` both exit 0; conventions: cross-feature imports via `@/core/transfers` barrel, `operations/` no longer imports a route module for the derive helper, data-model and project-map skills updated)

## Notes

- `clearDanglingOverrides` uses `deriveReimbursementTransferId` from `routes/transactions.ts`. Moving it into `operations/` means moving that derive helper too, or importing a route module from an operation; prefer moving it.
- This doesn't repair overrides already left dangling by earlier deletes. Re-saving the expense without a reimbursement clears one.
