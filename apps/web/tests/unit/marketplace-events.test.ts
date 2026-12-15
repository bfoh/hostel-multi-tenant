/**
 * POST /api/public/events (migration 152): stores anonymous funnel counts
 * and nothing that identifies a person.
 */
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { deviceFromUserAgent, isAutomatedUserAgent, referrerHost } from '@/lib/analytics/marketplace-events'

const inserts: Array<Record<string, unknown>> = []
const listedSlugs = new Map([['unity-hall', 'tenant-1']])

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === 'tenants') {
        let slug = ''
        const q: any = {
          select: () => q,
          eq: (col: string, val: unknown) => { if (col === 'slug') slug = String(val); return q },
          maybeSingle: async () => ({ data: listedSlugs.has(slug) ? { id: listedSlugs.get(slug) } : null }),
        }
        return q
      }
      if (table === 'marketplace_events') {
        return { insert: async (row: Record<string, unknown>) => { inserts.push(row); return { error: null } } }
      }
      throw new Error(`unexpected table ${table}`)
    },
  }),
}))

const { POST } = await import('@/app/api/public/events/route')

const PHONE_UA = 'Mozilla/5.0 (Linux; Android 14; SM-A156E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'

function post(body: unknown, ua = PHONE_UA) {
  return POST(new NextRequest('https://gh-hostels.com/api/public/events', {
    method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: { 'user-agent': ua, 'content-type': 'text/plain' },
  }))
}

beforeEach(() => { inserts.length = 0 })

describe('POST /api/public/events', () => {
  it('stores a homepage view with only a device class and the referrer host', async () => {
    const res = await post({ event: 'home_view', vertical: 'hostel', referrer: 'https://www.google.com/search?q=kwame+0244123456' })
    expect(res.status).toBe(204)
    expect(inserts).toEqual([{
      event: 'home_view', vertical: 'hostel', tenant_id: null, device: 'mobile',
      referrer_host: 'www.google.com', props: {},
    }])
  })

  it('stores a results view with whether a phrase was typed, never the phrase', async () => {
    await post({ event: 'results_view', vertical: 'hostel', props: { has_query: true, town: 'Kumasi', results: 4, page: 1 } })
    expect(inserts[0].props).toEqual({ has_query: true, town: 'Kumasi', results: 4, page: 1 })
  })

  it('rejects any field outside the whitelist, so a name or phone cannot be stored', async () => {
    await post({ event: 'results_view', props: { has_query: true, results: 1, page: 1, q: 'Ama Mensah 0244123456' } })
    await post({ event: 'home_view', email: 'ama@example.com' })
    expect(inserts).toEqual([])
  })

  it('resolves a listed property from its slug', async () => {
    await post({ event: 'listing_view', vertical: 'hostel', slug: 'unity-hall' })
    expect(inserts[0]).toMatchObject({ event: 'listing_view', tenant_id: 'tenant-1' })
  })

  it('ignores an unknown or unlisted property', async () => {
    await post({ event: 'book_view', slug: 'not-listed' })
    expect(inserts).toEqual([])
  })

  it('ignores crawlers and audit tools', async () => {
    await post({ event: 'home_view' }, 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')
    await post({ event: 'home_view' }, 'Mozilla/5.0 (Linux; Android 11; moto g power) Chrome-Lighthouse')
    expect(inserts).toEqual([])
  })

  it('stores one page-speed measurement with the page type, never the address', async () => {
    await post({ event: 'web_vital', props: { metric: 'LCP', value: 1834, rating: 'good', route: 'listing', nav: 'navigate', release: 'e38e5fd' } })
    expect(inserts).toEqual([{
      event: 'web_vital', vertical: null, tenant_id: null, device: 'mobile', referrer_host: null,
      props: { metric: 'LCP', value: 1834, rating: 'good', route: 'listing', nav: 'navigate', release: 'e38e5fd' },
    }])
  })

  it('rejects a speed measurement with an address, an id or an unknown metric', async () => {
    await post({ event: 'web_vital', props: { metric: 'LCP', value: 1834, rating: 'good', route: 'listing', url: '/listing/unity-hall?q=ama' } })
    await post({ event: 'web_vital', props: { metric: 'LCP', value: 1834, rating: 'good', route: 'listing', id: 'v4-123' } })
    await post({ event: 'web_vital', props: { metric: 'FID', value: 10, rating: 'good', route: 'home' } })
    await post({ event: 'web_vital', props: { metric: 'LCP', value: 10, rating: 'good', route: 'dashboard' } })
    await post({ event: 'web_vital', props: { metric: 'LCP', value: -1, rating: 'good', route: 'home' } })
    expect(inserts).toEqual([])
  })

  it('answers 204 to malformed and oversized bodies without storing anything', async () => {
    expect((await post('not json')).status).toBe(204)
    expect((await post({ event: 'home_view', referrer: 'x'.repeat(5000) })).status).toBe(204)
    expect((await post({ event: 'made_up' })).status).toBe(204)
    expect(inserts).toEqual([])
  })
})

describe('event helpers', () => {
  it('classifies devices', () => {
    expect(deviceFromUserAgent(PHONE_UA)).toBe('mobile')
    expect(deviceFromUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148')).toBe('mobile')
    expect(deviceFromUserAgent('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)')).toBe('tablet')
    expect(deviceFromUserAgent('Mozilla/5.0 (Linux; Android 13; SM-X200) Safari/537.36')).toBe('tablet')
    expect(deviceFromUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0')).toBe('desktop')
    expect(deviceFromUserAgent(null)).toBe('unknown')
  })

  it('treats a missing User-Agent as automated', () => {
    expect(isAutomatedUserAgent(null)).toBe(true)
    expect(isAutomatedUserAgent(PHONE_UA)).toBe(false)
  })

  it('keeps only the referrer host', () => {
    expect(referrerHost('https://web.facebook.com/groups/knust/posts/1?ref=abc')).toBe('web.facebook.com')
    expect(referrerHost('javascript:alert(1)')).toBeNull()
    expect(referrerHost('not a url')).toBeNull()
    expect(referrerHost(undefined)).toBeNull()
  })
})

describe('funnel report rows', async () => {
  const { funnelRows, parseFunnelPeriod } = await import('@/lib/analytics/funnel')

  it('orders the steps and works out each step against the one before', () => {
    const rows = funnelRows([
      { step: 'booking_paid', total: 3 },
      { step: 'home_view', total: 1000 },
      { step: 'results_view', total: '620' },
      { step: 'listing_view', total: 310 },
    ])
    expect(rows.map((r) => r.step)).toEqual([
      'home_view', 'results_view', 'listing_view', 'book_view', 'booking_submitted', 'booking_created', 'booking_paid',
    ])
    expect(rows[0].ofPrevious).toBeNull()
    expect(rows[1]).toMatchObject({ total: 620, ofPrevious: 62 })
    expect(rows[2]).toMatchObject({ total: 310, ofPrevious: 50 })
    expect(rows[3]).toMatchObject({ total: 0, ofPrevious: 0 })
    // Nothing to compare against when the step before is zero.
    expect(rows[4].ofPrevious).toBeNull()
  })

  it('only offers the listed periods', () => {
    expect(parseFunnelPeriod('7')).toBe(7)
    expect(parseFunnelPeriod('365')).toBe(30)
    expect(parseFunnelPeriod(undefined)).toBe(30)
  })
})

describe('plan targets', async () => {
  const { planTargets } = await import('@/lib/analytics/funnel')

  it('gives searches and booking starts per 100 homepage visits, and the change on the period before', () => {
    const t = planTargets(
      [{ step: 'home_view', total: '200' }, { step: 'results_search', total: '130' }, { step: 'book_view', total: 30 }],
      [{ step: 'home_view', total: 180 }, { step: 'book_view', total: 24 }],
    )
    expect(t).toEqual({
      homeVisits: 200,
      searches: 130,
      searchRate: 65,
      bookingStarts: { current: 30, previous: 24, changePct: 25, per100Visits: 15 },
    })
  })

  it('leaves rates empty rather than dividing by zero', () => {
    const t = planTargets([], [])
    expect(t.searchRate).toBeNull()
    expect(t.bookingStarts).toEqual({ current: 0, previous: 0, changePct: null, per100Visits: null })
  })
})
