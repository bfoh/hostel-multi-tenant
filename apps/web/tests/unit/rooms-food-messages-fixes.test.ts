import { describe, expect, it, vi } from 'vitest'

const bookingRows: any[] = []
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => {
    const c: any = { select: () => c, eq: () => c, in: () => c }
    c.then = (resolve: (v: unknown) => void) => resolve({ data: bookingRows, error: null })
    return { from: () => c }
  },
}))
vi.mock('@/lib/auth/tenant', () => ({ getServerTenantId: async () => null }))

import { isInRoomTonight } from '@/lib/data/room-occupancy'
import { isPaidFoodOrder } from '@/lib/data/ops'
import { currentRoomsByOccupant } from '@/lib/occupant/current-rooms'

describe('isInRoomTonight', () => {
  const today = '2026-12-18'
  it('counts a checked-in guest until they are checked out, even on their leaving day', () => {
    expect(isInRoomTonight({ status: 'checked_in', check_in_date: '2026-12-01', check_out_date: '2026-12-18' }, today)).toBe(true)
    expect(isInRoomTonight({ status: 'checked_in', check_in_date: '2026-12-01', check_out_date: '2026-12-16' }, today)).toBe(true)
  })
  it('does not count a future arrival', () => {
    expect(isInRoomTonight({ status: 'confirmed', check_in_date: '2026-12-20', check_out_date: '2026-12-25' }, today)).toBe(false)
  })
  it('counts a confirmed or held stay that covers tonight, not one that ended', () => {
    expect(isInRoomTonight({ status: 'confirmed', check_in_date: '2026-12-18', check_out_date: '2026-12-19' }, today)).toBe(true)
    expect(isInRoomTonight({ status: 'pending_payment', check_in_date: '2026-12-10', check_out_date: null }, today)).toBe(true)
    expect(isInRoomTonight({ status: 'confirmed', check_in_date: '2026-12-10', check_out_date: '2026-12-18' }, today)).toBe(false)
  })
  it('never counts a finished or cancelled booking', () => {
    for (const status of ['checked_out', 'cancelled', 'no_show', 'enquiry']) {
      expect(isInRoomTonight({ status, check_in_date: '2026-12-10', check_out_date: '2026-12-25' }, today)).toBe(false)
    }
  })
})

describe('isPaidFoodOrder', () => {
  it('counts online orders once paid and cash orders once collected', () => {
    expect(isPaidFoodOrder({ status: 'placed', payment_method: 'online', paid_at: '2026-12-18T09:00:00Z' })).toBe(true)
    expect(isPaidFoodOrder({ status: 'placed', payment_method: 'online', paid_at: null })).toBe(false)
    expect(isPaidFoodOrder({ status: 'ready', payment_method: 'cash_on_pickup', paid_at: null })).toBe(false)
    expect(isPaidFoodOrder({ status: 'picked_up', payment_method: 'cash_on_pickup', paid_at: null })).toBe(true)
    expect(isPaidFoodOrder({ status: 'cancelled', payment_method: 'online', paid_at: '2026-12-18T09:00:00Z' })).toBe(false)
  })
})

describe('currentRoomsByOccupant', () => {
  it("gives each guest the room they are in now, not next term's", async () => {
    bookingRows.splice(0, bookingRows.length,
      { occupant_id: 'o1', status: 'confirmed', check_in_date: '2027-05-10', rooms: { room_number: 'A-102', block: 'A' } },
      { occupant_id: 'o1', status: 'checked_in', check_in_date: '2026-09-01', rooms: { room_number: 'A-101', block: 'A' } },
      { occupant_id: 'o2', status: 'confirmed', check_in_date: '2026-12-20', rooms: [{ room_number: 'B-104', block: 'B' }] },
    )
    const rooms = await currentRoomsByOccupant('t1', ['o1', 'o2', 'o3'])
    expect(rooms.get('o1')?.room_number).toBe('A-101')
    expect(rooms.get('o2')?.room_number).toBe('B-104')
    expect(rooms.has('o3')).toBe(false)
  })
})
