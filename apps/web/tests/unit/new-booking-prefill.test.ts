import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/auth/tenant', () => ({
  getServerTenantId: async () => null,
  getServerBusinessType: async () => 'hostel',
}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }))
vi.mock('@/components/bookings/booking-form', () => ({ BookingForm: () => null }))

import { BookingForm } from '@/components/bookings/booking-form'
import NewBookingPage from '@/app/(tenant)/bookings/new/page'

/** Props the page passes to BookingForm. */
function formProps(tree: any): any {
  if (!tree || typeof tree !== 'object') return null
  if (tree.type === BookingForm) return tree.props
  const kids = tree.props?.children
  for (const kid of Array.isArray(kids) ? kids : [kids]) {
    const found = formProps(kid)
    if (found) return found
  }
  return null
}

const open = async (sp: Record<string, string>) => formProps(await NewBookingPage({ searchParams: Promise.resolve(sp) }))

describe('new booking pre-fill', () => {
  it("takes the room and date from the calendar's + cell", async () => {
    const props = await open({ room_id: 'r1', check_in_date: '2026-12-20' })
    expect(props).toMatchObject({ preselectedRoomId: 'r1', preselectedCheckIn: '2026-12-20' })
  })
  it('still accepts ?room=', async () => {
    expect((await open({ room: 'r2' })).preselectedRoomId).toBe('r2')
  })
  it('ignores a malformed date', async () => {
    expect((await open({ check_in_date: 'tomorrow' })).preselectedCheckIn).toBeUndefined()
  })
})
