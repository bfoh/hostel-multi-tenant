/**
 * Pure types + helpers for preventive-maintenance schedules.
 *
 * This file intentionally avoids `next/headers` or any server-only imports so
 * it can be pulled into client components (e.g. the PM schedule form) without
 * contaminating the browser bundle with server APIs.
 */

export type PmFrequency = 'daily' | 'weekly' | 'fortnightly' | 'monthly' | 'quarterly' | 'biannual' | 'annual'
export type PmStatus    = 'active' | 'paused' | 'archived'

export interface PmSchedule {
  id:                    string
  title:                 string
  description:           string | null
  category:              string
  room_id:               string | null
  location_note:         string | null
  frequency:             PmFrequency
  interval_value:        number
  start_date:            string
  next_due_date:         string
  last_run_date:         string | null
  default_priority:      string
  default_contractor_id: string | null
  estimated_cost_ghs:    number | null
  status:                PmStatus
  notes:                 string | null
  created_at:            string
  updated_at:            string
  room?:                 { room_number: string; block: string | null } | null
  contractor?:           { name: string } | null
}

/** Months in one step of a month-based frequency, or null for day-based ones. */
const MONTHS: Partial<Record<PmFrequency, number>> = { monthly: 1, quarterly: 3, biannual: 6, annual: 12 }
const DAYS:   Partial<Record<PmFrequency, number>> = { daily: 1, weekly: 7, fortnightly: 14 }

/**
 * The date `steps` periods after `from` (YYYY-MM-DD). Works in UTC so the
 * browser's time zone can't shift the day, and a month step from the 31st
 * lands on the last day of a shorter month (31 Jan + 1 month = 28/29 Feb).
 */
function addPeriods(from: string, freq: PmFrequency, interval: number, steps: number): string {
  const [y, m, d] = from.slice(0, 10).split('-').map(Number)
  const n = Math.max(1, interval || 1) * steps
  const months = MONTHS[freq]
  if (months != null) {
    const target = new Date(Date.UTC(y, m - 1 + months * n, 1))
    const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
    target.setUTCDate(Math.min(d, lastDay))
    return target.toISOString().slice(0, 10)
  }
  const days = (DAYS[freq] ?? 1) * n
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/** One period after `from`. */
export function computeNextDue(from: string, freq: PmFrequency, interval: number): string {
  return addPeriods(from, freq, interval, 1)
}

/**
 * The due date a schedule should have, worked out from its timing:
 * - never run: the start date (the first work order is due on Starts);
 * - run before: the first date of the series (start, start + 1 period, ...)
 *   that falls after the last run.
 * Used when a schedule is created and when its timing is edited.
 */
export function scheduleNextDue(s: {
  start_date:     string
  frequency:      PmFrequency
  interval_value: number
  last_run_date?: string | null
}): string {
  const start = s.start_date.slice(0, 10)
  const last  = s.last_run_date?.slice(0, 10)
  if (!last || last < start) return start
  // Step from the start each time (not from the previous date) so month-end
  // clamping doesn't drift: 31 Jan, 28 Feb, 31 Mar, ...
  for (let k = 1; k <= 5000; k++) {
    const d = addPeriods(start, s.frequency, s.interval_value, k)
    if (d > last) return d
  }
  return computeNextDue(last, s.frequency, s.interval_value)
}

/** True when an edit changes the schedule's frequency, interval or start date. */
export function timingChanged(
  current: { frequency: PmFrequency; interval_value: number; start_date: string },
  patch:   { frequency?: PmFrequency; interval_value?: number; start_date?: string },
): boolean {
  return (patch.frequency      !== undefined && patch.frequency      !== current.frequency)
      || (patch.interval_value !== undefined && patch.interval_value !== current.interval_value)
      || (patch.start_date     !== undefined && patch.start_date     !== current.start_date?.slice(0, 10))
}

export const FREQUENCY_LABELS: Record<PmFrequency, string> = {
  daily:       'Daily',
  weekly:      'Weekly',
  fortnightly: 'Fortnightly',
  monthly:     'Monthly',
  quarterly:   'Quarterly',
  biannual:    'Bi-annual',
  annual:      'Annual',
}
