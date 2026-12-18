/**
 * Bulk "Record cash paid" never records cash against a cancelled or no-show
 * booking, even when one is in the selection.
 */
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const rpc = vi.fn(async () => ({ data: { ok: true }, error: null }))
const ROWS = [
  { id: 'b-due', final_amount: 50000, paid_amount: 10000, status: 'checked_in' },
  { id: 'b-cancelled', final_amount: 30000, paid_amount: 0, status: 'cancelled' },
  { id: 'b-noshow', final_amount: 20000, paid_amount: 0, status: 'no_show' },
  { id: 'b-paid', final_amount: 40000, paid_amount: 40000, status: 'checked_out' },
]

vi.mock('@/lib/auth/tenant', () => ({ getServerTenantId: async () => 't1' }))
vi.mock('@/lib/auth/tenant-role', () => ({ requireTenantRole: async () => ({ userId: 'u1', role: 'owner' }) }))
vi.mock('@/lib/bookings/cancel-booking', () => ({ cancelBooking: vi.fn() }))
vi.mock('@/lib/supabase/tenant-admin', () => ({
  createTenantAdminClientFromHeaders: async () => ({
    from: () => {
      const q = { select: () => q, in: () => q, eq: async () => ({ data: ROWS, error: null }) }
      return q
    },
    rpc,
  }),
}))

beforeEach(() => rpc.mockClear())

describe('bulk record cash paid', () => {
  it('records the balance only on bookings that still owe it', async () => {
    const { POST } = await import('@/app/api/bookings/bulk/route')
    const res = await POST(new NextRequest('https://x.test/api/bookings/bulk', {
      method: 'POST',
      body: JSON.stringify({ ids: ROWS.map((r) => r.id), action: 'mark_paid' }),
    }))
    const body = await res.json()

    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith('record_booking_payment', expect.objectContaining({
      p_booking_id: 'b-due', p_amount: 40000, p_method: 'cash',
    }))
    expect(body).toMatchObject({ ok: true, affected: 1, alreadyPaid: 1, skippedCancelled: 2 })
  })
})
