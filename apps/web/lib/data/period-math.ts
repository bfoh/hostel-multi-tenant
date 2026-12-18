/**
 * Small, pure helpers behind the dashboard and report figures, kept apart so
 * they can be tested without a database.
 */

const DAY_MS = 86_400_000

/**
 * The same days of last month as have passed so far this month, so a
 * month-to-date figure is compared like for like: on 18 Dec this is
 * 1 Nov to 18 Nov (end exclusive: 19 Nov). Capped at the start of this month,
 * so 31 Mar compares with the whole of February.
 */
export function samePeriodLastMonth(now: Date): { from: Date; to: Date } {
  const y = now.getUTCFullYear()
  const m = now.getUTCMonth()
  const thisMonthStart = Date.UTC(y, m, 1)
  const from = Date.UTC(y, m - 1, 1)
  const to = Math.min(from + now.getUTCDate() * DAY_MS, thisMonthStart)
  return { from: new Date(from), to: new Date(to) }
}

/** Percent change, or 0 when there is nothing to compare with. */
export function percentChange(current: number, previous: number): number {
  return previous > 0 ? ((current - previous) / previous) * 100 : 0
}

export interface StaySpan {
  room_id: string | null
  check_in_date: string
  check_out_date: string | null
}

/** Whole UTC day number of a yyyy-mm-dd date. */
function dayNumber(date: string): number {
  return Math.floor(Date.parse(`${date.slice(0, 10)}T00:00:00Z`) / DAY_MS)
}

/**
 * Rooms in use on each night from `fromDate` up to, not including, `toDate`
 * (both yyyy-mm-dd). A room counts once a night however many guests or beds
 * it has, so the result can never pass the number of rooms. A stay with no
 * check-out date runs on. Stays with no room are left out.
 */
export function roomsInUseByNight(
  stays: StaySpan[],
  fromDate: string,
  toDate: string,
): Map<string, number> {
  const start = dayNumber(fromDate)
  const end = dayNumber(toDate)
  const perNight = new Map<number, Set<string>>()
  for (let d = start; d < end; d++) perNight.set(d, new Set())

  for (const s of stays) {
    if (!s.room_id) continue
    const first = Math.max(dayNumber(s.check_in_date), start)
    const last = s.check_out_date ? Math.min(dayNumber(s.check_out_date), end) : end
    for (let d = first; d < last; d++) perNight.get(d)?.add(s.room_id)
  }

  const out = new Map<string, number>()
  for (const [d, rooms] of perNight) {
    out.set(new Date(d * DAY_MS).toISOString().slice(0, 10), rooms.size)
  }
  return out
}

/** Sum of rooms in use over all nights: booked room-nights. */
export function bookedRoomNights(stays: StaySpan[], fromDate: string, toDate: string): number {
  let total = 0
  for (const n of roomsInUseByNight(stays, fromDate, toDate).values()) total += n
  return total
}

/** Rounded percentage, never above 100. */
export function cappedPct(part: number, whole: number): number {
  if (whole <= 0) return 0
  return Math.min(100, Math.round((part / whole) * 100))
}

/** Rough nights in one rate unit, to turn a weekly/monthly/semester price into a nightly one. */
export const NIGHTS_PER_RATE_UNIT: Record<string, number> = { night: 1, week: 7, month: 30, semester: 120 }

export interface PricedStay extends StaySpan {
  final_amount: number | null
  rate_per_unit: number | null
  rate_unit: string | null
}

/**
 * What a booking charges per night, from its price, never from what has
 * been paid: the booking's total over its nights, or for a stay with no
 * check-out date its rate converted to a night.
 */
export function bookingNightlyPrice(s: PricedStay): number {
  if (s.check_out_date) {
    const nights = dayNumber(s.check_out_date) - dayNumber(s.check_in_date)
    if (nights > 0 && (s.final_amount ?? 0) > 0) return Number(s.final_amount) / nights
  }
  const perUnit = NIGHTS_PER_RATE_UNIT[s.rate_unit ?? 'night'] ?? 30
  return Number(s.rate_per_unit ?? 0) / perUnit
}

/**
 * The price of the booked nights from `fromDate` up to, not including,
 * `toDate`: each stay's nightly price times its nights in the window.
 * Divided by booked room-nights this is the average rate per room night
 * (ADR). It used to be money received that month over nights, so a semester
 * paid up front showed thousands of cedis a night.
 */
export function bookedNightsValue(stays: PricedStay[], fromDate: string, toDate: string): number {
  const start = dayNumber(fromDate)
  const end = dayNumber(toDate)
  let total = 0
  for (const s of stays) {
    if (!s.room_id) continue
    const first = Math.max(dayNumber(s.check_in_date), start)
    const last = s.check_out_date ? Math.min(dayNumber(s.check_out_date), end) : end
    if (last > first) total += bookingNightlyPrice(s) * (last - first)
  }
  return Math.round(total)
}

/**
 * Whole calendar days from one YYYY-MM-DD to another (negative when `to` is
 * earlier). Both are read as UTC dates, so the server's time zone can't move
 * either by a day.
 */
export function calendarDaysBetween(from: string, to: string): number {
  const a = Date.parse(`${from.slice(0, 10)}T00:00:00Z`)
  const b = Date.parse(`${to.slice(0, 10)}T00:00:00Z`)
  return Math.round((b - a) / DAY_MS)
}

/**
 * GRA filing due date (YYYY-MM-DD) for a tax period (month is 1-based):
 * PAYE the 15th and SSNIT the 14th of the following month; VAT, NHIL and
 * GETFund the last day of the following month.
 */
export function taxFilingDueDate(kind: 'VAT + NHIL + GETFund' | 'PAYE' | 'SSNIT', year: number, month: number): string {
  const due = kind === 'PAYE' ? Date.UTC(year, month, 15)
    : kind === 'SSNIT' ? Date.UTC(year, month, 14)
    : Date.UTC(year, month + 1, 0)
  return new Date(due).toISOString().slice(0, 10)
}
