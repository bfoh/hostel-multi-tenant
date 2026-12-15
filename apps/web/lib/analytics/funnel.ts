/**
 * Turns marketplace_funnel() totals (migration 152) into ordered report rows.
 * Visitors can enter at any step (a Google result opens a property page
 * directly), so "of previous step" is a ratio of totals, not the share of
 * the same people who moved on.
 */

export const FUNNEL_STEPS = [
  { step: 'home_view',         label: 'Homepage visits' },
  { step: 'results_view',      label: 'Search results shown' },
  { step: 'listing_view',      label: 'Property pages viewed' },
  { step: 'book_view',         label: 'Booking forms opened' },
  { step: 'booking_submitted', label: 'Bookings submitted' },
  { step: 'booking_created',   label: 'Bookings created (public form)' },
  { step: 'booking_paid',      label: 'Of those, with a payment' },
] as const

export interface FunnelRow {
  step: string
  label: string
  total: number
  /** Percentage of the step before, or null for the first step or when the
   *  step before is zero. */
  ofPrevious: number | null
}

export function funnelRows(totals: Array<{ step: string; total: number | string }>): FunnelRow[] {
  const byStep = new Map(totals.map((t) => [t.step, Number(t.total) || 0]))
  return FUNNEL_STEPS.map(({ step, label }, i) => {
    const total = byStep.get(step) ?? 0
    const previous = i === 0 ? 0 : byStep.get(FUNNEL_STEPS[i - 1].step) ?? 0
    return {
      step,
      label,
      total,
      ofPrevious: i === 0 || previous === 0 ? null : Math.round((total / previous) * 1000) / 10,
    }
  })
}

export const FUNNEL_PERIODS = [7, 30, 90] as const
export type FunnelPeriod = (typeof FUNNEL_PERIODS)[number]

export function parseFunnelPeriod(raw: string | undefined): FunnelPeriod {
  const n = Number(raw)
  return (FUNNEL_PERIODS as readonly number[]).includes(n) ? (n as FunnelPeriod) : 30
}
