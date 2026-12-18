import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { BedDouble, Pencil, Plus } from 'lucide-react'

import { getRoomById } from '@/lib/data/rooms'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { formatDate, formatDateRange } from '@/lib/format'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { Avatar } from '@/components/ui/avatar'
import { DescriptionList } from '@/components/ui/description-list'
import { EmptyState } from '@/components/ui/empty-state'
import { RoomStatusActions, RoomActionsMenu } from '@/components/rooms/room-status-actions'
import { InspectionCard } from '@/components/rooms/inspection-card'
import { amenityLabel } from '@/components/rooms/amenity-label'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const room = await getRoomById(id)
  return { title: room ? `Room ${room.room_number}` : 'Room not found' }
}

async function getRoomBookings(roomId: string) {
  const supabase = await createTenantAdminClientFromHeaders()
  const today = new Date().toISOString().slice(0, 10)
  const { data } = await supabase
    .from('bookings')
    .select(`
      id, booking_ref, status, payment_status, check_in_date, check_out_date,
      final_amount, paid_amount, source,
      occupant:occupants(first_name, last_name, phone, institution)
    `)
    .eq('room_id', roomId)
    .in('status', ['pending_confirmation', 'pending_payment', 'confirmed', 'checked_in'])
    .gt('check_out_date', today)
    .order('check_in_date', { ascending: true })

  return data ?? []
}

async function getRoomInspections(roomId: string) {
  const supabase = await createTenantAdminClientFromHeaders()
  const { data } = await supabase
    .from('room_inspections')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at', { ascending: false })
    .limit(20)
  return data ?? []
}

function RoomState({ status, taken, capacity }: { status: string; taken: number; capacity: number }) {
  if (status === 'partial') return <Badge tone="info" dot size="md">Part filled · {taken} of {capacity}</Badge>
  if (status === 'occupied') return <StatusBadge status="occupied" label="Full" size="md" />
  if (status === 'available') return <StatusBadge status="available" size="md" />
  return <StatusBadge status={status} size="md" />
}

export default async function RoomDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [room, bookings, inspections] = await Promise.all([getRoomById(id), getRoomBookings(id), getRoomInspections(id)])

  if (!room) notFound()

  const category = Array.isArray(room.category) ? room.category[0] : room.category
  const capacity = category?.capacity ?? 0
  const label = `Room ${room.room_number}`
  const outOfService = room.effectiveStatus === 'maintenance' || room.effectiveStatus === 'blocked'
  const where = [category?.name, room.block && `Block ${room.block}`, room.floor != null && `Floor ${room.floor}`].filter(Boolean).join(' · ')
  const amenities: string[] = category?.amenities ?? []

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Rooms', href: '/rooms' }, { label }]}
        title={label}
        meta={<RoomState status={room.effectiveStatus} taken={room.bedsTaken} capacity={capacity} />}
        description={where || undefined}
        actions={
          <>
            {outOfService && <RoomStatusActions roomId={id} currentStatus={room.effectiveStatus} />}
            <Button variant="secondary" asChild leadingIcon={<Pencil />}>
              <Link href={`/rooms/${id}/edit`}>Edit</Link>
            </Button>
            {!outOfService && (
              <Button asChild leadingIcon={<Plus />}>
                <Link href={`/bookings/new?room=${id}`}>New booking</Link>
              </Button>
            )}
            <RoomActionsMenu roomId={id} roomLabel={label} currentStatus={room.effectiveStatus} includeStatus={!outOfService} />
          </>
        }
        mobileActions={
          <>
            {outOfService ? (
              <div className="flex flex-1 [&>button]:w-full"><RoomStatusActions roomId={id} currentStatus={room.effectiveStatus} /></div>
            ) : (
              <Button asChild leadingIcon={<Plus />} className="flex-1">
                <Link href={`/bookings/new?room=${id}`}>New booking</Link>
              </Button>
            )}
            <RoomActionsMenu roomId={id} roomLabel={label} currentStatus={room.effectiveStatus} includeEdit includeStatus={!outOfService} />
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Guests in this room</CardTitle>
              <CardDescription>
                {capacity
                  ? `${Math.min(room.bedsTaken, capacity)} of ${capacity} ${capacity === 1 ? 'bed' : 'beds'} taken`
                  : 'Current and upcoming stays'}
              </CardDescription>
            </CardHeader>
            <CardContent flush={bookings.length > 0} className={bookings.length ? 'pb-1' : undefined}>
              {bookings.length === 0 ? (
                <EmptyState
                  size="sm"
                  icon={<BedDouble />}
                  title={outOfService ? 'No one is staying here' : 'This room is empty'}
                  description={outOfService ? 'Bookings resume once the room is back in service.' : 'Book a guest into this room and they’ll show here.'}
                  action={outOfService ? undefined : (
                    <Button asChild variant="secondary" leadingIcon={<Plus />}>
                      <Link href={`/bookings/new?room=${id}`}>New booking</Link>
                    </Button>
                  )}
                />
              ) : (
                <ul role="list" className="divide-y divide-border-muted border-t border-border-muted">
                  {bookings.map((b) => {
                    const occupant = Array.isArray(b.occupant) ? b.occupant[0] : b.occupant
                    const name = `${occupant?.first_name ?? ''} ${occupant?.last_name ?? ''}`.trim() || 'Unnamed guest'
                    return (
                      <li key={b.id}>
                        <Link
                          href={`/bookings/${b.id}`}
                          className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors duration-fast hover:bg-surface-raised sm:px-5"
                        >
                          <Avatar name={name} size="lg" />
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="truncate text-sm font-medium text-text-primary">{name}</span>
                              <StatusBadge status={b.status} />
                            </span>
                            <span className="mt-0.5 block text-[13px] text-text-tertiary">
                              <span className="ref-number">{b.booking_ref}</span> · {formatDateRange(b.check_in_date, b.check_out_date)}
                            </span>
                          </span>
                          <span className="flex shrink-0 flex-col items-end gap-1">
                            <Money value={b.final_amount} className="text-sm font-medium text-text-primary" />
                            <StatusBadge status={b.payment_status} noDot />
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          <InspectionCard roomId={id} initialInspections={inspections as any[]} />
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent>
              <DescriptionList
                items={[
                  { label: 'Room type', value: category ? <Link href={`/rooms/categories/${category.id}/edit`} className="text-brand-text hover:underline underline-offset-4">{category.name}</Link> : '—' },
                  { label: 'Beds', value: capacity ? <span className="num">{Math.min(room.bedsTaken, capacity)} of {capacity} taken</span> : '—' },
                  { label: 'Rate', value: category ? <><Money value={category.base_rate} /> <span className="text-text-tertiary">/ {category.rate_unit}</span></> : '—' },
                  { label: 'Block', value: room.block || '—' },
                  { label: 'Floor', value: room.floor != null ? String(room.floor) : '—' },
                  { label: 'Housekeeping', value: <StatusBadge status={room.housekeeping_status} /> },
                  { label: 'Last cleaned', value: room.last_cleaned_at ? formatDate(room.last_cleaned_at) : 'Not recorded' },
                ]}
              />
            </CardContent>
          </Card>

          {room.notes && (
            <Card>
              <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm text-text-secondary">{room.notes}</p>
              </CardContent>
            </Card>
          )}

          {amenities.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Amenities</CardTitle></CardHeader>
              <CardContent>
                <ul role="list" className="flex flex-wrap gap-1.5">
                  {amenities.map((a) => (
                    <li key={a}><Badge>{amenityLabel(a)}</Badge></li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  )
}
