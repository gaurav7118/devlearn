/** Display rounding for route totals: exact decimals (166.8h) read as
 * false precision in stats/demo copy. Honesty maths keeps exact
 * values; only displayed totals use ~rounded hours. */
export function approxHours(hours: number): string {
  return `~${Math.round(hours)}h`;
}
