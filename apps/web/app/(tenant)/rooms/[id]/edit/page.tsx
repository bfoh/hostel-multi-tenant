import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { getRoomById, getRoomCategories } from '@/lib/data/rooms'
import { RoomForm } from '@/components/rooms/room-form'
import { PageHeader } from '@/components/ui/page-header'
import { FormPage } from '@/components/ui/form-layout'

export const metadata: Metadata = { title: 'Edit room' }

export default async function EditRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [room, categories] = await Promise.all([getRoomById(id), getRoomCategories()])

  if (!room) notFound()

  const category = Array.isArray(room.category) ? room.category[0] : room.category

  return (
    <FormPage>
      <PageHeader
        breadcrumbs={[
          { label: 'Rooms', href: '/rooms' },
          { label: `Room ${room.room_number}`, href: `/rooms/${id}` },
          { label: 'Edit' },
        ]}
        title={`Edit room ${room.room_number}`}
      />
      <RoomForm
        categories={categories}
        roomId={id}
        defaultValues={{
          room_number: room.room_number,
          category_id: category?.id ?? '',
          floor: room.floor ?? undefined,
          block: room.block ?? undefined,
          notes: room.notes ?? undefined,
        }}
      />
    </FormPage>
  )
}
