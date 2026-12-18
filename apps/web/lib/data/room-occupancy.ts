/**
 * Whether a booking holds a bed in its room tonight.
 *
 * - A checked-in guest is in the room until they are checked out, even on
 *   or after their check-out date (they used to drop off on the day they
 *   leave, while still there).
 * - A confirmed or held booking counts from its check-in date up to, not
 *   including, its check-out date. Future arrivals no longer count as
 *   occupying the room today.
 */
const HOLDS_BED = new Set(['pending_payment', 'pending_confirmation', 'confirmed'])

export function isInRoomTonight(
  b: { status: string; check_in_date: string; check_out_date: string | null },
  today: string,
): boolean {
  if (b.status === 'checked_in') return true
  if (!HOLDS_BED.has(b.status)) return false
  return b.check_in_date <= today && (b.check_out_date == null || b.check_out_date > today)
}
