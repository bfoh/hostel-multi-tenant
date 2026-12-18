import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'

import { getOccupantSession } from '@/lib/auth/occupant-session'
import { createAdminClient } from '@/lib/supabase/admin'
import { getThread } from '@/lib/maintenance/messages'
import { MaintenanceThread } from '@/components/occupant-portal/maintenance-thread'
import { PortalPageHeader } from '@/components/occupant-portal/page-header'
import { roomLabel } from '../_lib/categories'

export const metadata: Metadata = { title: 'Request · My Portal' }

export default async function OccupantMaintenanceDetail({
  params,
}: { params: Promise<{ id: string }> }) {
  const session = await getOccupantSession()
  if (!session) redirect('/login')

  const { id } = await params
  const admin = createAdminClient() as any

  const { data: req } = await admin
    .from('maintenance_requests')
    .select('id, status, priority, title, description, created_at, room:rooms(room_number, block)')
    .eq('id', id)
    .eq('tenant_id', session.tenantId)
    .eq('occupant_id', session.occupantId)
    .maybeSingle()
  if (!req) notFound()

  const thread = await getThread(id, session.tenantId)
  const room   = Array.isArray(req.room) ? req.room[0] : req.room

  return (
    <div>
      <PortalPageHeader
        back={{ href: '/occupant-portal/maintenance', label: 'Requests' }}
        title={req.title}
        description={roomLabel(room) ?? undefined}
      />

      <MaintenanceThread
        requestId={id}
        tenantId={session.tenantId}
        initialThread={thread}
        status={req.status}
        color={session.tenantColor}
        summary={{ description: req.description, createdAt: req.created_at, priority: req.priority }}
      />
    </div>
  )
}
