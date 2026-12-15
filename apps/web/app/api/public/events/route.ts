import { NextResponse, type NextRequest } from 'next/server'

import { createAdminClient } from '@/lib/supabase/admin'
import { enforceRateLimit, publicLimiter } from '@/lib/rate-limit'
import {
  deviceFromUserAgent,
  isAutomatedUserAgent,
  marketplaceEventSchema,
  referrerHost,
} from '@/lib/analytics/marketplace-events'

/**
 * Stores one anonymous marketplace funnel event (migration 152). Called by
 * lib/analytics/track.ts with navigator.sendBeacon, which posts text/plain,
 * so the body is parsed by hand rather than with req.json().
 *
 * Nothing that identifies a person is stored: no IP (the rate limiter sees
 * it in memory only), no cookie, no user id. The User-Agent is reduced to a
 * device class, the referrer to its host.
 *
 * Always answers 204, even for rejected input: the caller is a fire-and-
 * forget beacon, and a detailed error would only help someone forging
 * events.
 */
const NO_CONTENT = () => new NextResponse(null, { status: 204 })
const MAX_BODY_BYTES = 4096

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(publicLimiter, req, 'marketplace-events')
  if (limited) return limited

  const ua = req.headers.get('user-agent')
  if (isAutomatedUserAgent(ua)) return NO_CONTENT()

  const raw = await req.text()
  if (raw.length === 0 || raw.length > MAX_BODY_BYTES) return NO_CONTENT()

  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    return NO_CONTENT()
  }

  const parsed = marketplaceEventSchema.safeParse(body)
  if (!parsed.success) return NO_CONTENT()
  const input = parsed.data

  try {
    const admin = createAdminClient()

    let tenantId: string | null = null
    if ('slug' in input) {
      const { data } = await admin
        .from('tenants')
        .select('id')
        .eq('slug', input.slug)
        .eq('listed_publicly', true)
        .maybeSingle()
      // An unknown or unlisted property is not a marketplace view.
      if (!data) return NO_CONTENT()
      tenantId = data.id
    }

    await admin.from('marketplace_events').insert({
      event: input.event,
      vertical: 'vertical' in input ? input.vertical ?? null : null,
      tenant_id: tenantId,
      device: deviceFromUserAgent(ua),
      referrer_host: 'referrer' in input ? referrerHost(input.referrer) : null,
      props: 'props' in input ? input.props : {},
    })
  } catch (err) {
    console.error('[marketplace-events] insert failed:', (err as Error).message)
  }

  return NO_CONTENT()
}
