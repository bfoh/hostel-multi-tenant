import type { Metadata } from 'next'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { AssetForm } from '@/components/assets/asset-form'
import { PageHeader } from '@/components/ui/page-header'
import { FormPage } from '@/components/ui/form-layout'

export const metadata: Metadata = { title: 'Add asset' }

export default async function NewAssetPage() {
  const supabase = await createTenantAdminClientFromHeaders()
  const { data: rooms } = await supabase
    .from('rooms')
    .select('id, room_number, block')
    .order('room_number')

  return (
    <FormPage>
      <PageHeader
        title="Add asset"
        description="A QR label is made for it automatically, ready to print."
        breadcrumbs={[{ label: 'Assets', href: '/assets' }, { label: 'Add asset' }]}
      />
      <AssetForm rooms={rooms ?? []} />
    </FormPage>
  )
}
