/**
 * The daily review-request job: texts each recent stay's guest once,
 * marks the booking before texting, and skips reviewed bookings, guests
 * without a phone and inactive properties.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const sent: { phone: string; reviewUrl: string }[] = []
const updates: { id: string; values: Record<string, unknown> }[] = []
let bookings: any[] = []
let reviewed: { booking_id: string }[] = []

function chain(result: () => unknown, onUpdate?: (v: Record<string, unknown>) => any) {
  const q: any = {}
  for (const m of ['select', 'is', 'in', 'gte', 'lt', 'order', 'limit']) q[m] = () => q
  q.then = (res: any, rej: any) => Promise.resolve(result()).then(res, rej)
  if (onUpdate) q.update = onUpdate
  return q
}

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === 'occupant_feedback') return chain(() => ({ data: reviewed }))
      return chain(() => ({ data: bookings, error: null }), (values) => {
        const u: any = { eq: (_c: string, id: string) => { updates.push({ id, values }); return u }, is: () => Promise.resolve({ error: null }) }
        return u
      })
    },
  }),
}))
vi.mock('@/lib/sms', () => ({
  sendReviewRequestSms: async (p: { phone: string; reviewUrl: string }) => { sent.push(p) },
}))

const booking = (id: string, over: Partial<any> = {}) => ({
  id, tenant_id: 't1', status: 'checked_in', check_out_date: '2026-12-10', review_token: null,
  occupants: { first_name: 'Ama', phone: '0241234567' },
  tenants: { name: 'Acacia', slug: 'acacia', business_type: 'hostel', status: 'active' },
  ...over,
})

describe('review-requests cron', () => {
  beforeEach(() => {
    sent.length = 0; updates.length = 0; reviewed = []
    delete process.env.CRON_SECRET
    process.env.NEXT_PUBLIC_APP_DOMAIN = 'gh-hostels.com'
  })

  it('texts eligible guests once, marking each booking first', async () => {
    bookings = [
      booking('b1'),
      booking('b2', { review_token: 'tok-2' }),
      booking('b3'), // reviewed already
      booking('b4', { occupants: { first_name: 'Kofi', phone: null } }),
      booking('b5', { tenants: { name: 'Old', slug: 'old', business_type: 'hostel', status: 'suspended' } }),
    ]
    reviewed = [{ booking_id: 'b3' }]
    const { GET } = await import('@/app/api/cron/review-requests/route')
    const res = await GET(new NextRequest('http://x/api/cron/review-requests'))
    const body = await res.json()

    expect(body.sent).toBe(2)
    expect(body.skipped).toEqual({ 'already reviewed': 1, 'no phone': 1, 'property not active': 1 })
    expect(updates.map((u) => u.id)).toEqual(['b1', 'b2'])
    expect(updates[0].values.review_token).toBeTruthy() // new token for b1
    expect(updates[1].values.review_token).toBeUndefined() // b2 keeps its token
    expect(sent[1].reviewUrl).toBe('https://acacia.hostels.gh-hostels.com/portal?reviewToken=tok-2')
  })

  it('dry run counts without texting or marking', async () => {
    bookings = [booking('b1')]
    const { GET } = await import('@/app/api/cron/review-requests/route')
    const body = await (await GET(new NextRequest('http://x/api/cron/review-requests?dry=1'))).json()
    expect(body).toMatchObject({ dry: true, sent: 1 })
    expect(sent).toHaveLength(0)
    expect(updates).toHaveLength(0)
  })

  it('rejects calls without the cron secret', async () => {
    process.env.CRON_SECRET = 's3cret'
    const { GET } = await import('@/app/api/cron/review-requests/route')
    const res = await GET(new NextRequest('http://x/api/cron/review-requests'))
    expect(res.status).toBe(401)
  })
})
