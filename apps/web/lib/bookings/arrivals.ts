/**
 * One rule for "arrivals" everywhere: a booking due in on the day that is
 * expected or has arrived (held, waiting for confirmation, confirmed,
 * checked in, or already checked out). It is the rule of the daily report
 * and owner digest (daily_movement_counts, migration 163), so the dashboard,
 * the front desk, Intelligence and the digest give the same count.
 */
export const ARRIVAL_STATUSES = [
  'pending_payment',
  'pending_confirmation',
  'confirmed',
  'checked_in',
  'checked_out',
] as const

export type ArrivalStatus = (typeof ARRIVAL_STATUSES)[number]

/** Whether a booking counts as an arrival on `date` (yyyy-mm-dd). */
export function isArrivalOn(
  b: { check_in_date: string | null | undefined; status: string },
  date: string,
): boolean {
  return String(b.check_in_date ?? '').slice(0, 10) === date
    && (ARRIVAL_STATUSES as readonly string[]).includes(b.status)
}
