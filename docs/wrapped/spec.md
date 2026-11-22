# Year wrapped — feature spec

The source of truth for the year-wrapped feature (TICKET-WRAP-01..04). Tickets carry the
_what to build_; this file carries the _why_ and the detailed rules. When a ticket and this spec
disagree, fix whichever is wrong — don't let them drift.

Decided in a design grilling session on 2026-11-22.

## 1. Purpose and tone

A once-a-year recap of the user's money: a **playful skin over real numbers**. Every card is a
figure the user could act on, presented the way a "wrapped" recap presents it — one highlight at
a time, ending on a summary.

- **Cheeky, never judgmental.** Copy may joke about the _frame_ ("Someone had a big year"), never
  shame the spending itself.
- **Category and merchant names are user data and can be anything** (including healthcare,
  loans, a partner's name). Copy is a template per card; a name is only ever interpolated as a
  value — no copy branches on, or reacts to, what a name means.
- Each card has **2–3 copy templates**, picked deterministically by year (`year % templates.length`),
  so the wording varies year to year with no runtime randomness.

## 2. Which year

One rule, used everywhere (banner, route, settings link):

| Today's month      | Wrapped year               | Label                                  |
| ------------------ | -------------------------- | -------------------------------------- |
| December           | the current year           | "2026 so far — until 22 Dec" (partial) |
| January – November | the previous calendar year | "2026" (complete)                      |

- **Calendar years only.** `AppSettings.fiscalYearStartMonth` is deliberately ignored — it exists
  for range presets, and "wrapped" means Jan–Dec.
- There is no year picker. Past years are out of scope.

## 3. Entry points

### 3.1 Dashboard banner

- Shown at the top of the Dashboard from **Dec 1 through the end of February**.
- Two **editions** per wrapped year: the December edition (partial year, starts Dec 1) and the
  January edition (complete year, starts Jan 1). Each edition shows the banner once until it is
  seen — viewing the December preview must **not** suppress January's banner for the finished
  year.
- The banner disappears once the user **opens `/wrapped`** or presses its **✕**; both count as
  "viewed".
- Persisted as `AppSettings.wrappedLastViewed: string | undefined` (a `YYYY-MM-DD` date).
  The banner is visible iff today is inside the window **and** (`wrappedLastViewed` is unset **or**
  it is earlier than the current edition's start date — Dec 1 in December, Jan 1 in Jan/Feb).
- Hidden when the wrapped year has no transactions at all.
- On the server branch this field moves to the per-account `uiPreferences` row (TICKET-WRAP-04).

### 3.2 Settings link

- A permanent link in **Settings → Reporting** (`settings-reporting-section`), labelled
  "Year wrapped — <year>" using the §2 year. Always present, all year.
- This is how the recap is reached from March to November.

### 3.3 Route

- `/wrapped`, lazy-loaded, reachable all year by URL. No nav-bar item.
- Opening it stamps `wrappedLastViewed` with today.

## 4. Format

- **One page of cards**, with a **manual stepper**: Next/Back buttons and ←/→ arrow keys move one
  card at a time. **No auto-advance.**
- **"Skip to summary"** is always visible.
- The **summary** is every visible card shown together, at once — not a separate data set.
- New cards fade in; under `prefers-reduced-motion: reduce` there is no animation.
- Keyboard- and screen-reader-usable: the current card is announced; the stepper buttons are real
  `<button>`s with labels.
- **No export** (no PNG/PDF/share) in v1.

## 5. Cards

Every card is computed or `null`; `null` means the card is hidden and the stepper skips it.

| #   | Card                     | Content                                                                                                                            | Source                                                                                                                                                                             | Hidden when                                                                                                          |
| --- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 1   | Intro                    | The year (and "so far — until DD MMM" when partial), number of transactions                                                        | new, trivial                                                                                                                                                                       | never (the empty state replaces the whole page instead)                                                              |
| 2   | Money in vs. out         | Income, expenses, net, savings rate                                                                                                | `computePeriodStats`                                                                                                                                                               | —                                                                                                                    |
| 3   | vs. last year            | Deltas for income/expenses/savings rate against the **same range** of the previous year (Jan 1 – today's day-of-year when partial) | `year-over-year.ts`, `percentDelta`                                                                                                                                                | the previous year has no transactions                                                                                |
| 4   | Top categories           | Top 3 expense categories, each with its share of total spending                                                                    | `computeCategoryBreakdown`                                                                                                                                                         | no categorised expenses                                                                                              |
| 5   | Biggest expense          | The single largest expense, **at the user's share**                                                                                | `classifyForStats` (not `computeTopTransactions` — see §6)                                                                                                                         | no expenses                                                                                                          |
| 6   | Top merchant             | The counterparty the user paid the most in total, with "N payments" sub-line                                                       | new: group `classifyForStats` expense results by normalised `counterpartyName`                                                                                                     | fewer than 50% of the year's expenses carry a `counterpartyName`                                                     |
| 7   | Busiest / quietest month | The month with the highest and lowest spending                                                                                     | new, small                                                                                                                                                                         | fewer than 2 complete months of data; **the current unfinished month is excluded** in the partial (December) edition |
| 8   | Net-worth change         | Net worth on Jan 1 vs. Dec 31 (or today, when partial), at the user's share for joint accounts                                     | `resolveContribution` summed as `AccountsStore.netWorthContributionById` does, cut off by date — not `computeAccountBalanceHistory`, which is the raw bank balance (TICKET-ACC-07) | no accounts with balances                                                                                            |
| 9   | Loan principal paid      | Principal paid off across loans during the year                                                                                    | `core/loans` (`computeActualBalanceSeries`, filtered to the year)                                                                                                                  | the user has no loan with a payment in the year                                                                      |
| 10  | Summary                  | All visible cards above, together                                                                                                  | —                                                                                                                                                                                  | never                                                                                                                |

Explicitly **not** in v1: weekday vs. weekend split, income growth, recurring/subscription totals,
spending heatmap.

### Merchant grouping (card 6)

- Key: `counterpartyName`, lower-cased with whitespace collapsed (the same normalisation as the
  private `normalizeText` in `recurring-payments.ts` — lift it rather than copy it if it is
  needed in two places).
- Rows with no `counterpartyName` are skipped — `rawDescription` is **not** a fallback (it carries
  dates/references that split one merchant into many).
- Rank by total amount (user's share); show the display name from the most recent row in the
  group.

## 6. Counting rules

- **Every card counts through `classifyForStats` in `share` mode** — the same rules as the
  Dashboard: transfers, savings movements, nullified rows and `neutral` categories are excluded,
  and joint-account rows are weighted by the user's share.
- `computeTopTransactions` counts joint-account rows at **full value** and skips neither nullified
  rows nor `neutral` categories, so card 5 must not use it. Fixing the Dashboard's list is a
  separate bug ticket (TICKET-STAT-55), so this feature doesn't silently change Dashboard
  behaviour.

## 7. Privacy, empty and partial data

- **Privacy mode** (`AppSettings.privacyMode`): amounts go through the existing
  `privacy-blur` component; percentages, ranks, counts and names stay visible.
- **No transactions in the wrapped year**: no banner; `/wrapped` shows an empty state ("Nothing to
  wrap for 2026 yet — import some transactions") linking to Import.
- **Data starts mid-year** (first transaction of the year is after Jan 31): the recap is shown
  with a note "Based on data from 12 Jun".
- **Previous year empty**: card 3 hidden.

## 8. Architecture

- **One pure function** `computeYearWrapped(...)` in `src/app/core/stats/year-wrapped.ts`,
  exported through `@/core/stats`. Inputs: the wrapped year descriptor (§2; its `to` is today in the
  partial edition), transactions, categories, accounts, loans, own savings IBANs, and the transfer
  links by transaction id (card 8 needs them to weight joint-account legs). Output: an ordered list of card view models,
  each `null` when hidden. All the rules in §5–§7 live here.
- A sibling pure helper resolves §2 and §3.1: `wrappedYearFor(today)` and
  `isWrappedBannerVisible(today, wrappedLastViewed, hasData)`.
- **Decision-table specs** for both (in the style of `classify-for-stats.decision-table.spec.ts`).
- **`feature-wrapped/`**: the lazy `/wrapped` page (stepper, cards, summary, copy templates) and
  the dashboard banner component, exported through its `index.ts` barrel. The page only renders
  what `computeYearWrapped` returns — no calculation in components.
- `wrappedLastViewed` is written through `AppSettingsStore` → `AppSettingsRepository`, as an
  additive optional field on `AppSettings` (no Dexie version bump — same as the other additive
  fields on that row).

## 9. Branches

- Built on **`main`** (browser-only, IndexedDB) as TICKET-WRAP-01..03.
- **TICKET-WRAP-04** ports it to `feature/v3-server-accounts`: merge `main` in (as SRV-13 did),
  then move `wrappedLastViewed` from `AppSettings` into the server's `uiPreferences` row —
  Drizzle schema + a new migration, the shared entity type, and the repository. Everything else
  is client code and comes across unchanged.
- Ticket IDs use the `WRAP` prefix so they can't collide with `STAT-48..54`, which exist only on
  the server branch.

## 10. Out of scope (v1)

- Export/share (PNG with hidden amounts is the likely v2 if ever wanted).
- Past years / a year picker.
- Fiscal years.
- Auto-advancing stories, music, confetti.
- A nav-bar item.
