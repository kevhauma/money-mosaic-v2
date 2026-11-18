/**
 * `(current − prior) / |prior|` as a fraction (0.2 = +20%), or `null` when `prior` is zero so a
 * metric that only started this period never renders a misleading "±∞%" (FR-STAT-11). The one
 * percentage-change rule every stat shares (TICKET-SOLID-12).
 */
export const percentDelta = (current: number, prior: number): number | null =>
  prior === 0 ? null : (current - prior) / Math.abs(prior);
