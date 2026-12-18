import type { Metadata } from 'next'
import { RoomCategoryForm } from '@/components/rooms/room-category-form'
import { PageHeader } from '@/components/ui/page-header'
import { FormPage } from '@/components/ui/form-layout'

export const metadata: Metadata = { title: 'New room type' }

export default function NewRoomCategoryPage() {
  return (
    <FormPage>
      <PageHeader
        breadcrumbs={[{ label: 'Rooms', href: '/rooms' }, { label: 'Room types', href: '/rooms/categories' }, { label: 'New' }]}
        title="New room type"
        description="Set the price and beds once; every room of this type uses them."
      />
      <RoomCategoryForm />
    </FormPage>
  )
}
