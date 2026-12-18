import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import {
  LogIn, LogOut, SprayCan, Wrench, UserCheck, Building2,
} from 'lucide-react'

import { getOpsOverview } from '@/lib/data/ops'
import { canSeeRevenue } from '@/lib/auth/revenue-access'
import { formatDate, formatTime, formatNumber } from '@/lib/format'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Stat, StatStrip } from '@/components/ui/stat'
import { ListRow } from '@/components/ui/list-row'
import { Badge, StatusBadge, PriorityIndicator, CountBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Alert, EmptyState } from '@/components/ui/feedback'

export const metadata: Metadata = { title: 'Today' }

/** Rows shown per queue before "View all". */
const CAP = 5

export default async function OpsDashboardPage() {
  const o = await getOpsOverview()
  const showRevenue = canSeeRevenue((await headers()).get('x-tenant-role'))

  if (!o) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Today" />
        <Card>
          <EmptyState
            icon={<Building2 />}
            title="No property selected"
            description="Open this page from your property's dashboard to see today's arrivals, departures and queues."
          />
        </Card>
      </div>
    )
  }

  const attention = [
    o.departures.overdue > 0 &&
      `${o.departures.overdue} guest${o.departures.overdue === 1 ? ' is' : 's are'} past their check-out date`,
    o.housekeeping.urgent_open > 0 &&
      `${o.housekeeping.urgent_open} urgent housekeeping task${o.housekeeping.urgent_open === 1 ? '' : 's'} open`,
    o.maintenance.overdue7d > 0 &&
      `${o.maintenance.overdue7d} maintenance ticket${o.maintenance.overdue7d === 1 ? ' has' : 's have'} been open more than 7 days`,
  ].filter(Boolean) as string[]

  // "Maintenance open" uses the Maintenance page's Open-tab rule (status open),
  // so both pages show the same number.
  const maintOpen = o.maintenance.open
  const foodActive = o.food.preparing + o.food.ready

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Today" description={`Front desk · ${formatDate(o.asOf, 'long')}`} />

      <StatStrip columns={6}>
        <Stat
          label="Arrivals due"
          value={formatNumber(o.arrivals.yetToCheckIn)}
          hint={`${formatNumber(o.arrivals.checkedInToday)} already in`}
          href="#arrivals"
        />
        <Stat
          label="Departures due"
          value={formatNumber(o.departures.yetToCheckOut)}
          hint={o.departures.overdue > 0 ? <span className="text-danger">{formatNumber(o.departures.overdue)} overdue</span> : 'None overdue'}
          href="#departures"
        />
        <Stat
          label="Cleaning in progress"
          value={formatNumber(o.housekeeping.in_progress)}
          hint={<>{formatNumber(o.housekeeping.pending)} {o.housekeeping.pending === 1 ? 'needs' : 'need'} cleaning{o.housekeeping.urgent_open > 0 && <span className="text-warning"> · {formatNumber(o.housekeeping.urgent_open)} urgent</span>}</>}
          href="/housekeeping"
        />
        <Stat
          label="Maintenance open"
          value={formatNumber(maintOpen)}
          hint={o.maintenance.overdue7d > 0 ? <span className="text-warning">{formatNumber(o.maintenance.overdue7d)} older than 7 days</span> : `${formatNumber(o.maintenance.in_progress)} in progress`}
          href="/maintenance?status=open"
        />
        <Stat
          label="Food orders active"
          value={formatNumber(foodActive)}
          hint={`${formatNumber(o.food.placed_today)} placed today`}
          href="/food/orders"
        />
        <Stat
          label="Visitors inside"
          value={formatNumber(o.visitors.currently_inside)}
          hint={`${formatNumber(o.visitors.checked_in_today)} signed in today`}
          href="/security"
        />
      </StatStrip>

      {attention.length > 0 && (
        <Alert tone="warning" title="Needs attention">
          <ul className="mt-1 flex flex-col gap-0.5">
            {attention.map((a) => (
              <li key={a} className="flex gap-2 before:mt-2 before:size-1 before:shrink-0 before:rounded-full before:bg-current before:content-['']">
                {a}
              </li>
            ))}
          </ul>
        </Alert>
      )}

      {/* Front desk: who's coming, who's going */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <QueueCard
          id="arrivals"
          title="Arrivals"
          description="Due to check in today"
          total={o.arrivals.today.length}
          viewAll={{ href: '/bookings', label: 'All bookings' }}
          empty={{ icon: <LogIn />, title: 'No arrivals waiting', description: o.arrivals.checkedInToday > 0 ? `Everyone due today is in (${o.arrivals.checkedInToday}).` : 'Nobody is due to check in today.' }}
        >
          {o.arrivals.today.slice(0, CAP).map((a) => (
            <ListRow
              key={a.booking_id}
              href={`/bookings/${a.booking_id}`}
              leading={<Avatar name={a.occupant_name} size="md" />}
              title={a.occupant_name}
              subtitle={<>{roomText(a.room_label)} · <span className="ref-number">{a.booking_ref}</span></>}
              meta={<StatusBadge status={a.status} size="sm" />}
            />
          ))}
        </QueueCard>

        <QueueCard
          id="departures"
          title="Departures"
          description="Due to check out, oldest first"
          total={o.departures.today.length}
          tone={o.departures.overdue > 0 ? 'danger' : 'neutral'}
          viewAll={{ href: '/bookings', label: 'All bookings' }}
          empty={{ icon: <LogOut />, title: 'No departures due', description: 'Nobody is due to check out today.' }}
        >
          {o.departures.today.slice(0, CAP).map((d) => (
            <ListRow
              key={d.booking_id}
              href={`/bookings/${d.booking_id}`}
              leading={<Avatar name={d.occupant_name} size="md" />}
              title={d.occupant_name}
              subtitle={<>{roomText(d.room_label)} · <span className="ref-number">{d.booking_ref}</span></>}
              meta={
                d.daysOver > 0
                  ? <Badge tone="danger" dot size="sm">{d.daysOver} day{d.daysOver === 1 ? '' : 's'} overdue</Badge>
                  : <Badge tone="info" dot size="sm">Today</Badge>
              }
            />
          ))}
        </QueueCard>
      </div>

      {/* Back of house */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <QueueCard
          title="Housekeeping"
          description="Waiting and in progress, most urgent first"
          total={o.housekeeping.pending + o.housekeeping.in_progress}
          shown={o.housekeeping.list.length}
          viewAll={{ href: '/housekeeping', label: 'Open board' }}
          empty={{ icon: <SprayCan />, title: 'All rooms are done', description: 'No cleaning tasks are waiting.' }}
        >
          {o.housekeeping.list.slice(0, CAP).map((t) => (
            <ListRow
              key={t.id}
              href="/housekeeping"
              title={roomText(t.room_label)}
              subtitle={dueText(t.due_by, o.asOf)}
              trailing={<PriorityIndicator level={t.priority} />}
              meta={<StatusBadge status={t.status} domain="housekeeping" size="sm" />}
            />
          ))}
        </QueueCard>

        <QueueCard
          title="Maintenance"
          description="Open tickets, newest first"
          total={o.maintenance.unfinished}
          shown={o.maintenance.list.length}
          viewAll={{ href: '/maintenance', label: 'All tickets' }}
          empty={{ icon: <Wrench />, title: 'Nothing to fix', description: 'No maintenance tickets are open.' }}
        >
          {o.maintenance.list.slice(0, CAP).map((m) => (
            <ListRow
              key={m.id}
              href={`/maintenance/${m.id}`}
              title={m.title}
              subtitle={`${roomText(m.room_label)} · open ${age(m.created_at)}`}
              trailing={<PriorityIndicator level={m.priority} />}
              meta={<StatusBadge status={m.status} size="sm" />}
            />
          ))}
        </QueueCard>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader
            className="pb-3 sm:pb-3"
            actions={
              <Button asChild variant="ghost" size="sm">
                <Link href="/food/orders">All orders</Link>
              </Button>
            }
          >
            <CardTitle as="h2">Food orders</CardTitle>
            <CardDescription>Today so far</CardDescription>
          </CardHeader>
          <dl className="-mb-px -mr-px grid grid-cols-2 border-t border-border-muted sm:grid-cols-4 [&>*]:shadow-[inset_-1px_-1px_0_hsl(var(--color-border-muted))]">
            <FoodCell label="Placed" value={o.food.placed_today} />
            <FoodCell label="Preparing" value={o.food.preparing} tone={o.food.preparing > 0 ? 'warning' : undefined} />
            <FoodCell label="Ready" value={o.food.ready} tone={o.food.ready > 0 ? 'success' : undefined} />
            <FoodCell label="Picked up" value={o.food.picked_up_today} />
          </dl>
          {showRevenue && (
            <div className="flex items-center justify-between border-t border-border-muted px-4 py-3 text-sm sm:px-5">
              <span className="text-text-secondary">Food takings today</span>
              <Money value={o.food.revenue_today} className="font-semibold text-text-primary" />
            </div>
          )}
        </Card>

        <QueueCard
          title="Visitors inside"
          description="Signed in and not yet out"
          total={o.visitors.currently_inside}
          shown={o.visitors.list.length}
          viewAll={{ href: '/security', label: 'Visitor log' }}
          empty={{ icon: <UserCheck />, title: 'No visitors inside', description: 'Visitors signed in at the gate show up here.' }}
        >
          {o.visitors.list.slice(0, CAP).map((v) => (
            <ListRow
              key={v.id}
              href="/security"
              leading={<Avatar name={v.name} size="md" />}
              title={v.name}
              subtitle={v.host ? `Visiting ${v.host}` : 'No host recorded'}
              trailing={formatTime(v.checked_in_at)}
              meta={<span className="text-xs text-text-tertiary">in since</span>}
            />
          ))}
        </QueueCard>
      </div>
    </div>
  )
}

/* ── Components ─────────────────────────────────────────────────────────── */

/**
 * One queue: title with a count, up to CAP rows, and a "View all" link when
 * there are more than fit.
 */
function QueueCard({
  id, title, description, total, shown, tone = 'neutral', viewAll, empty, children,
}: {
  id?: string
  title: string
  description: string
  /** Everything in the queue */
  total: number
  /** Rows the data layer returned (when it caps the list itself) */
  shown?: number
  tone?: 'neutral' | 'danger'
  viewAll: { href: string; label: string }
  empty: { icon: React.ReactNode; title: string; description: string }
  children: React.ReactNode
}) {
  const rows = Math.min(shown ?? total, CAP)
  const more = total - rows
  return (
    <Card id={id} className="flex scroll-mt-20 flex-col overflow-hidden">
      <CardHeader
        className="pb-3 sm:pb-3"
        actions={
          <Button asChild variant="ghost" size="sm">
            <Link href={viewAll.href}>{viewAll.label}</Link>
          </Button>
        }
      >
        <CardTitle as="h2" className="flex items-center gap-2">
          {title}
          <CountBadge count={total} tone={tone === 'danger' ? 'danger' : 'neutral'} />
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      {total === 0 ? (
        <EmptyState size="sm" icon={empty.icon} title={empty.title} description={empty.description} className="border-t border-border-muted" />
      ) : (
        <>
          <ul role="list" className="divide-y divide-border-muted border-t border-border-muted">
            {children}
          </ul>
          {more > 0 && (
            <Link
              href={viewAll.href}
              className="mt-auto border-t border-border-muted px-4 py-3 text-[13px] font-medium text-brand-text transition-colors duration-fast hover:bg-surface-raised sm:px-5"
            >
              View all {formatNumber(total)}
            </Link>
          )}
        </>
      )}
    </Card>
  )
}

function FoodCell({ label, value, tone }: { label: string; value: number; tone?: 'warning' | 'success' }) {
  return (
    <div className="px-4 py-3 sm:px-5">
      <dt className="text-[13px] text-text-secondary">{label}</dt>
      <dd
        className={
          'num mt-0.5 text-xl font-semibold ' +
          (tone === 'warning' ? 'text-warning' : tone === 'success' ? 'text-success' : 'text-text-primary')
        }
      >
        {formatNumber(value)}
      </dd>
    </div>
  )
}

/** "under 1 h", "5 h" under a day, then "3 d". */
function age(createdAt: string) {
  const h = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / (60 * 60 * 1000)))
  if (h < 1) return 'under 1 h'
  return h < 24 ? `${h} h` : `${Math.floor(h / 24)} d`
}

/** Room labels come as "B · B-110"; the number already carries the block. */
function roomText(label: string) {
  if (!label || label === '—') return 'No room'
  const parts = label.split(' · ')
  const num = parts[parts.length - 1]
  return parts.length > 1 && !num.startsWith(parts[0]) ? `Room ${parts[0]} ${num}` : `Room ${num}`
}

/** Housekeeping due date, flagged when it has passed. */
function dueText(dueBy: string | null, today: string) {
  if (!dueBy) return 'No due date'
  const day = String(dueBy).slice(0, 10)
  return day < today ? `Overdue since ${formatDate(day, 'dayMonth')}` : day === today ? 'Due today' : `Due ${formatDate(day, 'dayMonth')}`
}
