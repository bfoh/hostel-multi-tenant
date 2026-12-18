import type { Metadata } from 'next'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { PmScheduleForm } from '@/components/maintenance/pm-schedule-form'
import { PageHeader } from '@/components/ui/page-header'
import { FormPage } from '@/components/ui/form-layout'

export const metadata: Metadata = { title: 'New preventive schedule' }

export default async function NewPmSchedulePage() {
  const supabase = await createTenantAdminClientFromHeaders()
  const [{ data: rooms }, { data: contractors }] = await Promise.all([
    supabase.from('rooms').select('id, room_number, block').order('room_number'),
    supabase.from('contractors').select('id, name').eq('is_active', true).order('name'),
  ])

  return (
    <FormPage>
      <PageHeader
        breadcrumbs={[
          { label: 'Maintenance', href: '/maintenance' },
          { label: 'Preventive schedules', href: '/maintenance/schedules' },
          { label: 'New schedule' },
        ]}
        title="New preventive schedule"
        description="Set up a job that repeats. A work order is created on each due date."
      />
      <PmScheduleForm rooms={rooms ?? []} contractors={contractors ?? []} />
    </FormPage>
  )
}
