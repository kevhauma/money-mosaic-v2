// `target: ES2022` predates `signDisplay: 'negative'` (ES2023 Intl.NumberFormat v3, in every browser the app targets).
/// <reference lib="es2023.intl" />
import { computed } from '@angular/core';
import { currencySymbol, currencySymbolPosition, locale } from './format-settings';

// `computed`, not a module-level constant — TICKET-SET-04 makes the grouping/decimal-separator
// locale settings-driven, so the formatter must be rebuilt (memoized here) whenever `locale`
// changes, rather than being fixed at module load.
// `signDisplay` is never `'auto'`/`'always'`: both keep the minus on a float leftover that rounds to
// zero (10.1 + 20.2 - 30.3 → "-0,00"), so a zero balance would read as a loss (TICKET-NG-16).
const DECIMAL_FORMATTER = computed(
  () =>
    new Intl.NumberFormat(locale(), {
      style: 'decimal',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      signDisplay: 'negative',
    }),
);
const SIGNED_DECIMAL_FORMATTER = computed(
  () =>
    new Intl.NumberFormat(locale(), {
      style: 'decimal',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      signDisplay: 'exceptZero',
    }),
);
/** Cents dropped entirely (`{ whole: true }`) — for a figure read at a glance rather than reconciled, e.g. a chart tooltip. */
const WHOLE_FORMATTER = computed(
  () =>
    new Intl.NumberFormat(locale(), {
      style: 'decimal',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
      signDisplay: 'negative',
    }),
);

/** Splits a formatted number into its sign (`+`/`-`/``) and unsigned magnitude, so the currency symbol can be spliced in on either side of the number without ever landing between the sign and the digits. */
function signAndMagnitude(
  formatter: Intl.NumberFormat,
  amount: number,
): { sign: string; magnitude: string } {
  let sign = '';
  let magnitude = '';
  for (const part of formatter.formatToParts(amount)) {
    if (part.type === 'minusSign' || part.type === 'plusSign') {
      sign += part.value;
    } else {
      magnitude += part.value;
    }
  }
  return { sign, magnitude };
}

export type CurrencyFormatOptions = { signed?: boolean; whole?: boolean };

/** `whole` wins over `signed`: there is no signed-whole formatter, and rounding is the stronger request of the two. */
const formatterFor = ({ signed = false, whole = false }: CurrencyFormatOptions = {}) => {
  if (whole) return WHOLE_FORMATTER();
  return signed ? SIGNED_DECIMAL_FORMATTER() : DECIMAL_FORMATTER();
};

/**
 * Single source of currency-rounding truth (2 decimals, settings-driven grouping) — reused by
 * SignedAmountPipe, dashboard formatters, and chart tooltip formatters (TICKET-STAT-12) so none
 * can drift out of sync. Reads the current symbol/position/locale from `format-settings.ts`'s
 * module-level signals, kept in sync with `AppSettingsStore` by one effect
 * (TICKET-SET-03/TICKET-SET-04/TICKET-NG-10), so wrapping `computed()`s/templates/impure pipes
 * re-run automatically when any of the three change.
 *
 * `whole` rounds the cents away rather than showing `.00`; it is for a figure that is *read*, not
 * reconciled (the loan composition chart's tooltip). It has no `signed` counterpart because nothing
 * yet needs one — add the formatter when something does, rather than a matrix of unused variants.
 */
export function formatCurrency(amount: number, options?: CurrencyFormatOptions): string {
  const { sign, magnitude } = signAndMagnitude(formatterFor(options), amount);
  const symbol = currencySymbol();
  return currencySymbolPosition() === 'after'
    ? `${sign}${magnitude}${symbol}`
    : `${sign}${symbol}${magnitude}`;
}
