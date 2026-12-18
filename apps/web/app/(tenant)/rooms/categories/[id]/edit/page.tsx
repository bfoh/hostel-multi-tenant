import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/admin'
import { getServerTenantId } from '@/lib/auth/tenant'
import { RoomCategoryForm } from '@/components/rooms/room-category-form'
import { DeleteCategoryButton } from '@/components/rooms/delete-category-button'
import { PageHeader } from '@/components/ui/page-header'
import { FormPage } from '@/components/ui/form-layout'
import { StatusBadge } from '@/components/ui/badge'

export const metadata: Metadata = { title: 'Edit room type' }

async function getCategory(id: string) {
  const tenantId = await getServerTenantId()
  if (!tenantId) return null

  const supabase = createAdminClient()
  const { data } = await supabase
    .from('room_categories')
    .select('id, name, type, base_rate, rate_unit, capacity, description, amenities, is_active, image_urls')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .single()
  return data
}

export default async function EditRoomCategoryPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const category = await getCategory(id)

  if (!category) notFound()

  return (
    <FormPage>
      <PageHeader
        breadcrumbs={[{ label: 'Rooms', href: '/rooms' }, { label: 'Room types', href: '/rooms/categories' }, { label: category.name }]}
        title={category.name}
        meta={!category.is_active ? <StatusBadge status="inactive" /> : undefined}
        description="Changes apply to every room of this type."
        actions={<DeleteCategoryButton id={category.id} name={category.name} redirectTo="/rooms/categories" />}
      />
      <RoomCategoryForm
        categoryId={category.id}
        imageUrls={category.image_urls ?? []}
        defaultValues={{
          name:        category.name,
          type:        category.type as any,
          base_rate:   category.base_rate,
          rate_unit:   category.rate_unit as any,
          capacity:    category.capacity,
          description: category.description ?? undefined,
          amenities:   category.amenities ?? [],
          is_active:   category.is_active,
        }}
      />
    </FormPage>
  )
}
