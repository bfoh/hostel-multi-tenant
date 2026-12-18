import type { Metadata } from 'next'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { LfItemForm } from '@/components/lost-found/lf-item-form'
import { PageHeader } from '@/components/ui/page-header'
import { FormPage } from '@/components/ui/form-layout'

export const metadata: Metadata = { title: 'Log an item' }

export default async function NewLfItemPage() {
  const supabase = await createTenantAdminClientFromHeaders()
  const [{ data: occupants }, { data: rooms }] = await Promise.all([
    supabase.from('occupants').select('id, first_name, last_name').eq('status', 'active').order('first_name'),
    supabase.from('rooms').select('id, room_number, block').order('room_number'),
  ])

  return (
    <FormPage>
      <PageHeader
        title="Log an item"
        description="Record something that was handed in so its owner can claim it."
        breadcrumbs={[{ label: 'Lost and found', href: '/lost-found' }, { label: 'Log an item' }]}
      />
      <LfItemForm occupants={occupants ?? []} rooms={rooms ?? []} />
    </FormPage>
  )
}
