# TICKET-TXN-13 — "Make rule from filter" matches what the filter shows

- **Area:** Transactions
- **Released in:** _unreleased_
- **Type:** Bug fix
- **Traceability:** CR6-9 ([code review 6](../../releases/v3_code_review_2/code-review.md)); FR-TXN-3 (filter by text and amount), FR-CAT-2 (rule conditions); TICKET-CAT-07 (make rule from filter), TICKET-TXN-10 (amount bounds)

## User story

As someone turning a filtered list into a rule, I want the rule to match the rows the filter is showing, so that a filter with 30 rows doesn't give me a rule that matches none of them, or quietly leaves out the €100.00 row my "min 100" included.

## Description

The text filter searches the description and the counterparty name. The rule built from it only checks the description. And a single amount bound becomes a strict `>` / `<`, while the filter's bounds are inclusive. Both make the rule narrower than the list the user was looking at.

## Current situation (as-is)

- [`matchesTransactionFilters`](../../../src/app/feature-transactions/transaction-filters.ts) (lines 103-107) matches `filters.text` against `` `${rawDescription} ${counterpartyName}` ``. [`filtersToRuleConditions`](../../../src/app/feature-transactions/transaction-filters.ts) (line 150) emits only `{ field: 'description', operator: 'contains' }`, and [`fieldValue`](../../../shared/rule-matching.ts) (line 13) maps `description` to `rawDescription` alone.
- Lines 162-166: a lone lower bound becomes `'>'`, a lone upper bound `'<'`. The filter's magnitude check (`matchesAmountMagnitude`, line 60) uses `>=` / `<=`. "Min 100" on expenses becomes `amount < -100` and drops exactly −100.00.
- [`openRuleFromFilter`](../../../src/app/feature-transactions/components/transactions-overview/transactions-overview.component.ts) (lines 296-312) always sets `conditionMatch: 'all'`.
- **Root causes:** the text axis is converted to one field where the filter searches two, and the open bound uses a strict operator where the filter is inclusive. `RuleCondition` has no `>=` / `<=`, and a rule has one flat `all`/`any` switch, no condition groups.

## Desired result (to-be)

- **Text only** (no account or amount axis): the rule gets `description contains X` **and** `counterpartyName contains X` with `conditionMatch: 'any'`.
- **Text plus other axes:** `any` can't be used (it would OR the account and amount too), and rules have no groups. Keep `description contains X` under `all`, and add "Text (counterparty name)" to the excluded-axis note, so the user is told the rule only checks the description.
- **Amount bounds are inclusive:** a lone bound matches the bound value itself, in both directions, for the open side as well as `between`.

## Acceptance criteria

_Implementation note (2026-11-16): inclusive bounds took option (a) from the Notes — `>=` / `<=` were added to `RuleCondition['operator']` (`shared/entities.ts`), evaluated in `shared/rule-matching.ts` and allowed on `amount` in `OPERATORS_BY_FIELD`, labelled "is at least" / "is at most" (`rule-labels.ts`), accepted by shared-rule import (`rule-share.ts`) and by the MCP rule tools (`server/src/mcp/rule-tools.ts`). Conditions are stored as JSON, so no migration. The draft's `conditionMatch` comes from a sibling `filtersToRuleConditionMatch`, which is `'any'` only when text is the sole axis that becomes a condition (a date/category axis, or an `'all'`-direction amount bound, is dropped anyway, so it doesn't stop the OR)._

- [x] Filter text "albert", no other axis, where "albert" appears only in `counterpartyName`: the rule draft matches every row the filter shows. (`transaction-filters.spec.ts` › "the rule draft matches what the filter shows" › text found only in the counterparty name — runs the draft through `matchesRule` against each row and compares with `matchesTransactionFilters`; draft = `description contains` + `counterpartyName contains` under `any`)
- [x] Filter text plus an account: the draft has `description contains` + `accountId equals` under `all`, and the rule-form note names the counterparty-name part as not included. (`transaction-filters.spec.ts` › "text plus an account keeps description only" and "names the counterparty-name part…"; `transactions-overview.component.spec.ts` › "opens the rule-form modal pre-filled…" asserts `conditionMatch: 'all'` and a `ruleFormExcludedNote` containing "Text (counterparty name)")
- [x] "Min 100" on expenses matches an amount of −100.00. "Max 50" on income matches 50.00. `between` stays inclusive. (`transaction-filters.spec.ts` › "'min 100' on expenses matches -100.00…" — draft via `matchesRule`, including the just-outside values; lone bounds now emit `<=` / `>=`; `rule-matching.spec.ts` › "supports inclusive >= and <= on amount")
- [x] The rule is saved through `RulesStore.createRuleFromConditions`, unchanged. No component calls the API. (`saveRuleFromFilter` in `transactions-overview.component.ts` untouched; only the draft's `conditionMatch` line changed; existing spec "saveRuleFromFilter persists the rule through RulesStore" passes)
- [x] Unit tests in `transaction-filters.spec.ts` cover: text-only → two conditions + `any`; text + account → description only + note label; inclusive lone min/max for expense and income; the existing "'all' direction drops the amount axis" case still holds. (all four present; "drops the amount condition rather than guessing a sign" unchanged and green)
- [ ] Live browser check: filter by a counterparty name, make a rule, and confirm the rule form's preview (or a Run rules pass) hits the filtered rows. — not ticked: browser check waived by the user for the v3_code_review_2 batch; ran headless in ticket-worker
- [x] Verified via the fallow skill and coding-conventions skill. (2026-11-16: `fallow dead-code --baseline` and `fallow health --complexity` both exit 0; pure logic stays in the plain `transaction-filters.ts` module, tested without TestBed; `ng lint`/`ng test`/`ng build` plus server lint/typecheck/test all green)

## Notes

- The draft's `conditionMatch` has to come from `filtersToRuleConditions` (or a sibling that returns both), not stay hard-coded in `openRuleFromFilter`.
- **Inclusive bounds, options:** (a) add `>=` / `<=` to `RuleCondition['operator']`. That touches `shared/entities.ts`, `shared/rule-matching.ts`, `OPERATORS_BY_FIELD`, the rule form, server body validation and the MCP rule tools, so server lint/typecheck/test apply. (b) Emit `between` with the open side at a sentinel such as ±`Number.MAX_SAFE_INTEGER` (not `Infinity`, which JSON turns into `null`). (b) needs no shared change but shows the sentinel in the rule form. Prefer (a) if the rule form should read naturally.
- The filter's haystack joins the two fields with a space, so text spanning both ("shop albert") matches the filter but neither field. Leave it: nobody types that.
