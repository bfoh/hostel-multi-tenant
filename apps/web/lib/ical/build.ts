/**
 * Beddilo's own bookings for one room as an iCal feed, for Airbnb,
 * Booking.com and others to import so they stop selling those dates. No
 * guest details: every event just says the room isn't available.
 *
 * Only Beddilo bookings go out, never dates imported from other sites:
 * sending those back would make each site keep re-blocking the other.
 */

export interface StayInterval {
  /** Stable id for the event (a booking id, or a range key). */
  id: string
  check_in: string
  /** Check-out day, YYYY-MM-DD (exclusive). */
  check_out: string
}

const DAY_MS = 86_400_000

function addDays(iso: string, n: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10)
}

/**
 * The date ranges a room is full: every booking for a room that takes one
 * booking at a time (hotels), or, for a shared room with `capacity` beds,
 * the nights where that many bookings overlap.
 */
export function fullRanges(stays: readonly StayInterval[], capacity: number, roomKey: string): StayInterval[] {
  const valid = stays.filter((s) => s.check_out > s.check_in)
  if (capacity <= 1) return [...valid].sort((a, b) => a.check_in.localeCompare(b.check_in))

  // Sweep: +1 at check-in, −1 at check-out; full while the count ≥ capacity.
  const points = new Map<string, number>()
  for (const s of valid) {
    points.set(s.check_in, (points.get(s.check_in) ?? 0) + 1)
    points.set(s.check_out, (points.get(s.check_out) ?? 0) - 1)
  }
  const days = Array.from(points.keys()).sort()
  const ranges: StayInterval[] = []
  let count = 0
  let start: string | null = null
  for (const day of days) {
    count += points.get(day)!
    if (count >= capacity && start === null) start = day
    else if (count < capacity && start !== null) {
      ranges.push({ id: `${roomKey}-${start}`, check_in: start, check_out: day })
      start = null
    }
  }
  return ranges
}

/** Text values escaped for iCal. */
function text(v: string): string {
  return v.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** Lines longer than 75 octets folded (RFC 5545 §3.1). */
function fold(line: string): string {
  const bytes = Buffer.from(line, 'utf8')
  if (bytes.length <= 75) return line
  const parts: string[] = []
  let cur = ''
  let curBytes = 0
  for (const ch of line) {
    const n = Buffer.byteLength(ch, 'utf8')
    if (curBytes + n > (parts.length === 0 ? 75 : 74)) {
      parts.push(cur)
      cur = ''
      curBytes = 0
    }
    cur += ch
    curBytes += n
  }
  parts.push(cur)
  return parts.join('\r\n ')
}

const ymd = (iso: string) => iso.replaceAll('-', '')

export function buildICal(opts: {
  calendarName: string
  ranges: readonly StayInterval[]
  /** When this feed was made, for DTSTAMP. */
  now: Date
}): string {
  const stamp = opts.now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Beddilo//Calendar sync//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${text(opts.calendarName)}`,
  ]
  for (const r of opts.ranges) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${text(r.id)}@beddilo.com`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(r.check_in)}`,
      `DTEND;VALUE=DATE:${ymd(r.check_out)}`,
      'SUMMARY:Booked on Beddilo',
      'TRANSP:OPAQUE',
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}

/** A room on hold (maintenance or blocked) shown as unavailable for a year. */
export function holdRange(roomKey: string, today: string): StayInterval {
  return { id: `${roomKey}-hold`, check_in: today, check_out: addDays(today, 365) }
}
