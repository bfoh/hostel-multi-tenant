import Link from 'next/link'
import { LogIn, LogOut } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { ListRow } from '@/components/ui/list-row'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/feedback'
import { getOpsOverview } from '@/lib/data/ops'
import { formatNumber } from '@/lib/format'

const CAP = 3

/**
 * Today's arrivals and departures, a few of each, with a way into the full
 * Today board (/ops). Same data the board uses.
 */
export async function TodayDesk() {
  const o = await getOpsOverview()
  if (!o) return null
  const arrivals = o.arrivals.today
  const departures = o.departures.today

  return (
    <Card className="overflow-hidden">
      <CardHeader
        className="pb-3 sm:pb-3"
        actions={
          <Button asChild variant="ghost" size="sm" className="max-md:h-11">
            <Link href="/ops">Open Today</Link>
          </Button>
        }
      >
        <CardTitle as="h2">At the front desk today</CardTitle>
        <CardDescription>
          {formatNumber(arrivals.length)} to check in · {formatNumber(departures.length)} to check out
        </CardDescription>
      </CardHeader>
      <div className="grid grid-cols-1 border-t border-border-muted sm:grid-cols-2 sm:divide-x sm:divide-border-muted">
        <Column
          icon={<LogIn />}
          label="Arriving"
          more={arrivals.length - CAP}
          empty={o.arrivals.checkedInToday > 0 ? 'Everyone due today is in' : 'No arrivals today'}
        >
          {arrivals.slice(0, CAP).map((a) => (
            <ListRow
              key={a.booking_id}
              href={`/bookings/${a.booking_id}`}
              title={a.occupant_name}
              subtitle={roomText(a.room_label)}
              meta={<StatusBadge status={a.status} size="sm" />}
              className="min-h-14 py-2"
            />
          ))}
        </Column>
        <Column icon={<LogOut />} label="Leaving" more={departures.length - CAP} empty="No departures today" className="border-t border-border-muted sm:border-t-0">
          {departures.slice(0, CAP).map((d) => (
            <ListRow
              key={d.booking_id}
              href={`/bookings/${d.booking_id}`}
              title={d.occupant_name}
              subtitle={roomText(d.room_label)}
              meta={
                d.daysOver > 0
                  ? <Badge tone="danger" dot size="sm">{d.daysOver} day{d.daysOver === 1 ? '' : 's'} late</Badge>
                  : <Badge tone="info" dot size="sm">Today</Badge>
              }
              className="min-h-14 py-2"
            />
          ))}
        </Column>
      </div>
    </Card>
  )
}

function Column({
  icon, label, more, empty, className, children,
}: {
  icon: React.ReactNode
  label: string
  more: number
  empty: string
  className?: string
  children: React.ReactNode[]
}) {
  return (
    <section aria-label={label} className={className}>
      <h3 className="flex items-center gap-1.5 px-4 pb-1 pt-3 text-[13px] font-medium text-text-secondary [&_svg]:size-3.5">
        <span aria-hidden="true" className="text-text-tertiary">{icon}</span>
        {label}
      </h3>
      {children.length === 0 ? (
        <p className="px-4 pb-4 pt-1 text-sm text-text-tertiary">{empty}</p>
      ) : (
        <ul role="list" className="divide-y divide-border-muted">
          {children}
          {more > 0 && (
            <li>
              <Link href="/ops" className="flex min-h-11 items-center px-4 py-2.5 text-[13px] font-medium text-brand-text hover:bg-surface-raised">
                {formatNumber(more)} more
              </Link>
            </li>
          )}
        </ul>
      )}
    </section>
  )
}

function roomText(label: string) {
  if (!label || label === '—') return 'No room yet'
  const parts = label.split(' · ')
  return `Room ${parts[parts.length - 1]}`
}

export function TodayDeskSkeleton() {
  return (
    <Card aria-hidden="true" className="overflow-hidden">
      <CardHeader className="pb-3 sm:pb-3">
        <Skeleton className="h-4 w-44" />
        <Skeleton className="mt-1 h-3 w-36" />
      </CardHeader>
      <div className="grid grid-cols-1 gap-3 border-t border-border-muted p-4 sm:grid-cols-2">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    </Card>
  )
}
