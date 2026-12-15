import {
  WEB_VITAL_METRICS,
  webVitalRoute,
  type MarketplaceEventPayload,
  type WebVitalMetric,
  type WebVitalRoute,
} from '@/lib/analytics/marketplace-events'

/**
 * Real-user page speed for the marketplace (migration 153): the three Core
 * Web Vitals from each real page load, sent through the same anonymous
 * events pipeline as the funnel, and summarised for /admin/marketplace.
 *
 * A metric describes the whole document, so it is credited to the page the
 * visitor landed on, not to a page they moved to afterwards. Next calls the
 * reporter again each time a tracked page mounts, so each metric is sent
 * once per document and kind of load.
 */

/** Google's "good" limits, judged at the 75th percentile. */
export const GOOD: Record<WebVitalMetric, number> = { LCP: 2500, INP: 200, CLS: 0.1 }
/** The redesign's own target for loading: the main content in under 2 s. */
export const PLAN_LCP_TARGET_MS = 2000
/** Below this many page loads, a p75 says little; shown as "too few". */
export const MIN_SAMPLES = 30

export interface ReportedMetric {
  name: string
  value: number
  rating: 'good' | 'needs-improvement' | 'poor'
  navigationType?: string
}

/**
 * The page type to credit this document's measurements to: the page it
 * first loaded, if that is a marketplace page. Null when the visitor
 * reached this page by moving inside the app from another one, because
 * the document's load then belongs to that other page.
 */
export function landingRoute(navigationEntryUrl: string | undefined, currentPathname: string): WebVitalRoute | null {
  if (!navigationEntryUrl) return null
  let landed: string
  try {
    landed = new URL(navigationEntryUrl).pathname
  } catch {
    return null
  }
  return landed === currentPathname ? webVitalRoute(currentPathname) : null
}

const NAV_TYPES = ['navigate', 'reload', 'back-forward', 'back-forward-cache', 'prerender', 'restore'] as const

/** The event for one metric, or null for metrics we don't record. */
export type WebVitalPayload = Extract<MarketplaceEventPayload, { event: 'web_vital' }>

export function webVitalEvent(metric: ReportedMetric, route: WebVitalRoute, release?: string): WebVitalPayload | null {
  if (!(WEB_VITAL_METRICS as readonly string[]).includes(metric.name)) return null
  if (!Number.isFinite(metric.value) || metric.value < 0) return null
  const name = metric.name as WebVitalMetric
  const nav = (NAV_TYPES as readonly string[]).includes(metric.navigationType ?? '') ? (metric.navigationType as (typeof NAV_TYPES)[number]) : undefined
  const shortRelease = release && /^[a-f0-9]{7,40}$/.test(release) ? release.slice(0, 7) : undefined
  return {
    event: 'web_vital',
    props: {
      metric: name,
      // Whole milliseconds for timings; CLS to four decimals.
      value: Math.min(120_000, name === 'CLS' ? Math.round(metric.value * 10_000) / 10_000 : Math.round(metric.value)),
      rating: metric.rating,
      route,
      ...(nav ? { nav } : {}),
      ...(shortRelease ? { release: shortRelease } : {}),
    },
  }
}

/** One row of marketplace_web_vitals(). */
export interface VitalsRow {
  route: string
  metric: string
  device: string
  samples: number | string
  p75: number | string | null
  good: number | string
  needs_improvement: number | string
  poor: number | string
}

export interface VitalsCell {
  samples: number
  p75: number | null
  /** Share of loads rated good, 0–100. */
  goodPct: number | null
  /** Enough loads for the p75 to mean something. */
  enough: boolean
  /** p75 within Google's good limit (null when there are too few loads). */
  passes: boolean | null
}

const ROUTE_ORDER: WebVitalRoute[] = ['home', 'browse', 'listing', 'book']

/**
 * The dashboard table for one device class: a row per page type, a cell
 * per metric. Phones and computers are never mixed (Google reports them
 * separately, and phones are most of the marketplace's visitors).
 */
export function vitalsTable(rows: VitalsRow[], device: 'mobile' | 'desktop'): Array<{ route: WebVitalRoute; cells: Record<WebVitalMetric, VitalsCell> }> {
  const pick = rows.filter((r) => r.device === device)
  return ROUTE_ORDER.map((route) => {
    const cells = {} as Record<WebVitalMetric, VitalsCell>
    for (const metric of WEB_VITAL_METRICS) {
      const r = pick.find((x) => x.route === route && x.metric === metric)
      const samples = r ? Number(r.samples) || 0 : 0
      const p75 = r && r.p75 !== null ? Number(r.p75) : null
      const enough = samples >= MIN_SAMPLES
      cells[metric] = {
        samples,
        p75,
        goodPct: samples > 0 ? Math.round((Number(r!.good) / samples) * 100) : null,
        enough,
        passes: enough && p75 !== null ? p75 <= GOOD[metric] : null,
      }
    }
    return { route, cells }
  })
}

/** "1.8 s", "120 ms", "0.04". */
export function formatVital(metric: WebVitalMetric, value: number | null): string {
  if (value === null) return '—'
  if (metric === 'CLS') return value.toFixed(2)
  if (metric === 'LCP') return `${(value / 1000).toFixed(1)} s`
  return `${Math.round(value)} ms`
}
