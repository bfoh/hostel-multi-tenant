/**
 * Whether a guest's stay is over, for asking for (and accepting) a review.
 * Over means staff checked the guest out, or the guest is still marked
 * checked in but their check-out date has passed: many properties never
 * click "Check out" (production, Dec 2026: 2 bookings ever checked out,
 * 19 checked-in or confirmed past their date). A booking that was only
 * confirmed never counts: the guest may not have arrived.
 */
export function stayIsOver(
  status: string | null | undefined,
  checkOutDate: string | null | undefined,
  today: string = todayInGhana(),
): boolean {
  if (status === 'checked_out') return true
  return status === 'checked_in' && !!checkOutDate && checkOutDate <= today
}

/** Today's date in Ghana (GMT all year) as YYYY-MM-DD. */
export function todayInGhana(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}
