/**
 * Mobile money can succeed after Paystack has sent the payer back:
 * - the redirect callbacks say "waiting for approval", never "failed";
 * - the webhook records the late success for hosted checkouts (guest portal,
 *   public booking page, pay links), which no one recorded before.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { isStillProcessing } from '@/lib/payments/verified-charge'

describe('isStillProcessing', () => {
  it.each(['ongoing', 'pending', 'processing', 'queued'])('treats %s as not finished', (status) => {
    expect(isStillProcessing({ status: true, data: { status } })).toBe(true)
  })
  it.each(['success', 'failed', 'abandoned', 'reversed'])('treats %s as finished', (status) => {
    expect(isStillProcessing({ status: true, data: { status } })).toBe(false)
  })
  it('is false for a failed lookup', () => {
    expect(isStillProcessing({ status: false, data: { status: 'pending' } })).toBe(false)
    expect(isStillProcessing(null)).toBe(false)
  })
})

// ── Webhook ────────────────────────────────────────────────────────────────

const finalizeOnlineBookingPayment = vi.fn(async () => ({ recorded: true, requiresResolution: undefined }))
const notifyOnlinePayment = vi.fn(async () => {})

vi.mock('@/lib/paystack-webhook', () => ({ verifyWebhookSignature: () => true }))
vi.mock('@/lib/payments/record-online-payment', () => ({ finalizeOnlineBookingPayment, notifyOnlinePayment }))
vi.mock('@/lib/push', () => ({ sendPushToUsers: vi.fn(async () => {}) }))
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => {
    const c: any = {
      select: () => c, eq: () => c, in: () => c, insert: () => c, update: () => c, upsert: () => c,
      maybeSingle: async () => ({ data: null, error: null }),
      single: async () => ({ data: { id: 'ledger-1' }, error: null }),
      then: (resolve: (v: unknown) => void) => resolve({ data: null, error: null }),
    }
    return { from: () => c, rpc: async () => ({ data: null, error: null }) }
  },
}))

async function deliver(data: Record<string, unknown>) {
  const { POST } = await import('@/app/api/payments/paystack/webhook/route')
  const body = JSON.stringify({
    id: Math.random(), event: 'charge.success',
    data: { reference: 'AC-1-123', currency: 'GHS', status: 'success', ...data },
  })
  return POST(new Request('http://x/api/payments/paystack/webhook', { method: 'POST', body }) as any)
}

beforeEach(() => {
  finalizeOnlineBookingPayment.mockClear()
  notifyOnlinePayment.mockClear()
})

describe('webhook records a late mobile money success', () => {
  it.each(['occupant_portal', 'public_booking', 'widget_booking'])('for a %s checkout', async (source) => {
    const res = await deliver({
      amount: 120000, channel: 'mobile_money',
      metadata: { source, booking_id: 'b-1', tenant_id: 't-1' },
    })
    expect(res.status).toBe(200)
    expect(finalizeOnlineBookingPayment).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      tenantId: 't-1', bookingId: 'b-1', amount: 120000, reference: 'AC-1-123', method: 'momo_mtn',
    }))
    expect(notifyOnlinePayment).toHaveBeenCalledTimes(1)
  })

  it('records nothing for a charge in another currency', async () => {
    await deliver({ amount: 120000, currency: 'USD', metadata: { source: 'occupant_portal', booking_id: 'b-1', tenant_id: 't-1' } })
    expect(finalizeOnlineBookingPayment).not.toHaveBeenCalled()
  })

  it('does not notify again when the callback already recorded it', async () => {
    finalizeOnlineBookingPayment.mockResolvedValueOnce({ recorded: false, requiresResolution: undefined })
    await deliver({ amount: 120000, metadata: { source: 'public_booking', booking_id: 'b-1', tenant_id: 't-1' } })
    expect(finalizeOnlineBookingPayment).toHaveBeenCalledTimes(1)
    expect(notifyOnlinePayment).not.toHaveBeenCalled()
  })
})
