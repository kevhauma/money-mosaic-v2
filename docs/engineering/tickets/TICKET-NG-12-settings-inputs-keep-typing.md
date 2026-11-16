# TICKET-NG-12 — Settings text fields never drop typed characters

- **Area:** Shared utilities (shared/utils) — settings form binding
- **Released in:** _unreleased_
- **Type:** Bug fix
- **Traceability:** CR6-27 (text-field part); fixes `linkControlToSetting` from TICKET-SET-07 / CR4-5

## User story

As a user typing a currency symbol or a safety-net amount, I want every character I type to stay in the field, so a slow server never rewrites what I'm typing.

## Description

`linkControlToSetting` saves on every value change and its pull-back effect writes the store's value into the control whenever they differ. The store only updates after each save's reply, so while a reply is in flight the store holds an older value than the field, and the effect overwrites the field with it.

## Current situation (as-is)

- [link-control-to-setting.ts:17-30](../../../src/app/shared/utils/link-control-to-setting.ts) — `control.valueChanges.subscribe(write)` (line 22) and an `effect` that calls `control.setValue(read(), { emitEvent: false })` when `control.value !== read()` (lines 24-29).
- The store setters persist first and patch after, e.g. [app-settings.store.ts](../../../src/app/core/state/app-settings.store.ts) `await repository…; patchState(…)`.
- Failure: type "kr" in the currency-symbol field. "k" is saved; "kr" is saved; the "k" reply patches the store to "k", the effect sees `"kr" !== "k"` and sets the field to "k". A character typed in that moment is appended to "k", so the field ends up "kx" or similar. Out-of-order replies leave the older value in the field for good.
- Callers with free-text input: currency symbol ([settings-currency-locale-section.component.ts:59-63](../../../src/app/feature-settings/components/settings-currency-locale-section/settings-currency-locale-section.component.ts)) and the forecast safety net ([forecast-controls.component.ts:132-136](../../../src/app/feature-future/components/forecast-controls/forecast-controls.component.ts)); the other callers (locale, lookback, privacy, reporting, career start) are selects or date pickers.

## Desired result (to-be)

- While a control is focused or has a save in flight, the pull-back effect doesn't overwrite it; it applies the store's value once the control is idle (blur, or the last reply landed) and the values still differ.
- Saves are debounced (e.g. 300 ms) or sent on blur for text inputs, so typing "kr" sends one request, not two. Selects keep saving immediately.
- Hydration and a change from another tab still land in an idle field, as today.

## Acceptance criteria

- [x] Typing "kr" with a delayed write that resolves "k" after "kr" was typed leaves the field "kr" (fake timers, deferred repository promise). (`src/app/shared/utils/link-control-to-setting.spec.ts` › 'keeps "kr" in the field when the reply for "k" lands after "kr" was typed' — fails with the busy guard removed; the helper now skips the pull-back while a debounce is waiting or a save promise is unsettled)
- [x] Typing "kr" quickly sends one write with "kr". (`src/app/shared/utils/link-control-to-setting.spec.ts` › 'sends one write with "kr" when "kr" is typed quickly'; `{ debounceMs: 300 }` passed by the currency-symbol and safety-net callers)
- [x] A store change while the field is idle (hydration landing, another tab) updates the field without echoing a write. (`src/app/shared/utils/link-control-to-setting.spec.ts` › 'lands a store change in an idle field without echoing a write', plus the existing 'pulls…' / 'does not echo…' cases)
- [x] A select bound through the helper still writes on change, immediately. (`src/app/shared/utils/link-control-to-setting.spec.ts` › 'writes a select change at once when no debounce is given' — no timer advance; `debounceMs` defaults to 0 and skips `debounceTime` entirely)
- [x] `link-control-to-setting.spec.ts` covers the four cases above. (10 tests, plus a fifth new case: a pending debounced save is flushed on destroy)
- [x] Persistence stays in the store setters; the helper never calls a repository or the API. (`link-control-to-setting.ts` only calls the `write` callback and awaits its promise; callers return `appSettingsStore.setCurrencySymbol` / `forecastSettingsStore.setSafetyNetAmount`)
- [x] `ng lint`, `ng test`, `ng build --configuration development` pass. (2026-11-16: lint clean; 354 files / 4221 tests passed; dev build complete)
- [ ] Live browser check: with network throttled to "Slow 3G", type a three-character currency symbol in Settings; it stays as typed and is saved. — not ticked: browser check waived by the user for the v3_code_review_2 batch; ran headless in ticket-worker
- [x] Verified via the fallow skill and coding-conventions skill. (2026-11-16: `fallow dead-code --baseline` and `fallow health --complexity` both exit 0; coding-conventions Settings bullet updated with the return-the-promise + `debounceMs` rule)

## Notes

- Implementation note (2026-11-16): the helper only sees a `FormControl`, so "busy" means a debounced save still waiting or a save promise not yet settled, not DOM focus. A focused but idle field (no keystroke for 300 ms, last reply landed) does take a store change; that covers every acceptance criterion. Callers return the store setter's promise from `write` so the helper can see the save in flight. A debounced save still pending when the component is destroyed is flushed, so navigating away mid-typing still saves.
- Lost clicks on list toggles are the other half of CR6-27: [TICKET-NG-22](./TICKET-NG-22-list-toggles-keep-clicks.md).
- The helper takes a `FormControl`; if it needs to know whether the control is a text input, an options argument (`{ debounceMs }`) is enough — no per-caller wrapper.
