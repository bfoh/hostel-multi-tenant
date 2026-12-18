/**
 * Display formatting for money and dates (facelift decisions 7 and 8).
 *
 *   formatMoney(123400)            → "GH₵1,234.00"
 *   formatMoney(-2000)             → "−GH₵20.00"   (true minus sign)
 *   formatMoney(2000, {sign:'always'}) → "+GH₵20.00"
 *   formatMoney(123456789, {compact:true}) → "GH₵1.2M"
 *   formatDate('2026-12-17')       → "17 Dec 2026"
 *   formatDate(d, 'weekday')       → "Thu 17 Dec"
 *   formatDateTime(d)              → "17 Dec 2026, 14:05"
 *   formatDateRange(a, b)          → "1–31 Dec 2026"
 *   formatRelative(d)              → "2 h ago" (feeds only)
 *
 * Money input is in PESEWAS (integer minor units), like the database.
 * Every date and time is shown in Africa/Accra (UTC+0, no DST), whatever
 * the device's time zone, so server, browser and an owner's phone abroad all
 * agree and there is no hydration mismatch. Calendar dates (YYYY-MM-DD) never
 * shift a day in any zone. Don't format dates with toLocaleDateString or
 * date-fns format(): those use the device's zone.
 */

const TZ = 'Africa/Accra'
const MINUS = '\u2212'

const CURRENCY_SYMBOL: Record<string, string> = {
  GHS: 'GH₵',
  USD: '$',
  EUR: '€',
  GBP: '£',
  NGN: '₦',
  XOF: 'CFA',
}

export interface FormatMoneyOptions {
  /** auto: minus for negatives · always: + or − · never: no sign */
  sign?: 'auto' | 'always' | 'never'
  /** "GH₵1.2M" for big numbers in charts and stat tiles */
  compact?: boolean
  /** ISO code; default GHS */
  currency?: string
  /** 'parens' shows negatives as (GH₵20.00), for statements */
  negative?: 'minus' | 'parens'
  /** Drop .00 on whole amounts (price tags) */
  trimZeros?: boolean
}

export function formatMoney(pesewas: number | null | undefined, opts: FormatMoneyOptions = {}): string {
  const { sign = 'auto', compact = false, currency = 'GHS', negative = 'minus', trimZeros = false } = opts
  const value = Number(pesewas ?? 0) / 100
  const abs = Math.abs(value)
  const symbol = CURRENCY_SYMBOL[currency] ?? `${currency} `

  let body: string
  if (compact && abs >= 1000) {
    body = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(abs)
  } else {
    const whole = trimZeros && Math.round(abs * 100) % 100 === 0
    body = new Intl.NumberFormat('en-GB', {
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: whole ? 0 : 2,
    }).format(abs)
  }
  const text = `${symbol}${body}`
  const isNeg = value < 0 && body.replace(/[0.,]/g, '') !== ''
  if (isNeg && sign !== 'never') return negative === 'parens' ? `(${text})` : `${MINUS}${text}`
  if (sign === 'always' && value > 0) return `+${text}`
  return text
}

/** Plain number with thousands separators and a true minus: "1,234", "−12.5" */
export function formatNumber(n: number | null | undefined, maxFractionDigits = 0): string {
  const v = Number(n ?? 0)
  const s = new Intl.NumberFormat('en-GB', { maximumFractionDigits: maxFractionDigits }).format(Math.abs(v))
  return v < 0 ? `${MINUS}${s}` : s
}

/** "84%" or "84.5%" from 0–100 */
export function formatPercent(n: number | null | undefined, maxFractionDigits = 0): string {
  return `${formatNumber(n, maxFractionDigits)}%`
}

type DateInput = string | number | Date | null | undefined

const pad = (n: number) => String(n).padStart(2, '0')

function toDate(d: DateInput): Date | null {
  if (d === null || d === undefined || d === '') return null
  if (typeof d === 'string') {
    // A bare YYYY-MM-DD is a calendar date: pin it to midday UTC so no time
    // zone can move it to the previous or next day.
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return new Date(`${d}T12:00:00Z`)
    // A timestamp with no zone ("2026-12-16T09:30", Postgres "2026-12-16 09:30:00")
    // is Accra wall time (UTC+0), not the device's local time.
    const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)$/.exec(d)
    if (m) return new Date(`${m[1]}T${m[2]}Z`)
  }
  const date = d instanceof Date ? d : new Date(d)
  if (Number.isNaN(date.getTime())) return null
  // A Date at exactly local midnight on a device that isn't on UTC almost
  // always came from a calendar date parsed in local time (new Date(y, m, d),
  // date-fns parseISO('2026-12-16')). Read it as that calendar day, or a
  // device east of Accra would show the day before.
  if (
    d instanceof Date &&
    date.getTimezoneOffset() !== 0 &&
    date.getHours() === 0 && date.getMinutes() === 0 && date.getSeconds() === 0 && date.getMilliseconds() === 0
  ) {
    return new Date(`${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T12:00:00Z`)
  }
  return date
}

const fmtCache = new Map<string, Intl.DateTimeFormat>()
function fmt(key: string, o: Intl.DateTimeFormatOptions) {
  let f = fmtCache.get(key)
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o })
    fmtCache.set(key, f)
  }
  return f
}

function parts(d: Date) {
  const p = fmt('parts', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(d)
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? ''
  return {
    weekday: get('weekday'),
    day: get('day'),
    month: get('month').replace('Sept', 'Sep'),
    year: get('year'),
    hour: get('hour'),
    minute: get('minute'),
  }
}

/**
 * short:   17 Dec 2026  (default, everywhere)
 * weekday: Thu 17 Dec   (schedules, calendars, this-week lists)
 * long:    Thursday 17 December 2026
 * month:   Dec 2026
 * dayMonth: 17 Dec
 */
export function formatDate(d: DateInput, style: 'short' | 'weekday' | 'long' | 'month' | 'dayMonth' = 'short'): string {
  const date = toDate(d)
  if (!date) return '—'
  const p = parts(date)
  switch (style) {
    case 'weekday':
      return `${p.weekday} ${p.day} ${p.month}`
    case 'long':
      return fmt('long', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date).replace(',', '')
    case 'month':
      return `${p.month} ${p.year}`
    case 'dayMonth':
      return `${p.day} ${p.month}`
    default:
      return `${p.day} ${p.month} ${p.year}`
  }
}

/** 17 Dec 2026, 14:05 */
export function formatDateTime(d: DateInput): string {
  const date = toDate(d)
  if (!date) return '—'
  const p = parts(date)
  return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute}`
}

/** 14:05 */
export function formatTime(d: DateInput): string {
  const date = toDate(d)
  if (!date) return '—'
  const p = parts(date)
  return `${p.hour}:${p.minute}`
}

/** 1–31 Dec 2026 · 28 Nov – 3 Dec 2026 · 28 Dec 2026 – 2 Jan 2027 */
export function formatDateRange(from: DateInput, to: DateInput): string {
  const a = toDate(from)
  const b = toDate(to)
  if (!a && !b) return '—'
  if (!a) return formatDate(b)
  if (!b) return formatDate(a)
  const pa = parts(a)
  const pb = parts(b)
  if (pa.year !== pb.year) return `${formatDate(a)} – ${formatDate(b)}`
  if (pa.month !== pb.month) return `${pa.day} ${pa.month} – ${pb.day} ${pb.month} ${pb.year}`
  if (pa.day === pb.day) return formatDate(a)
  return `${pa.day}–${pb.day} ${pb.month} ${pb.year}`
}

/**
 * "just now", "5 min ago", "2 h ago", "3 d ago", then the date. Feeds only.
 * Things that already happened are never shown as "in 2 h": a time slightly
 * ahead of this device's clock (clock skew, a fast server) reads "just now".
 * Pass { allowFuture: true } for genuinely upcoming events.
 */
export function formatRelative(d: DateInput, now: Date = new Date(), opts: { allowFuture?: boolean } = {}): string {
  const date = toDate(d)
  if (!date) return '—'
  let diff = (now.getTime() - date.getTime()) / 1000
  if (diff < 0 && !opts.allowFuture) diff = 0
  const future = diff < 0
  const abs = Math.abs(diff)
  const wrap = (s: string) => (future ? `in ${s}` : `${s} ago`)
  if (abs < 60) return 'just now'
  // Compact everywhere: "5m ago", "22h ago", "3d ago", "in 2h"
  if (abs < 3600) return wrap(`${Math.round(abs / 60)}m`)
  if (abs < 86400) return wrap(`${Math.round(abs / 3600)}h`)
  if (abs < 86400 * 7) return wrap(`${Math.round(abs / 86400)}d`)
  return formatDate(date)
}

/** YYYY-MM-DD for a Date in Accra time (form values, URL params). */
export function toISODate(d: DateInput): string {
  const date = toDate(d)
  if (!date) return ''
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}
