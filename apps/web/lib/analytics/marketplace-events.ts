import { z } from 'zod'

/**
 * Anonymous marketplace funnel events (migration 152).
 *
 * Counts only: no cookie, no browser storage, no IP, no user or session id.
 * Each event accepts a short whitelist of fields, so nothing personal (a
 * typed search phrase, a name, a phone number) can be stored. The search
 * phrase is reduced to "was one typed?"; the town is a public place name.
 *
 * Shared by the client helper (lib/analytics/track.ts) and the route that
 * stores events (app/api/public/events/route.ts).
 */

export const MARKETPLACE_EVENTS = [
  'home_view',
  'results_view',
  'listing_view',
  'book_view',
  'booking_submitted',
] as const
export type MarketplaceEvent = (typeof MARKETPLACE_EVENTS)[number]

const vertical = z.enum(['hostel', 'hotel', 'apartment']).optional()
const referrer = z.string().max(2048).optional()
const slug = z.string().min(1).max(100).regex(/^[a-z0-9-]+$/)

export const marketplaceEventSchema = z.discriminatedUnion('event', [
  z.object({
    event: z.literal('home_view'),
    vertical,
    referrer,
  }).strict(),
  z.object({
    event: z.literal('results_view'),
    vertical,
    referrer,
    props: z.object({
      has_query: z.boolean(),
      town: z.string().trim().max(80).optional(),
      results: z.number().int().min(0).max(1_000_000),
      page: z.number().int().min(1).max(10_000),
    }).strict(),
  }).strict(),
  z.object({
    event: z.literal('listing_view'),
    vertical,
    referrer,
    slug,
  }).strict(),
  z.object({
    event: z.literal('book_view'),
    vertical,
    referrer,
    slug,
  }).strict(),
  z.object({
    event: z.literal('booking_submitted'),
    vertical,
    referrer,
    slug,
    props: z.object({
      pay_mode: z.enum(['online', 'on_arrival']),
    }).strict(),
  }).strict(),
])
export type MarketplaceEventInput = z.infer<typeof marketplaceEventSchema>
/** What the browser sends, before the referrer is added: one event's own
 *  fields (Omit is applied per event, so each keeps its own shape). */
export type MarketplaceEventPayload = MarketplaceEventInput extends infer T
  ? T extends unknown ? Omit<T, 'referrer'> : never
  : never

export type Device = 'mobile' | 'tablet' | 'desktop' | 'unknown'

/** Rough device class from the User-Agent; enough to split phone from desktop. */
export function deviceFromUserAgent(ua: string | null | undefined): Device {
  if (!ua) return 'unknown'
  if (/iPad|Tablet|PlayBook|Silk|Kindle/i.test(ua)) return 'tablet'
  if (/Android/i.test(ua) && !/Mobile/i.test(ua)) return 'tablet'
  if (/Mobi|iPhone|iPod|Android|Opera Mini|IEMobile/i.test(ua)) return 'mobile'
  return 'desktop'
}

/** Crawlers, link previews and audit tools, which would inflate the counts. */
export function isAutomatedUserAgent(ua: string | null | undefined): boolean {
  if (!ua) return true
  return /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|headless|lighthouse|pagespeed|pingdom|uptime|curl|wget|python-requests|node-fetch|axios/i.test(ua)
}

/** Host part of a referrer URL, lower-cased; the path and query are dropped
 *  because they can carry personal details. */
export function referrerHost(referrerUrl: string | null | undefined): string | null {
  if (!referrerUrl) return null
  try {
    const { protocol, hostname } = new URL(referrerUrl)
    if (protocol !== 'http:' && protocol !== 'https:') return null
    return hostname.toLowerCase().slice(0, 255) || null
  } catch {
    return null
  }
}
