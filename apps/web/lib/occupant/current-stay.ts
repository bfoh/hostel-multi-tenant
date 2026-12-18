/**
 * Which of a guest's bookings is "their stay" for requests and reports.
 *
 * Picking the newest booking by created_at chose a guest's next booking
 * (say, next term's room) over the room they are in now. Order instead:
 * 1. a booking they are checked in to (the latest arrival if several);
 * 2. else the next confirmed arrival, today or later;
 * 3. else the most recent confirmed arrival that has passed.
 */
export interface StayCandidate {
  status: string
  check_in_date: string
}

export const STAY_STATUSES = ['checked_in', 'confirmed'] as const

export function pickCurrentStay<T extends StayCandidate>(bookings: T[] | null | undefined, today: string): T | null {
  const list = bookings ?? []
  const byArrival = (a: T, b: T) => a.check_in_date.localeCompare(b.check_in_date)

  const checkedIn = list.filter((b) => b.status === 'checked_in').sort(byArrival)
  if (checkedIn.length) return checkedIn[checkedIn.length - 1]

  const confirmed = list.filter((b) => b.status === 'confirmed').sort(byArrival)
  const upcoming = confirmed.find((b) => b.check_in_date >= today)
  if (upcoming) return upcoming
  return confirmed.length ? confirmed[confirmed.length - 1] : null
}

export function todayUtc(now = new Date()): string {
  return now.toISOString().slice(0, 10)
}
