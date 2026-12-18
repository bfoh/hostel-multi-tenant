import type { PmFrequency } from '@/lib/data/pm-schedules-shared'

/** How long one step of each frequency is, in plain units. Server-safe. */
const STEP: Record<PmFrequency, { n: number; unit: 'day' | 'week' | 'month' | 'year' }> = {
  daily:       { n: 1, unit: 'day' },
  weekly:      { n: 1, unit: 'week' },
  fortnightly: { n: 2, unit: 'week' },
  monthly:     { n: 1, unit: 'month' },
  quarterly:   { n: 3, unit: 'month' },
  biannual:    { n: 6, unit: 'month' },
  annual:      { n: 1, unit: 'year' },
}

/** "every month", "every 3 months", "every 2 weeks" (lower case, for use mid-sentence). */
export function everyPhrase(freq: PmFrequency, interval: number): string {
  const step = STEP[freq] ?? STEP.monthly
  const n = step.n * Math.max(1, interval || 1)
  return n === 1 ? `every ${step.unit}` : `every ${n} ${step.unit}s`
}

/** "Every 3 months" */
export function everyLabel(freq: PmFrequency, interval: number): string {
  const p = everyPhrase(freq, interval)
  return p.charAt(0).toUpperCase() + p.slice(1)
}

/** The unit word for the "Every" number field: "month" / "months" (per step of the frequency). */
export function intervalUnit(freq: PmFrequency, interval: number): string {
  const step = STEP[freq] ?? STEP.monthly
  const label = step.n === 1 ? step.unit : `${step.n}-${step.unit} period`
  return interval === 1 ? label : `${label}s`
}
