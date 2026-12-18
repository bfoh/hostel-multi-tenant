import type { Metadata } from 'next'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { MeterReadingsClient } from '@/components/maintenance/meter-readings-client'
import { PageHeader } from '@/components/ui/page-header'

export const metadata: Metadata = { title: 'Meter readings' }

export default async function MeterReadingsPage() {
  const supabase = await createTenantAdminClientFromHeaders()

  const { data: rooms } = await supabase
    .from('rooms')
    .select('id, room_number, block, room_categories(name)')
    .eq('is_active' as any, true)
    .order('room_number')

  const { data: readings } = await supabase
    .from('meter_readings')
    .select('*, rooms(room_number, block)')
    .order('reading_date', { ascending: false })
    .limit(100)

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Maintenance', href: '/maintenance' }, { label: 'Meter readings' }]}
        title="Meter readings"
        description="Electricity, water and gas per room: what was used, and what to charge."
      />
      <MeterReadingsClient rooms={(rooms ?? []) as any} initialReadings={(readings ?? []) as any} />
    </div>
  )
}
