import type { Metadata } from 'next'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { RoomImportClient } from '@/components/rooms/room-import-client'
import { PageHeader } from '@/components/ui/page-header'

export const metadata: Metadata = { title: 'Import rooms' }

export default async function RoomImportPage() {
  const supabase = await createTenantAdminClientFromHeaders()
  const { data: categories } = await supabase
    .from('room_categories')
    .select('id, name')
    .eq('is_active', true)
    .order('name')

  return (
    <div className="mx-auto w-full max-w-reading">
      <PageHeader
        breadcrumbs={[{ label: 'Rooms', href: '/rooms' }, { label: 'Import' }]}
        title="Import rooms"
        description="Add or update many rooms at once from a spreadsheet."
      />
      <RoomImportClient categories={categories ?? []} />
    </div>
  )
}
