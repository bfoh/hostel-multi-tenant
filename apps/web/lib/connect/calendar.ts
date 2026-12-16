/**
 * The calendar a property's own system pushes through Beddilo Connect
 * (table category_inventory): per room type and night, rooms free, price,
 * closed and minimum stay. Pure rules here; loading is in
 * lib/connect/settings.ts.
 *
 * The rules match the database (migration 156), which has the final say
 * when a booking is made:
 *   - a stay uses every night of [check-in, check-out), or only the check-in
 *     date for semester rooms;
 *   - a night is sellable when the property sent it, it isn't closed, and it
 *     has a room free (or no limit set);
 *   - the minimum stay is the one on the check-in night.
 */

export interface CalendarDay {
  stay_date: string
  units_available: number | null
  /** Pesewas per rate unit; null = the room type's base_rate. */
  price: number | null
  closed: boolean
  min_stay: number | null
}

/** Days by date (YYYY-MM-DD) for one room type. */
export type RoomCalendar = Map<string, CalendarDay>

const DAY_MS = 86_400_000

export function addDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to.slice(0, 10)}T00:00:00Z`) - Date.parse(`${from.slice(0, 10)}T00:00:00Z`)) / DAY_MS)
}

/** The calendar nights a stay uses (same as SQL connect_stay_dates). */
export function stayDates(rateUnit: string | null | undefined, checkIn: string, checkOut: string | null | undefined): string[] {
  if (rateUnit === 'semester' || !checkOut || checkOut <= checkIn) return [checkIn.slice(0, 10)]
  const nights = daysBetween(checkIn, checkOut)
  return Array.from({ length: nights }, (_, i) => addDays(checkIn, i))
}

export type StayAvailability =
  | { ok: true }
  | { ok: false; reason: 'not_open' | 'closed' | 'sold_out'; date: string }
  | { ok: false; reason: 'min_stay'; min_stay: number }

/** Whether a room type can be sold for a stay, and if not, why. */
export function stayAvailability(
  calendar: RoomCalendar | undefined,
  rateUnit: string | null | undefined,
  checkIn: string,
  checkOut: string | null | undefined,
): StayAvailability {
  const dates = stayDates(rateUnit, checkIn, checkOut)
  for (const date of dates) {
    const day = calendar?.get(date)
    if (!day) return { ok: false, reason: 'not_open', date }
    if (day.closed) return { ok: false, reason: 'closed', date }
    if (day.units_available !== null && day.units_available <= 0) return { ok: false, reason: 'sold_out', date }
  }
  const first = calendar?.get(dates[0])
  if (rateUnit !== 'semester' && first?.min_stay && checkOut && daysBetween(checkIn, checkOut) < first.min_stay) {
    return { ok: false, reason: 'min_stay', min_stay: first.min_stay }
  }
  return { ok: true }
}

/** What a guest is told when a stay can't be booked. */
export function unavailableMessage(a: Exclude<StayAvailability, { ok: true }>): string {
  if (a.reason === 'min_stay') return `This room needs a stay of at least ${a.min_stay} nights from that date.`
  return 'This room isn’t available for those dates. Try other dates or another room.'
}

/** The price per unit on a date from the calendar, or null to use base_rate. */
export function calendarPrice(calendar: RoomCalendar | undefined, date: string): number | null {
  return calendar?.get(date.slice(0, 10))?.price ?? null
}

/**
 * Rooms free tonight, as the booking page shows availability: the units
 * on today's calendar row, 0 when today isn't open, or `fallback` (one
 * "available" unit) when no limit is set.
 */
export function unitsTonight(calendar: RoomCalendar | undefined, today: string, fallback = 1): number {
  const day = calendar?.get(today)
  if (!day || day.closed) return 0
  return day.units_available ?? fallback
}

/**
 * Availability counts for public pages, from the calendar a property's own
 * system sends, in the shape room_occupancy_v gives for Beddilo-managed
 * properties. A room type is bookable when any night ahead is sellable
 * (the guest's own dates are checked when they choose them). The count is
 * tonight's rooms free, and only when the property sent a number: total 0
 * keeps the page from showing a count it doesn't know.
 */
export function publicAvailability(calendar: RoomCalendar | undefined, today: string): { available: number; total: number } {
  const days = Array.from(calendar?.values() ?? []).filter((d) => d.stay_date >= today)
  const sellable = days.some((d) => !d.closed && (d.units_available === null || d.units_available > 0))
  if (!sellable) return { available: 0, total: 0 }
  const tonight = calendar?.get(today)
  const known = tonight && !tonight.closed && tonight.units_available !== null && tonight.units_available > 0
  return known ? { available: tonight.units_available!, total: tonight.units_available! } : { available: 1, total: 0 }
}
