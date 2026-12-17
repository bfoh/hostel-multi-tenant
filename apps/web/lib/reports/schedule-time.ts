/**
 * When a scheduled report next goes out. Reports send at 06:00 in Ghana,
 * which is UTC all year (no daylight saving), so the sums stay in UTC.
 */

export type ReportFrequency = 'daily' | 'weekly' | 'monthly'

const SEND_HOUR_UTC = 6

/**
 * The first send time strictly after `from`.
 * Weekly: `dayOfWeek` 0 = Sunday … 6 = Saturday, Monday when missing.
 * Monthly: `dayOfMonth` 1–28, the 1st when missing.
 */
export function computeNextRun(
  frequency: ReportFrequency,
  dayOfWeek?: number | null,
  dayOfMonth?: number | null,
  from: Date = new Date(),
): Date {
  const at = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d, SEND_HOUR_UTC, 0, 0, 0))
  const y = from.getUTCFullYear()
  const m = from.getUTCMonth()
  const d = from.getUTCDate()

  if (frequency === 'daily') {
    const today = at(y, m, d)
    return today > from ? today : at(y, m, d + 1)
  }

  if (frequency === 'weekly') {
    const dow = dayOfWeek ?? 1
    const ahead = (dow - from.getUTCDay() + 7) % 7
    const candidate = at(y, m, d + ahead)
    return candidate > from ? candidate : at(y, m, d + ahead + 7)
  }

  const dom = Math.min(Math.max(dayOfMonth ?? 1, 1), 28)
  const thisMonth = at(y, m, dom)
  return thisMonth > from ? thisMonth : at(y, m + 1, dom)
}

/**
 * The days a report sent at `runAt` covers, as YYYY-MM-DD, both ends
 * included: daily is yesterday and today so far, weekly the last 7 days,
 * monthly the month up to today.
 */
export function reportPeriod(frequency: ReportFrequency, runAt: Date): { from: string; to: string } {
  const day = (offset: number, monthOffset = 0) =>
    new Date(Date.UTC(runAt.getUTCFullYear(), runAt.getUTCMonth() + monthOffset, runAt.getUTCDate() + offset))
      .toISOString()
      .slice(0, 10)
  const to = day(0)
  if (frequency === 'daily') return { from: day(-1), to }
  if (frequency === 'weekly') return { from: day(-7), to }
  return { from: day(0, -1), to }
}
