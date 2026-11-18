# TICKET-NG-21 — `ApiClient.absent()` checks the status, not `instanceof HttpErrorResponse`

- **Area:** Data access (core/data-access)
- **Released in:** _unreleased_
- **Type:** Bug fix
- **Traceability:** CR6-26 (`absent()` part); aligns with the `httpStatusOf` rule `api-client.ts` itself documents (TICKET-SRV-06)

## User story

As a developer writing a spec for a repository read that may find nothing, I want a 404 "row not found" to read as "absent" in tests exactly as it does in the app, so the spec exercises the real path.

## Description

`absent()` turns a 404 with the `ROW_NOT_FOUND` code into `undefined` — but only when `error instanceof HttpErrorResponse`. The same file explains, ten lines further down, that under the test runner's pre-bundling the response can come from a second copy of `@angular/common/http` and fail that identity check, which is why `asRejection` uses `httpStatusOf`. `absent()` was never moved over.

## Current situation (as-is)

- [api-client.ts:182-193](../../../src/app/core/data-access/api-client.ts) — `error instanceof HttpErrorResponse && error.status === 404 && codeOf(error) === ROW_NOT_FOUND ? of(undefined) : throwError(...)`.
- [api-client.ts:216-223](../../../src/app/core/data-access/api-client.ts) — the `asRejection` docblock: "Asked through `httpStatusOf`, not `instanceof HttpErrorResponse`, because … the response can be built from a second copy of `@angular/common/http` and fail an identity check."
- When the identity check fails, a "no such row" 404 is re-thrown and then flattened by `asRejection` into an `Error`, so the repository rejects instead of resolving `undefined`.

## Desired result (to-be)

- `absent()` tests `httpStatusOf(error) === 404 && codeOf(error) === ROW_NOT_FOUND`; `codeOf` accepts `unknown` the same way.
- No `instanceof HttpErrorResponse` remains in `api-client.ts`.

## Acceptance criteria

- [x] A 404 whose body `code` is `ROW_NOT_FOUND` resolves `undefined`, both for a real `HttpErrorResponse` and for an object shaped like one (`name: 'HttpErrorResponse'`, `status: 404`, matching body) that fails the identity check. (`absent()` in `api-client.ts` now tests `httpStatusOf(error) === 404 && codeOf(error) === ROW_NOT_FOUND`, `codeOf` takes `unknown`; specs "getOptional reads a coded 404 as …rather than a failure" (real response) and "…even when the response fails the identity check" (lookalike via `TestBed.overrideProvider(HttpClient, …)`) — the latter fails against the pre-fix `api-client.ts`, confirmed 2026-11-18)
- [x] A 404 without that code (unknown route) still rejects. (spec "getOptional still rejects on a 404 that is a missing *route*, not a missing row", passing)
- [x] `grep "instanceof HttpErrorResponse" src/app/core/data-access` returns nothing. (exit 1, no matches, 2026-11-18 — the `asRejection` docblock was reworded too, and the now-unused `HttpErrorResponse` import dropped)
- [x] `api-client.spec.ts` covers the three cases. (real coded 404, lookalike coded 404, uncoded route 404 — three `getOptional` specs in `src/app/core/data-access/api-client.spec.ts`)
- [x] `ng lint`, `ng test`, `ng build --configuration development` pass. (2026-11-18: lint clean; 356 files / 4272 tests passed; dev build complete)
- [x] Verified via the fallow skill and coding-conventions skill. (fallow dead-code vs baseline and health complexity gates both exit 0; spec uses `withApiTesting()` per the coding-conventions data-access spec rule)

## Notes

- Independent of [TICKET-NG-15](./TICKET-NG-15-api-client-keeps-http-status.md); `absent()` runs on the raw HTTP error before `asRejection`, so the order they land in doesn't matter.
- No UI change; no browser check.
