import Link from 'next/link'
import { AlertTriangle, ArrowUpRight, Building2 } from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { Progress } from '@/components/ui/progress'
import { StatusBadge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { formatNumber } from '@/lib/format'
import { humanizeStatus } from '@/lib/status'
import { cn } from '@/lib/utils'

export interface PropertySummary {
  id: string
  name: string
  slug: string
  address_city: string | null
  address_region: string | null
  status: string
  role: string
  totalRooms: number
  occupiedRooms: number
  occupancyRate: number
  activeBookings: number
  revenueThisMonth: number
  pendingPayments: number
  openAlerts: number
}

/** Presentation for /portfolio. Amounts are pesewas. */
export function PortfolioView({ properties }: { properties: PropertySummary[] }) {
  const totals = properties.reduce(
    (acc, p) => ({
      rooms: acc.rooms + p.totalRooms,
      occupied: acc.occupied + p.occupiedRooms,
      bookings: acc.bookings + p.activeBookings,
      revenue: acc.revenue + p.revenueThisMonth,
      alerts: acc.alerts + p.openAlerts,
    }),
    { rooms: 0, occupied: 0, bookings: 0, revenue: 0, alerts: 0 },
  )

  // All occupied rooms over all rooms, so a 4-room guesthouse doesn't weigh
  // the same as a 120-room hostel.
  const avgOccupancy = totals.rooms > 0 ? Math.round((totals.occupied / totals.rooms) * 100) : 0

  return (
    <div className="w-full">
      <PageHeader
        title="Portfolio"
        description={
          properties.length === 1
            ? 'The property you manage.'
            : `All ${properties.length} properties you manage, side by side.`
        }
      />

      {properties.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState
            icon={<Building2 />}
            title="No properties to show"
            description="Portfolio lists the properties where you’re an owner or manager."
          />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <StatStrip columns={4}>
            <Stat label="Rooms" value={formatNumber(totals.rooms)} hint={`Across ${properties.length} propert${properties.length === 1 ? 'y' : 'ies'}`} />
            <Stat
              label="Occupancy"
              value={`${avgOccupancy}%`}
              hint={properties.length === 1 ? 'Tonight, incl. reserved and repairs' : 'Tonight, average, incl. reserved and repairs'}
              info="Rooms not available tonight ÷ all rooms. Portfolio also counts reserved and under-repair rooms, so it can read higher than the dashboard."
            />
            <Stat label="Active bookings" value={formatNumber(totals.bookings)} hint="Confirmed or awaiting payment" />
            <Stat label="Earned this month" value={<Money value={totals.revenue} />} hint="From the 1st to today" />
          </StatStrip>

          <section aria-labelledby="portfolio-properties">
            <h2 id="portfolio-properties" className="mb-3 font-sans text-base font-semibold text-text-primary">
              Properties
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {properties.map((p) => (
                <li key={p.id}>
                  <PropertyCard p={p} />
                </li>
              ))}
              {/* One property: the comparison slot sits beside its card, same height. */}
              {properties.length === 1 && (
                <li className="flex rounded-lg border border-dashed border-border-strong bg-surface [&_p]:text-pretty">
                  <EmptyState
                    size="sm"
                    icon={<Building2 />}
                    title="You manage one property"
                    description="Add another property to your account to compare them here."
                    className="m-auto"
                  />
                </li>
              )}
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}

function PropertyCard({ p }: { p: PropertySummary }) {
  const occupied = p.occupiedRooms
  const location = [p.address_city, p.address_region].filter(Boolean).join(', ') || 'Location not set'
  return (
    <article className="flex h-full flex-col rounded-lg border border-border bg-surface">
      <header className="flex items-start justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
        <div className="min-w-0">
          {/* Fixed-height title row: a status badge never pushes the rows below */}
          <div className="flex h-6 min-w-0 items-center gap-2">
            <h3 className="min-w-0 truncate font-sans text-[15px] font-semibold leading-6 text-text-primary">{p.name}</h3>
            {p.status !== 'active' && <StatusBadge status={p.status} className="shrink-0" />}
          </div>
          <p className="mt-0.5 truncate text-[13px] text-text-tertiary">
            {location} · {humanizeStatus(p.role)}
          </p>
        </div>
        <Link
          href="/dashboard"
          aria-label={`Open the dashboard for ${p.name}`}
          className="-mr-2.5 -mt-2.5 flex size-11 shrink-0 items-center justify-center rounded-md text-text-tertiary transition-colors hover:bg-surface-sunken hover:text-text-primary md:-mr-1.5 md:-mt-1 md:size-8"
        >
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </Link>
      </header>

      <div className="px-4 pt-4 sm:px-5">
        <Progress value={p.occupancyRate} size="sm" label="Occupancy tonight" showValue />
        <p className="num mt-1.5 text-xs text-text-tertiary">
          {occupied} of {p.totalRooms} rooms with a guest tonight
        </p>
      </div>

      <dl className="mt-4 grid grid-cols-2 border-t border-border-muted">
        <Metric label="Active bookings" value={formatNumber(p.activeBookings)} />
        <Metric label="Earned this month" value={<Money value={p.revenueThisMonth} />} className="border-l border-border-muted" />
        <Metric
          label="Unpaid bookings"
          value={formatNumber(p.pendingPayments)}
          tone={p.pendingPayments > 0 ? 'warning' : undefined}
          className="border-t border-border-muted"
        />
        <Metric
          label="Open alerts"
          value={
            <span className="inline-flex items-center gap-1">
              {p.openAlerts > 0 && <AlertTriangle className="size-3.5" aria-hidden="true" />}
              {formatNumber(p.openAlerts)}
            </span>
          }
          tone={p.openAlerts > 0 ? 'danger' : undefined}
          className="border-l border-t border-border-muted"
        />
      </dl>
    </article>
  )
}

function Metric({
  label,
  value,
  tone,
  className,
}: {
  label: string
  value: React.ReactNode
  tone?: 'warning' | 'danger'
  className?: string
}) {
  return (
    <div className={cn('min-w-0 px-4 py-3 sm:px-5', className)}>
      <dt className="text-xs text-text-tertiary">{label}</dt>
      <dd
        className={cn(
          'num mt-0.5 text-[15px] font-semibold text-text-primary',
          tone === 'warning' && 'text-warning',
          tone === 'danger' && 'text-danger',
        )}
      >
        {value}
      </dd>
    </div>
  )
}
