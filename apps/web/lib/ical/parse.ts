/**
 * Reads the dates another site (Airbnb, Booking.com, Expedia, Google
 * Calendar…) says a room is taken, from its iCal (.ics) export. Only what
 * blocking needs: each event's id, first night and check-out day. Guest
 * names aren't kept; the summary is cut short and only shown to the owner.
 *
 * All-day events (DTSTART;VALUE=DATE:20270110) are the norm for these
 * feeds; DTEND is the check-out day. Timed events use their dates in Ghana
 * time (GMT), the end date counting as the check-out day.
 */

export interface CalendarBlock {
  uid: string
  /** First night, YYYY-MM-DD. */
  starts_on: string
  /** Check-out day (not a night), YYYY-MM-DD, after starts_on. */
  ends_on: string
  summary: string | null
}

export class ICalError extends Error {}

/** Events further out than this are ignored (sites export up to 2–3 years). */
export const MAX_DAYS_AHEAD = 730
/** A feed with more events than this is cut to the earliest ones. */
export const MAX_EVENTS = 2000

const DAY_MS = 86_400_000

function iso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

/** Lines with RFC 5545 folding undone (a line starting with a space or tab continues the last). */
function unfold(text: string): string[] {
  const lines: string[] = []
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    if ((raw.startsWith(' ') || raw.startsWith('\t')) && lines.length > 0) lines[lines.length - 1] += raw.slice(1)
    else lines.push(raw)
  }
  return lines
}

/** "DTSTART;VALUE=DATE:20270110" → { name: 'DTSTART', params: {VALUE: 'DATE'}, value: '20270110' } */
function property(line: string): { name: string; params: Record<string, string>; value: string } | null {
  const colon = line.indexOf(':')
  if (colon <= 0) return null
  const head = line.slice(0, colon).split(';')
  const params: Record<string, string> = {}
  for (const p of head.slice(1)) {
    const eq = p.indexOf('=')
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, '')
  }
  return { name: head[0].toUpperCase(), params, value: line.slice(colon + 1) }
}

/**
 * The day a DTSTART/DTEND value falls on, as midnight UTC in ms. A timed
 * end (check-out at 11:00) is that day, like a check-out date: the night
 * starting that day is free. An event within one day blocks that day.
 */
function dayOf(value: string): number | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(value.trim())
  if (!m) return null
  const [, y, mo, d] = m
  const day = Date.UTC(Number(y), Number(mo) - 1, Number(d))
  if (Number.isNaN(day) || Number(mo) < 1 || Number(mo) > 12 || Number(d) < 1 || Number(d) > 31) return null
  // Timed values: Ghana is GMT all year, so UTC and floating times are both
  // taken as local dates.
  return day
}

/** "P3D" / "P1W" → days (DURATION instead of DTEND); other forms → null. */
function durationDays(value: string): number | null {
  const m = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T.*)?$/.exec(value.trim())
  if (!m || (!m[1] && !m[2])) return null
  return Number(m[1] ?? 0) * 7 + Number(m[2] ?? 0)
}

function unescapeText(v: string): string {
  return v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim()
}

/**
 * The blocks in an iCal document, from yesterday up to MAX_DAYS_AHEAD,
 * earliest first. Throws ICalError when the text isn't a calendar at all,
 * so a wrong link (a web page, a login screen) is reported, never read as
 * "no bookings".
 */
export function parseICal(text: string, today: string): CalendarBlock[] {
  if (!/BEGIN:VCALENDAR/i.test(text.slice(0, 2000))) {
    throw new ICalError('This link doesn’t return a calendar (.ics). Copy the export or iCal link from the other site.')
  }
  const from = Date.parse(`${today}T00:00:00Z`) - DAY_MS
  const until = Date.parse(`${today}T00:00:00Z`) + MAX_DAYS_AHEAD * DAY_MS

  const blocks: CalendarBlock[] = []
  let event: Record<string, { params: Record<string, string>; value: string }> | null = null
  let seq = 0

  for (const line of unfold(text)) {
    const upper = line.toUpperCase()
    if (upper === 'BEGIN:VEVENT') { event = {}; continue }
    if (upper === 'END:VEVENT') {
      if (event) {
        const block = toBlock(event, ++seq, from, until)
        if (block) blocks.push(block)
      }
      event = null
      continue
    }
    if (!event) continue
    const p = property(line)
    if (p && !(p.name in event)) event[p.name] = { params: p.params, value: p.value }
  }

  blocks.sort((a, b) => a.starts_on.localeCompare(b.starts_on) || a.uid.localeCompare(b.uid))
  return blocks.slice(0, MAX_EVENTS)
}

function toBlock(
  e: Record<string, { params: Record<string, string>; value: string }>,
  seq: number,
  from: number,
  until: number,
): CalendarBlock | null {
  if (e.STATUS && e.STATUS.value.trim().toUpperCase() === 'CANCELLED') return null
  if (!e.DTSTART) return null
  const start = dayOf(e.DTSTART.value)
  if (start === null) return null

  let end: number | null = null
  if (e.DTEND) end = dayOf(e.DTEND.value)
  else if (e.DURATION) {
    const days = durationDays(e.DURATION.value)
    end = days === null ? null : start + Math.max(1, days) * DAY_MS
  }
  // No end: one day (RFC 5545 for an all-day DTSTART).
  if (end === null || end <= start) end = start + DAY_MS

  // Keep only the part from yesterday to the horizon.
  const s = Math.max(start, from)
  const en = Math.min(end, until)
  if (en <= s) return null

  const uid = (e.UID?.value.trim() || `event-${seq}-${iso(start)}`).slice(0, 500)
  const summary = e.SUMMARY ? unescapeText(e.SUMMARY.value).slice(0, 120) || null : null
  return { uid, starts_on: iso(s), ends_on: iso(en), summary }
}
