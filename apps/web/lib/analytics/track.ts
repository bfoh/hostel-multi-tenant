import type { MarketplaceEventPayload } from '@/lib/analytics/marketplace-events'

/**
 * Sends one anonymous marketplace event (see lib/analytics/marketplace-events.ts).
 * Fire-and-forget: it never throws, never delays the page, and keeps no
 * state in the browser (no cookie, no storage, no id).
 *
 * sendBeacon survives the page being left (a search submit, a booking
 * redirect to Paystack); fetch with keepalive is the fallback.
 */
export function trackMarketplaceEvent(input: MarketplaceEventPayload & { referrer?: string }): void {
  if (typeof window === 'undefined') return
  try {
    const body = JSON.stringify(input)
    const url = '/api/public/events'
    if (typeof navigator.sendBeacon === 'function' && navigator.sendBeacon(url, body)) return
    void fetch(url, { method: 'POST', body, keepalive: true, headers: { 'content-type': 'text/plain' } }).catch(() => {})
  } catch {
    // Measurement must never break the marketplace.
  }
}
