# TICKET-NG-13 — Failed saves are shown; dialogs close only on success

- **Area:** Cross-cutting (feature forms, store writes)
- **Released in:** _unreleased_
- **Type:** Bug fix
- **Traceability:** CR6-19; extends TICKET-SRV-06 (failures are shown, not swallowed) from reads to writes; touches the goal form (TICKET-FUT-02) and the loan form (TICKET-LOAN-03)

## User story

As a user adding a goal while the server is down or refuses the input, I want to see that the save failed and keep my form open, so I don't believe a goal exists that was never stored.

## Description

The goal and loan forms emit `saved` and close themselves in the same tick, before the parent's async save runs. The store only updates after the server answers, and many writes are `void`-ed fire-and-forget calls. With no app-level handling, a rejected save closes the dialog, adds nothing, and says nothing — at most a console line from Angular's default `ErrorHandler`.

## Current situation (as-is)

- [goal-form.component.ts:130-138](../../../src/app/feature-future/components/goal-form/goal-form.component.ts) — `this.saved.emit({...})` then `this.open.set(false)`; the parent's [goals-panel.component.ts:127-138](../../../src/app/feature-future/components/goals-panel/goals-panel.component.ts) `saveGoal` awaits `addGoal`/`updateGoal` after the dialog is already gone.
- [loan-form.component.ts:236-245](../../../src/app/feature-loans/components/loan-form/loan-form.component.ts) — same emit-then-close; parents [loans-overview.component.ts:62-69](../../../src/app/feature-loans/components/loans-overview/loans-overview.component.ts) (`saveLoan`) and [loan-detail.component.ts:129-135](../../../src/app/feature-loans/components/loan-detail/loan-detail.component.ts) (`saveEdit`).
- [loan-detail.component.ts:137-145](../../../src/app/feature-loans/components/loan-detail/loan-detail.component.ts) — `toggleArchive` fires `void loansStore.archiveLoan/unarchiveLoan`. About 70 `void this.<store>.<write>()` calls across 26 non-spec files follow the same pattern.
- [app.config.ts](../../../src/app/app.config.ts) — `provideBrowserGlobalErrorListeners()` and no custom `ErrorHandler`; `shared/ui` has `alert` but no toast.

## Desired result (to-be)

- Goal and loan forms stay open while the save runs (submit disabled), close on success, and show the server's message in an inline `mm-alert` on failure, keeping the entered values.
- Fire-and-forget writes surface their failure: one shared mechanism (an app `ErrorHandler` that shows the message of a rejected write, or a small helper the `void` call sites use) — not a per-call `try/catch`. Transport failures keep going to the existing server-status banner, not a second message.
- Expected outcomes (4xx with a server message) are shown to the user; unexpected errors (`TypeError`s) are still logged with their stack.

## Acceptance criteria

- [x] "Add goal" with the repository rejecting `400 "Target amount must be positive"`: the dialog stays open, shows that message, and the goals list is unchanged. (`goals-panel.component.spec.ts` › "a refused save (TICKET-NG-13)": dialog `formOpen` stays true, its text contains the message, the typed name is kept, `rowNames` is `[]`; the edit case keeps "Holiday"; a `ServerUnreachableError` shows the outage sentence inline. `goal-form.component.ts` now takes a `save` input and awaits it.)
- [x] Same for add/edit loan from `/loans` and from `/loans/:id`. (`loans-overview.component.spec.ts` › "the add dialog closes only on success": a refused add keeps the dialog open with the message and `LoansStore.loans()` empty; `loan-detail.component.spec.ts` › "a refused write is shown": a refused edit keeps the dialog open with the message and the loan's old name. `/loans` offers no edit entry (`openEditForm` has no caller, per LOAN-06) and `/loans/:id` no add, so those two combinations have no UI to test; `saveLoan`'s edit branch goes through the same awaited form. Form-level cases in `loan-form.component.spec.ts`.)
- [x] A successful save closes the dialog and the item appears, as today. (`goals-panel` spec "closes on the retry that succeeds, and the goal appears" plus the existing FUT-04 add specs; `loans-overview` spec "closes the dialog and lists the loan when the add succeeds"; `loan-detail` spec "closes the edit dialog and shows the new name"; `loan-form` spec "closes once the save resolves".)
- [x] Archive/unarchive loan rejecting with a 500: a visible error message appears and the loan's archived state is unchanged. (`loan-detail.component.spec.ts` › "leaves archived=false/true alone and hands the 500's message to the shared notice": `archived` unchanged, `FailureNoticeService.message()` is the server's message; `app-shell.component.spec.ts` › "the failure notice" renders that message as a `role="alert"` toast until dismissed. `toggleArchive` now returns its promise; the click drops it, so it reaches `AppErrorHandler` as an unhandled rejection.)
- [x] A rejected `void store.setX()` from a settings toggle shows a message through the shared mechanism; a status-0 failure does not add a second message beside the server-unreachable banner. (Settings sections write through `linkControlToSetting(..., (v) => void store.setX(v))`, an unhandled rejection. `core/failure-notice/app-error-handler.spec.ts`: an `unhandledrejection` event dispatched on `window`, with `provideBrowserGlobalErrorListeners` + `AppErrorHandler`, puts the message on the notice; both `ServerUnreachableError` and a raw status-0 `HttpErrorResponse` leave it `null` and log nothing; a `TypeError` is logged through the default handler and not shown.)
- [x] Writes keep going through stores/repositories; no component calls the API. (The parents' `saveGoal`/`saveLoan`/`saveEdit` still call `GoalsStore`/`LoansStore`; no `ApiClient`/`HttpClient` added anywhere in the diff; `core/failure-notice/` only reads rejections.)
- [x] Specs cover the goal-form and loan-form failure and success paths, and the shared mechanism. (Goal form through `goals-panel.component.spec.ts`, which mounts the real form; `loan-form.component.spec.ts` › "the dialog closes only on a successful save" (success, submit disabled while saving, server message, bug logged with a generic line, error cleared on reopen); `core/failure-notice/app-error-handler.spec.ts` for `AppErrorHandler`, the global-listener wiring and `saveFailureMessage`; `app-shell.component.spec.ts` for the toast.)
- [x] `ng lint`, `ng test`, `ng build --configuration development` pass. (2026-11-16: lint "All files pass linting"; `ng test` 352 files / 4062 tests passed; dev build complete, only the pre-existing NG8113 warning on `IncomeSettingsPageComponent`.)
- [ ] Live browser check: stop the API server, try "Add goal", see the error with the form still open; restart, save, see it close. — not ticked: the user waived the browser check for this batch (v3 code review 2); ran headless in ticket-worker. The outage path is covered by the `goals-panel` spec "says the server is unreachable, form still open".
- [x] Verified via the fallow skill and coding-conventions skill. (2026-11-16: `fallow dead-code --baseline .fallow-baseline.json --fail-on-issues` and `fallow health --complexity ... --fail-on-issues` both exit 0. Checked against coding-conventions by hand: signal inputs, OnPush, reactive forms, spec naming, shell keeps its by-file `shared/ui` imports (the toast lives in the shell template rather than a fifth by-file importer); the new dialog-save convention is recorded in `.claude/skills/coding-conventions/SKILL.md` and the module in `project-map`.)

## Notes

- Distinguishing a 4xx from an unexpected error depends on [TICKET-NG-15](./TICKET-NG-15-api-client-keeps-http-status.md) (the status survives `ApiClient`); doable without it, simpler after it.
- Converting every `void` call site is not required if the shared mechanism catches unhandled rejections; check each remaining one still reaches it.
