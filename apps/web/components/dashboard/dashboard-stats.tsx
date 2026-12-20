import { BedDouble, CircleAlert, Clock, LogIn, Wallet } from 'lucide-react'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Money, PercentDelta } from '@/components/ui/money'
import { Skeleton } from '@/components/ui/skeleton'
import {
  getOccupancySummary,
  getBookingStats,
  getAlertCount,
  getRevenueStats,
  getRevenueBreakdown,
} from '@/lib/data/dashboard'
import { getAuxiliaryRevenueSummary } from '@/lib/data/revenue-points'
import { getServerTenantId } from '@/lib/auth/tenant'
import { formatMoney, formatNumber } from '@/lib/format'

/**
 * The dashboard's key numbers in one strip. Takings (revenue and other
 * income) only render when `showRevenue` is true: the page decides that
 * with canSeeRevenue(role), and staff never fetch the figures at all.
 */
export async function DashboardStats({ showRevenue }: { showRevenue: boolean }) {
  const [occupancy, bookings, alerts, takings] = await Promise.all([
    getOccupancySummary(),
    getBookingStats(),
    getAlertCount(),
    showRevenue ? getTakings() : Promise.resolve(null),
  ])

  const overdueHint = alerts === 0 ? 'None overdue' : `${formatNumber(alerts)} overdue after check-in`

  // Always one row of 4. Owners and managers trade the Overdue cell for
  // revenue; the overdue count moves into the Not paid hint, and
  // other income folds into the revenue hint, so no cell is ever empty.
  return (
    <StatStrip columns={4}>
      <Stat
        icon={<BedDouble />} label="Occupancy"
        value={`${occupancy.pct}%`}
        hint={`${formatNumber(occupancy.occupied)} of ${formatNumber(occupancy.total)} rooms`}
        href="/rooms"
      />
      <Stat
        icon={<LogIn />} label="Check-ins today"
        value={formatNumber(bookings.todayCheckIns)}
        hint={`${formatNumber(bookings.todayCheckOuts)} check-out${bookings.todayCheckOuts === 1 ? '' : 's'}`}
        href="/ops"
      />
      {takings ? (
        <>
          <Stat
            icon={<Clock />} label="Not paid"
            value={formatNumber(bookings.pending)}
            tone={alerts > 0 ? 'warning' : 'default'}
            hint={overdueHint}
            href="/bookings?status=pending_payment"
          />
          <TakingsStat takings={takings} />
        </>
      ) : (
        <>
          <Stat
            icon={<Clock />} label="Not paid"
            value={formatNumber(bookings.pending)}
            hint={bookings.pending === 1 ? 'booking' : 'bookings'}
            href="/bookings?status=pending_payment"
          />
          <Stat
            icon={<CircleAlert />} label="Overdue"
            value={formatNumber(alerts)}
            tone={alerts > 0 ? 'danger' : 'default'}
            hint={alerts === 0 ? 'All clear' : 'Unpaid after check-in'}
            href="/bookings"
          />
        </>
      )}
    </StatStrip>
  )
}

async function getTakings() {
  const tenantId = await getServerTenantId()
  const [rooms, aux] = await Promise.all([
    Promise.all([getRevenueStats(), getRevenueBreakdown()])
      .then(([stats, breakdown]) => ({ stats, breakdown }))
      .catch((error) => {
        console.error('[dashboard] revenue unavailable', error)
        return null
      }),
    tenantId
      ? getAuxiliaryRevenueSummary(tenantId).catch(() => ({ thisMonth: 0, change: 0 }))
      : Promise.resolve({ thisMonth: 0, change: 0 }),
  ])
  return { rooms, aux }
}

function TakingsStat({ takings }: { takings: NonNullable<Awaited<ReturnType<typeof getTakings>>> }) {
  const { rooms, aux } = takings
  const other = aux.thisMonth > 0 ? `+${formatMoney(aux.thisMonth, { trimZeros: true })} other income` : null
  if (!rooms) {
    return <Stat icon={<Wallet />} label="Earned this month" value="—" hint={other ?? 'Temporarily unavailable'} href="/revenue-points" />
  }
  const parts = [
    rooms.stats.change !== 0 ? 'vs same days last month' : rooms.stats.thisMonth === 0 ? 'No takings yet' : null,
    other,
    !other && rooms.breakdown.total > 0 ? `${rooms.breakdown.digitalPct}% digital` : null,
  ].filter(Boolean)
  return (
    <Stat
      icon={<Wallet />} label="Earned this month"
      value={<Money value={rooms.stats.thisMonth} />}
      delta={rooms.stats.change !== 0 ? <PercentDelta value={rooms.stats.change} /> : undefined}
      hint={parts.join(' · ') || undefined}
      href="/reports/revenue"
    />
  )
}

export function DashboardStatsSkeleton() {
  return (
    <StatStrip columns={4}>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex flex-col gap-2 bg-surface px-4 py-3.5 sm:px-5 sm:py-4" aria-hidden="true">
          <Skeleton className="h-3.5 w-20" />
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-3 w-28" />
        </div>
      ))}
    </StatStrip>
  )
}
