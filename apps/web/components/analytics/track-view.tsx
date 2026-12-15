'use client'

import { useEffect, useRef } from 'react'
import { useReportWebVitals } from 'next/web-vitals'

import type { MarketplaceEventPayload, WebVitalRoute } from '@/lib/analytics/marketplace-events'
import { trackMarketplaceEvent } from '@/lib/analytics/track'
import { landingRoute, webVitalEvent, type ReportedMetric } from '@/lib/analytics/web-vitals'

/* Real-user page speed (lib/analytics/web-vitals.ts). Module-level, so it
   is shared by every TrackView in this document: the page type is fixed on
   the first one (the page the visitor landed on), and each metric is sent
   once per kind of load even though Next registers the reporter again on
   every page the visitor moves to. */
let vitalsRoute: WebVitalRoute | null | undefined
const vitalsSent = new Set<string>()
const RELEASE = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA

function reportVital(metric: ReportedMetric) {
  if (!vitalsRoute) return
  const key = `${metric.name}:${metric.navigationType ?? ''}`
  if (vitalsSent.has(key)) return
  const event = webVitalEvent(metric, vitalsRoute, RELEASE)
  if (!event) return
  vitalsSent.add(key)
  trackMarketplaceEvent(event)
}

/**
 * Records one view of a marketplace screen when it is shown. Server pages
 * render it with the event's fields; it renders nothing. Recorded from the
 * browser rather than on the server so prefetches and crawlers (which
 * mostly run no JavaScript) are not counted as visitors.
 *
 * `eventKey` changes when the same component shows a new view without
 * remounting (a new search on /browse), so that view is counted too.
 */
export function TrackView({ eventKey, ...input }: MarketplaceEventPayload & { eventKey?: string }) {
  const sentFor = useRef<string | null>(null)
  const key = eventKey ?? input.event

  // Before the reporter below registers (effects run in order).
  useEffect(() => {
    if (vitalsRoute !== undefined) return
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    vitalsRoute = landingRoute(nav?.name, window.location.pathname)
  }, [])
  useReportWebVitals(reportVital)

  useEffect(() => {
    if (sentFor.current === key) return
    sentFor.current = key
    trackMarketplaceEvent({ ...(input as MarketplaceEventPayload), referrer: document.referrer || undefined })
    // Only a new key is a new view; the input object is rebuilt every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return null
}
