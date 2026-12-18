import type { Metadata } from 'next'

import { getRoomCategories } from '@/lib/data/rooms'
import { RoomForm } from '@/components/rooms/room-form'
import { PageHeader } from '@/components/ui/page-header'
import { FormPage } from '@/components/ui/form-layout'

export const metadata: Metadata = { title: 'Add room' }

export default async function NewRoomPage() {
  const categories = await getRoomCategories()

  return (
    <FormPage>
      <PageHeader
        breadcrumbs={[{ label: 'Rooms', href: '/rooms' }, { label: 'Add room' }]}
        title="Add room"
        description="Rooms take their price and number of beds from their room type."
      />
      <RoomForm categories={categories} />
    </FormPage>
  )
}
