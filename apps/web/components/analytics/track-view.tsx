'use client'

import { useEffect, useRef } from 'react'

import type { MarketplaceEventPayload } from '@/lib/analytics/marketplace-events'
import { trackMarketplaceEvent } from '@/lib/analytics/track'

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

  useEffect(() => {
    if (sentFor.current === key) return
    sentFor.current = key
    trackMarketplaceEvent({ ...(input as MarketplaceEventPayload), referrer: document.referrer || undefined })
    // Only a new key is a new view; the input object is rebuilt every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return null
}
