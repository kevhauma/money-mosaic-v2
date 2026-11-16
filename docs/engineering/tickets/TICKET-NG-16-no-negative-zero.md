# TICKET-NG-16 — Formatters never print "-0,00" or "-0%"

- **Area:** Shared formatting (shared/utils)
- **Released in:** _unreleased_
- **Type:** Bug fix
- **Traceability:** CR5-24; fixes the formatters of TICKET-NG-10 / TICKET-STAT-12 and the money colours of TICKET-UI-27

## User story

As a user whose balance nets to exactly zero, I want to see "€0,00" in the normal colour, so a floating-point leftover never shows up as a red "-€0,00" loss.

## Description

€10.10 + €20.20 − €30.30 is −3.55e-15 in floating point. `Intl.NumberFormat` rounds it to 0,00 but keeps the minus sign, and `moneyColor` tests `< 0`, so the figure renders as "-€0,00" in the loss colour. The percent formatters do the same with "-0%".

## Current situation (as-is)

- [currency-format.ts:7-31](../../../src/app/shared/utils/currency-format.ts) — `DECIMAL_FORMATTER` and `WHOLE_FORMATTER` use the default `signDisplay` (`'auto'`), which prints "-0,00" / "-0" for a negative value that rounds to zero; `SIGNED_DECIMAL_FORMATTER` uses `'always'`, which prints "-0,00" too. `signAndMagnitude` then splices that sign in front of the symbol.
- [number-format.ts:9-11](../../../src/app/shared/utils/number-format.ts) — `PERCENT_FORMATTER` (default `'auto'`) prints "-0%" for −0.0001. `SIGNED_PERCENT_FORMATTER` already uses `'exceptZero'` and is fine; `SIGN_BY_ICON` uses `'never'`.
- [money-color.ts:24-25](../../../src/app/shared/utils/money-color.ts) — `moneyColor` is `amount < 0 ? 'money-negative' : 'money-positive'`; `negativeMoneyColor` (line 32) likewise.
- Checked with Node's `Intl` (nl-BE): −3.55e-15 formats as "-0,00" by default, "0,00" with `signDisplay: 'negative'` or `'exceptZero'`; −0.0001 as percent formats "-0%" by default, "0%" with `'negative'`.

## Desired result (to-be)

- `DECIMAL_FORMATTER`, `WHOLE_FORMATTER` and `PERCENT_FORMATTER` use `signDisplay: 'negative'`; `SIGNED_DECIMAL_FORMATTER` uses `'exceptZero'` (a rounded zero shows no sign, a real amount keeps its `+`/`-`).
- `moneyColor` and `negativeMoneyColor` treat an amount that rounds to zero cents (`amount > -0.005`) as non-negative.

## Acceptance criteria

- [x] `formatCurrency(10.1 + 20.2 - 30.3)` is "€0,00" with the symbol before and "0,00€" with it after — no minus. (`DECIMAL_FORMATTER` now `signDisplay: 'negative'` in `currency-format.ts`; spec "the default variant drops the minus, with the symbol before or after" in `currency-format.spec.ts`)
- [x] `formatCurrency(10.1 + 20.2 - 30.3, { signed: true })` has no sign; `formatCurrency(-5, { signed: true })` is "-€5,00" and `formatCurrency(5, { signed: true })` is "+€5,00". (`SIGNED_DECIMAL_FORMATTER` now `'exceptZero'`; spec "the signed variant shows no sign on it, but keeps one on a real amount" — and the existing signed spec now expects `formatCurrency(0, { signed: true })` to be "€0,00", not "+€0,00", per the to-be)
- [x] `formatCurrency(-0.4, { whole: true })` is "€0"; `formatCurrency(-0.6, { whole: true })` is "-€1". (`WHOLE_FORMATTER` now `'negative'`; spec "the whole variant drops the minus only when the figure rounds to zero")
- [x] `formatPercent(-0.0001)` is "0%"; `formatPercent(-0.25)` is "-25%". (`PERCENT_FORMATTER` now `'negative'` in `number-format.ts`; spec "never prints "-0%" for a negative value that rounds to zero" in `number-format.spec.ts`)
- [x] `moneyColor(-3.55e-15)` and `moneyColor(-0.004)` are `'money-positive'`; `moneyColor(-0.005)` is `'money-negative'`; `negativeMoneyColor(-3.55e-15)` is `undefined`. (both share `isLoss = amount <= -0.005` in `money-color.ts`; specs "treats an amount that rounds to zero cents as positive" and "leaves a float leftover that rounds to zero unmarked" in `money-color.spec.ts`)
- [x] Specs added to `currency-format.spec.ts`, `number-format.spec.ts` and `money-color.spec.ts`; formatter memoisation specs still pass. (`ng test --include src/app/shared/utils`: 25 files / 313 tests green, incl. "reuses the same Intl.NumberFormat instance until the locale changes")
- [x] `ng lint`, `ng test`, `ng build --configuration development` pass. (2026-11-16: lint clean; 354 files / 4162 tests green; dev build complete. `target: ES2022` has no `'negative'` in its `Intl` types, so both formatter files carry `/// <reference lib="es2023.intl" />` rather than widening `tsconfig.json`'s lib)
- [ ] Live browser check: an account whose transactions net to zero (e.g. +10.10, +20.20, −30.30 on a zero opening balance) shows "€0,00" in the positive colour on the accounts page. — not ticked: browser check waived by the user for the whole v3_code_review_2 batch; ran headless in ticket-worker
- [x] Verified via the fallow skill and coding-conventions skill. (`fallow dead-code --baseline` and `fallow health --complexity` both exit 0; diff stays inside `shared/utils`, no new exports, the one-line why-comments follow the conventions skill)

## Notes

- `signDisplay: 'negative'` is supported in every browser the app targets (ES2023 `Intl.NumberFormat` v3); no polyfill.
- The −0.005 boundary matches 2-decimal rounding; `whole` figures may still colour −0.4 as positive while showing "€0", which is the intended result.
