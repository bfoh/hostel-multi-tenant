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

/** The redesign's search target: at least this many searches per 100
 *  homepage visits (docs/marketplace/measurement.md). */
export const SEARCH_RATE_TARGET = 60

export interface PlanTargets {
  homeVisits: number
  searches: number
  /** Searches per 100 homepage visits; null with no homepage visits. A
   *  ratio of totals: it can pass 100 when visitors search again on /browse. */
  searchRate: number | null
  bookingStarts: {
    current: number
    previous: number
    /** Change against the previous period of the same length, in percent;
     *  null when the previous period had none. */
    changePct: number | null
    /** Booking forms opened per 100 homepage visits, this period. */
    per100Visits: number | null
  }
}

const totalOf = (totals: Array<{ step: string; total: number | string }>, step: string) =>
  Number(totals.find((t) => t.step === step)?.total ?? 0) || 0
const per100 = (n: number, of: number) => (of > 0 ? Math.round((n / of) * 1000) / 10 : null)

/** The plan's targets for one period, against the period before it. */
export function planTargets(
  current: Array<{ step: string; total: number | string }>,
  previous: Array<{ step: string; total: number | string }>,
): PlanTargets {
  const homeVisits = totalOf(current, 'home_view')
  const searches = totalOf(current, 'results_search')
  const starts = totalOf(current, 'book_view')
  const before = totalOf(previous, 'book_view')
  return {
    homeVisits,
    searches,
    searchRate: per100(searches, homeVisits),
    bookingStarts: {
      current: starts,
      previous: before,
      changePct: before > 0 ? Math.round(((starts - before) / before) * 1000) / 10 : null,
      per100Visits: per100(starts, homeVisits),
    },
  }
}
