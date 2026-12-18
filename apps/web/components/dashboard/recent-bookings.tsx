import Link from 'next/link'
import { CalendarPlus, CalendarDays } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { ListRow } from '@/components/ui/list-row'
import { StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { EmptyState, Skeleton } from '@/components/ui/feedback'
import { getRecentBookings } from '@/lib/data/dashboard'

export async function RecentBookings() {
  const bookings = await getRecentBookings(8)

  return (
    <Card className="overflow-hidden">
      <CardHeader
        className="pb-3 sm:pb-3"
        actions={
          bookings.length > 0 ? (
            <Button asChild variant="ghost" size="sm" className="max-md:h-11">
              <Link href="/bookings">View all</Link>
            </Button>
          ) : undefined
        }
      >
        <CardTitle as="h2">Recent bookings</CardTitle>
        {bookings.length > 0 && <CardDescription>Latest {bookings.length}</CardDescription>}
      </CardHeader>
      {bookings.length === 0 ? (
        <EmptyState
          size="sm"
          icon={<CalendarDays />}
          title="No bookings yet"
          description="Bookings from your page, walk-ins and the front desk show up here."
          action={
            <Button asChild size="sm" className="max-md:h-11" leadingIcon={<CalendarPlus />}>
              <Link href="/bookings/new">New booking</Link>
            </Button>
          }
        />
      ) : (
        <ul role="list" className="divide-y divide-border-muted border-t border-border-muted">
          {bookings.map((b) => {
            const occupant = Array.isArray(b.occupant) ? b.occupant[0] : b.occupant
            const room = Array.isArray(b.room) ? b.room[0] : b.room
                        const name = [occupant?.first_name, occupant?.last_name].filter(Boolean).join(' ') || 'Unnamed guest'
            // Room number only: the room type made the line clip in the narrow column.
            const where = room?.room_number ? `Room ${room.room_number}` : 'No room yet'
            return (
              <ListRow
                key={b.id}
                href={`/bookings/${b.id}`}
                leading={<Avatar name={name} size="md" />}
                title={name}
                subtitle={where}
                trailing={<Money value={b.final_amount} />}
                meta={<StatusBadge status={b.status} size="sm" />}
              />
            )
          })}
        </ul>
      )}
    </Card>
  )
}

export function RecentBookingsSkeleton() {
  return (
    <Card aria-hidden="true" className="overflow-hidden">
      <CardHeader className="pb-3 sm:pb-3">
        <Skeleton className="h-4 w-32" />
      </CardHeader>
      <div className="divide-y divide-border-muted border-t border-border-muted">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex min-h-16 items-center gap-3 px-4">
            <Skeleton className="size-8 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3 w-20" />
            </div>
            <Skeleton className="h-3.5 w-16" />
          </div>
        ))}
      </div>
    </Card>
  )
}
