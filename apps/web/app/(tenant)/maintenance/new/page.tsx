import type { Metadata } from 'next'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { NewMaintenanceForm } from '@/components/maintenance/new-maintenance-form'
import { PageHeader } from '@/components/ui/page-header'
import { FormPage } from '@/components/ui/form-layout'

export const metadata: Metadata = { title: 'New work order' }

export default async function NewMaintenancePage() {
  const supabase = await createTenantAdminClientFromHeaders()

  const [{ data: rooms }, { data: contractors }] = await Promise.all([
    supabase.from('rooms').select('id, room_number, block').order('room_number'),
    supabase.from('contractors').select('id, name, phone').eq('is_active', true).order('name'),
  ])

  return (
    <FormPage>
      <PageHeader
        breadcrumbs={[{ label: 'Maintenance', href: '/maintenance' }, { label: 'New work order' }]}
        title="New work order"
        description="Log a repair so it gets fixed, and so you can see what it cost."
      />
      <NewMaintenanceForm
        rooms={rooms ?? []}
        contractors={contractors ?? []}
      />
    </FormPage>
  )
}
