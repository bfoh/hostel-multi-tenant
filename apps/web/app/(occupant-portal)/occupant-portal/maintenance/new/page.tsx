import type { Metadata } from 'next'
import { createAdminClient } from '@/lib/supabase/admin'
import { getOccupantSession } from '@/lib/auth/occupant-session'
import { redirect } from 'next/navigation'
import { NewMaintenanceForm } from '@/components/occupant-portal/new-maintenance-form'
import { PortalPageHeader } from '@/components/occupant-portal/page-header'
import { roomLabel } from '../_lib/categories'
import { pickCurrentStay, todayUtc } from '@/lib/occupant/current-stay'

export const metadata: Metadata = { title: 'Report a problem · My Portal' }

export default async function NewMaintenancePage() {
  const session = await getOccupantSession()
  if (!session) redirect('/occupant-portal')

  const { occupantId, tenantId, tenantColor: color } = session
  const admin = createAdminClient()

  const { data: stays } = await admin
    .from('bookings')
    .select('id, booking_ref, rooms(room_number, block), status, check_in_date')
    .eq('occupant_id', occupantId)
    .eq('tenant_id', tenantId)
    .in('status', ['checked_in', 'confirmed'])
  // The stay they are in now, not simply the newest booking.
  const booking = pickCurrentStay(stays, todayUtc())

  if (!booking) redirect('/occupant-portal/maintenance')

  const room = (Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms) as any

  return (
    <div>
      <PortalPageHeader
        back={{ href: '/occupant-portal/maintenance', label: 'Requests' }}
        title="Report a problem"
        description={roomLabel(room) ? `For ${roomLabel(room)}` : undefined}
      />
      <NewMaintenanceForm color={color} />
    </div>
  )
}
