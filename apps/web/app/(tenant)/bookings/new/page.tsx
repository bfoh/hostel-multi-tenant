import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { BookingForm } from '@/components/bookings/booking-form'
import { createAdminClient } from '@/lib/supabase/admin'
import { getServerTenantId, getServerBusinessType } from '@/lib/auth/tenant'

export const metadata: Metadata = { title: 'New Booking' }
export const dynamic = 'force-dynamic'

async function getFormData() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return { rooms: [], occupants: [] }

  const supabase = createAdminClient()

  const [roomsRes, occupantsRes, activeBookingsRes] = await Promise.all([
    supabase
      .from('rooms')
      .select('id, room_number, block, floor, status, category:room_categories(id, name, type, base_rate, rate_unit, capacity)')
      .eq('tenant_id', tenantId)
      .not('status', 'in', '(maintenance,blocked)')
      .order('room_number'),
    supabase
      .from('occupants')
      .select('id, first_name, last_name, phone, student_id, institution, status')
      .eq('tenant_id', tenantId)
      .neq('status', 'blacklisted')
      .order('first_name')
      .limit(500),
    // Count all active (non-terminal) bookings per room
    supabase
      .from('bookings')
      .select('room_id')
      .eq('tenant_id', tenantId)
      .in('status', ['pending_payment', 'confirmed', 'checked_in']),
  ])

  // Build room_id → active booking count map
  const bookingCount: Record<string, number> = {}
  for (const b of activeBookingsRes.data ?? []) {
    bookingCount[b.room_id] = (bookingCount[b.room_id] ?? 0) + 1
  }

  const rooms = (roomsRes.data ?? []).map((room) => {
    const cat = Array.isArray(room.category) ? room.category[0] : room.category
    const capacity = cat?.capacity ?? 1
    const booked = bookingCount[room.id] ?? 0
    return { ...room, spotsRemaining: Math.max(0, capacity - booked) }
  }).filter((room) => room.spotsRemaining > 0)

  return {
    rooms,
    occupants: occupantsRes.data ?? [],
  }
}

export default async function NewBookingPage({
  searchParams,
}: {
  searchParams: Promise<{ room?: string; room_id?: string; check_in_date?: string; occupant?: string; occupant_id?: string }>
}) {
  const { room, room_id, check_in_date, occupant, occupant_id } = await searchParams
  // The calendar's "+" cells link with room_id and check_in_date.
  const preselectedRoom = room ?? room_id
  const preselectedCheckIn = check_in_date && /^\d{4}-\d{2}-\d{2}$/.test(check_in_date) ? check_in_date : undefined
  const preselectedOccupant = occupant_id ?? occupant
  const [{ rooms, occupants }, isHotel] = await Promise.all([
    getFormData(),
    getServerBusinessType().then((t) => t === 'hotel'),
  ])

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <Link href="/bookings" className="flex items-center gap-1 text-sm text-text-secondary hover:text-text-primary transition-colors">
          <ChevronLeft className="h-4 w-4" />
          Bookings
        </Link>
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-text-primary">New Booking</h1>
          {isHotel && (
            <Link href="/bookings/new/group" className="text-sm text-brand hover:underline">
              Booking multiple rooms? Create a group booking →
            </Link>
          )}
        </div>
      </div>

      <BookingForm
        rooms={rooms}
        occupants={occupants}
        preselectedRoomId={preselectedRoom}
        preselectedCheckIn={preselectedCheckIn}
        preselectedOccupantId={preselectedOccupant}
        isHotel={isHotel}
      />
    </div>
  )
}
