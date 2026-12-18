import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { canSeeRevenue } from '@/lib/auth/revenue-access'
import { isInAppUserAgent } from '@/lib/native/in-app'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  getDailyReport,
  getTenantToday,
  listDailyReports,
  rollupReports,
  deltaVs,
  type DailyReport,
  type DailyRollup,
} from '@/lib/reports/daily'
import { formatDate, formatDateRange, formatTime, formatPercent } from '@/lib/format'
import {
  AlertTriangle, BedDouble, Coffee, Dumbbell, Shirt, Wrench, ShoppingBag, SprayCan, FileWarning, Wallet,
} from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Money, MoneyDelta, PercentDelta } from '@/components/ui/money'
import { ListRow } from '@/components/ui/list-row'
import { LinkSegmentedControl } from '@/components/ui/segmented-control'
import { Button } from '@/components/ui/button'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { RefreshButton } from '@/components/dashboard/refresh-button'
import { ExportCsvButton } from '@/components/dashboard/export-csv-button'

export const metadata: Metadata = { title: 'Owner dashboard' }
export const dynamic = 'force-dynamic'

type TabKey = 'today' | 'yesterday' | 'week' | 'month'

interface PageProps {
  searchParams: Promise<{ tab?: string }>
}

export default async function OwnerDashboardPage({ searchParams }: PageProps) {
  const sp  = await searchParams
  const tab: TabKey = (['today','yesterday','week','month'] as const).includes(sp.tab as TabKey)
    ? (sp.tab as TabKey)
    : 'today'

  const h        = await headers()
  const tenantId = h.get('x-tenant-id')
  if (!tenantId) redirect('/login')
  // Takings: owners and managers only. Staff who follow a link land on
  // their own dashboard.
  if (!canSeeRevenue(h.get('x-tenant-role'))) redirect('/dashboard')
  // In the Beddilo app, owners have their own phone home: an emailed
  // "Open dashboard" link that opens in the app lands there.
  if (h.get('x-tenant-role') === 'owner' && isInAppUserAgent(h.get('user-agent'))) redirect('/owner-mobile')

  const auth = await createClient()
  const { data: { user } } = await auth.auth.getUser()
  if (!user) redirect('/login')

  const today = await getTenantToday(tenantId)
  const yesterday = isoMinus(today, 1)

  // Fetch primary + comparison data based on selected tab
  let primary: DailyReport | null = null
  let comparison: DailyReport | null = null
  let rangeRows: DailyReport[] = []
  let prevRangeRows: DailyReport[] = []
  let rollup: DailyRollup | null = null
  let prevRollup: DailyRollup | null = null
  let primaryDate = today
  let rangeLabel = ''
  let exportFrom = today
  let exportTo   = today

  if (tab === 'today') {
    primary    = await getDailyReport(tenantId, today)
    comparison = await getDailyReport(tenantId, yesterday)
    primaryDate = today
    rangeLabel = `Today · ${formatDate(today, 'weekday')}`
    exportFrom = today; exportTo = today
  } else if (tab === 'yesterday') {
    primary    = await getDailyReport(tenantId, yesterday)
    comparison = await getDailyReport(tenantId, isoMinus(today, 2))
    primaryDate = yesterday
    rangeLabel = `Yesterday · ${formatDate(yesterday, 'weekday')}`
    exportFrom = yesterday; exportTo = yesterday
  } else if (tab === 'week') {
    const start7   = isoMinus(today, 6)
    const start14  = isoMinus(today, 13)
    const end14    = isoMinus(today, 7)
    rangeRows      = await listDailyReports(tenantId, start7, today)
    prevRangeRows  = await listDailyReports(tenantId, start14, end14)
    rollup         = rollupReports(rangeRows)
    prevRollup     = rollupReports(prevRangeRows)
    rangeLabel     = `Last 7 days · ${formatDateRange(start7, today)}`
    exportFrom = start7; exportTo = today
  } else {
    const start30  = isoMinus(today, 29)
    const start60  = isoMinus(today, 59)
    const end60    = isoMinus(today, 30)
    rangeRows      = await listDailyReports(tenantId, start30, today)
    prevRangeRows  = await listDailyReports(tenantId, start60, end60)
    rollup         = rollupReports(rangeRows)
    prevRollup     = rollupReports(prevRangeRows)
    rangeLabel     = `Last 30 days · ${formatDateRange(start30, today)}`
    exportFrom = start30; exportTo = today
  }

  const ranged = tab === 'week' || tab === 'month'

  // Tenant name for header
  const { data: tenantRow } = await createAdminClient()
    .from('tenants')
    .select('name')
    .eq('id', tenantId)
    .single()
  const tenantName = (tenantRow as any)?.name ?? 'Hostel'

  // Same-day-last-week for the secondary delta on today/yesterday tabs
  let sdlwDelta = 0
  if (!ranged && primary) {
    const sdlw = await getDailyReport(tenantId, isoMinus(primaryDate, 7))
    if (sdlw) sdlwDelta = primary.revenue_total - sdlw.revenue_total
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Owner view"
        description={`${tenantName} · ${rangeLabel}`}
        actions={
          <>
            <ExportCsvButton from={exportFrom} to={exportTo} />
            <RefreshButton date={primaryDate} />
          </>
        }
        toolbar={<PeriodSwitch current={tab} />}
      />

      {/* Both card rows sit on one 12-column grid (7 + 5), so their edges line up */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <HeroCard
            primary={primary}
            comparison={comparison}
            rollup={rollup}
            prevRollup={prevRollup}
            ranged={ranged}
            sdlwDelta={sdlwDelta}
          />
        </div>
        <div className="min-w-0 lg:col-span-5">
          <RevenueByMethod primary={primary} rollup={rollup} ranged={ranged} />
        </div>
      </div>

      <KpiStrip primary={primary} rollup={rollup} ranged={ranged} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 lg:col-span-7">
          <ActivityCard primary={primary} rollup={rollup} ranged={ranged} primaryDate={primaryDate} />
        </div>
        <div className="min-w-0 lg:col-span-5">
          <OpenIssuesCard primary={primary} ranged={ranged} />
        </div>
      </div>

      {/* Outlook (only meaningful for today/yesterday) */}
      {!ranged && primary && <OutlookCard primary={primary} />}

      <p className="text-[13px] text-text-tertiary">
        {primary
          ? `Figures as of ${formatTime(primary.computed_at)} on ${formatDate(primary.computed_at)}. Refresh to recount.`
          : 'No snapshot yet for this period.'}
      </p>
    </div>
  )
}

/* ── Period switch ───────────────────────────────────────────────────────── */

function PeriodSwitch({ current }: { current: TabKey }) {
  const tabs: { key: TabKey; label: string }[] = [
    { key: 'today',     label: 'Today' },
    { key: 'yesterday', label: 'Yesterday' },
    { key: 'week',      label: '7 days' },
    { key: 'month',     label: '30 days' },
  ]
  return (
    <LinkSegmentedControl
      aria-label="Period"
      className="w-full sm:w-auto sm:self-start"
      items={tabs.map((t) => ({ href: `/dashboard/owner?tab=${t.key}`, label: t.label, active: current === t.key }))}
    />
  )
}

/* ── Hero card ───────────────────────────────────────────────────────────── */

function HeroCard({
  primary, comparison, rollup, prevRollup, ranged, sdlwDelta,
}: {
  primary:    DailyReport | null
  comparison: DailyReport | null
  rollup:     DailyRollup | null
  prevRollup: DailyRollup | null
  ranged:     boolean
  sdlwDelta:  number
}) {
  const current = ranged
    ? (rollup?.revenue_total ?? 0)
    : (primary?.revenue_total ?? 0)
  const previous = ranged
    ? (prevRollup?.revenue_total ?? 0)
    : (comparison?.revenue_total ?? 0)

  const d = deltaVs(current, previous)

  const streams: { icon: React.ReactNode; label: string; amount: number | null; color?: string }[] = [
    { icon: <BedDouble />,   label: 'Rooms',    amount: ranged ? rollup?.revenue_rooms ?? 0  : primary?.revenue_rooms ?? 0,  color: 'bg-chart-1' },
    { icon: <Coffee />,      label: 'Food',     amount: ranged ? rollup?.revenue_food ?? 0   : primary?.revenue_food ?? 0,   color: 'bg-chart-2' },
    { icon: <Dumbbell />,    label: 'Walk-in',  amount: ranged ? rollup?.revenue_walkin ?? 0 : primary?.revenue_walkin ?? 0, color: 'bg-chart-3' },
    { icon: <ShoppingBag />, label: 'Shop',     amount: ranged ? rollup?.revenue_pos ?? 0    : primary?.revenue_pos ?? 0,    color: 'bg-chart-4' },
    { icon: <Wallet />,      label: 'Deposits', amount: ranged ? null : primary?.revenue_deposits ?? 0 },
  ]
  // Revenue mix bar: the four income streams (deposits are held, not earned)
  const mix = streams.filter((st) => st.color && (st.amount ?? 0) > 0)
  const mixTotal = mix.reduce((sum, st) => sum + (st.amount ?? 0), 0)

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <div className="px-4 pt-4 sm:px-6 sm:pt-5">
        <h2 className="text-[13px] font-medium text-text-secondary">Revenue</h2>
        <p className="num mt-1 font-display text-[32px] font-semibold leading-10 tracking-[-0.02em] text-text-primary">
          <Money value={current} />
        </p>
        <div className="mb-5 mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-text-tertiary">
          <span className="inline-flex items-center gap-1.5">
            <PercentDelta value={d.pct} />
            {/* Direction in words as well as colour and arrow */}
            {d.pct > 0 ? 'up' : d.pct < 0 ? 'down' : 'no change'} vs {ranged ? 'previous period' : 'the day before'}
          </span>
          {!ranged && (
            <span className="inline-flex items-center gap-1.5">
              <MoneyDelta value={sdlwDelta} />
              {sdlwDelta > 0 ? 'more than' : sdlwDelta < 0 ? 'less than' : 'same as'} the same day last week
            </span>
          )}
        </div>
      </div>
      {mixTotal > 0 && (
        <div className="px-4 pb-4 sm:px-6 sm:pb-5">
          <p className="mb-2 text-xs text-text-tertiary">Where it came from</p>
          <div
            className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full"
            role="img"
            aria-label={mix.map((st) => `${st.label} ${Math.round(((st.amount ?? 0) / mixTotal) * 100)}%`).join(', ')}
          >
            {mix.map((st) => (
              <div key={st.label} className={st.color} style={{ width: `${((st.amount ?? 0) / mixTotal) * 100}%` }} />
            ))}
          </div>
        </div>
      )}
      <dl className="-mb-px -mr-px mt-auto grid grid-cols-2 border-t border-border-muted pt-0 sm:grid-cols-5 [&>*]:shadow-[inset_-1px_-1px_0_hsl(var(--color-border-muted))]">
        {streams.map((st) => (
          <div key={st.label} className="min-w-0 px-4 py-3 last:col-span-2 sm:px-5 sm:last:col-span-1">
            <dt className="flex items-center gap-1.5 text-xs text-text-tertiary [&_svg]:size-3.5">
              {st.color
                ? <span className={`size-2.5 shrink-0 rounded-[3px] ${st.color}`} aria-hidden="true" />
                : <span aria-hidden="true">{st.icon}</span>}
              {st.label}
            </dt>
            <dd className="num mt-0.5 text-sm font-semibold text-text-primary">
              {st.amount === null ? <span className="font-normal text-text-tertiary" title="Deposits are counted per day">—</span> : <Money value={st.amount} />}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}

/* ── KPI strip ───────────────────────────────────────────────────────────── */

function KpiStrip({
  primary, rollup, ranged,
}: {
  primary: DailyReport | null
  rollup:  DailyRollup | null
  ranged:  boolean
}) {
  if (!primary && !ranged) return null
  const cashAlert = hasCashAlert(primary, rollup, ranged)
  return (
    <StatStrip columns={4}>
      <Stat
        label="Occupancy"
        value={
          ranged
            ? formatPercent(rollup?.occupancy_pct_avg ?? 0, 1)
            : formatPercent(primary?.occupancy_pct ?? 0, 1)
        }
        hint={
          ranged
            ? 'Average over the period'
            : `${primary?.rooms_occupied ?? 0} of ${primary?.rooms_total ?? 0} rooms`
        }
        href="/rooms"
      />
      <Stat
        label="Check-ins / check-outs"
        value={
          ranged
            ? `${rollup?.arrivals ?? 0} / ${rollup?.departures ?? 0}`
            : `${primary?.arrivals_today ?? 0} / ${primary?.departures_today ?? 0}`
        }
        hint={ranged ? 'In and out, total' : `${primary?.no_shows_today ?? 0} no-show${primary?.no_shows_today === 1 ? '' : 's'}`}
        href="/bookings"
      />
      <Stat
        label="Cash difference"
        value={<Money value={ranged ? rollup?.cash_variance ?? 0 : primary?.cash_variance ?? 0} sign="always" />}
        tone={cashAlert ? 'warning' : 'default'}
        hint={
          ranged
            ? `Over ${rollup?.days ?? 0} days`
            : variancePctLabel(primary?.cash_expected ?? 0, primary?.cash_variance ?? 0)
        }
        href="/shift-closeout/review"
      />
      <Stat
        label="Walk-ins"
        value={String(ranged ? rollup?.walkin_count ?? 0 : primary?.walkin_count ?? 0)}
        hint={`${ranged ? rollup?.food_orders_count ?? 0 : primary?.food_orders_count ?? 0} food orders`}
        href="/visitors"
      />
    </StatStrip>
  )
}

function variancePctLabel(expected: number, variance: number) {
  if (expected === 0) return variance === 0 ? 'Balanced' : 'Nothing expected'
  if (variance === 0) return 'Balanced'
  const pct = (variance / expected) * 100
  const sign = pct >= 0 ? '+' : ''
  return `${sign}${pct.toFixed(2)}% of expected`
}

function hasCashAlert(primary: DailyReport | null, rollup: DailyRollup | null, ranged: boolean) {
  const variance = ranged ? rollup?.cash_variance ?? 0 : primary?.cash_variance ?? 0
  const expected = ranged ? 0 : primary?.cash_expected ?? 0
  if (variance === 0) return false
  if (expected === 0) return Math.abs(variance) > 5000      // GH₵ 50 absolute
  return Math.abs(variance / expected) > 0.02              // > 2% of expected
}

/* ── Revenue by method ───────────────────────────────────────────────────── */

function RevenueByMethod({ primary, rollup, ranged }: {
  primary: DailyReport | null; rollup: DailyRollup | null; ranged: boolean
}) {
  // Chart tokens, in the order of the stacked bar
  const buckets: { label: string; value: number; color: string }[] = ranged
    ? [
        { label: 'MoMo', value: rollup?.rev_momo ?? 0, color: 'bg-chart-1' },
        { label: 'Cash', value: rollup?.rev_cash ?? 0, color: 'bg-chart-2' },
        { label: 'Card', value: rollup?.rev_card ?? 0, color: 'bg-chart-3' },
        { label: 'Bank', value: rollup?.rev_bank ?? 0, color: 'bg-chart-4' },
      ]
    : [
        { label: 'MoMo', value: primary?.rev_momo ?? 0, color: 'bg-chart-1' },
        { label: 'Cash', value: primary?.rev_cash ?? 0, color: 'bg-chart-2' },
        { label: 'Card', value: primary?.rev_card ?? 0, color: 'bg-chart-3' },
        { label: 'Bank', value: primary?.rev_bank ?? 0, color: 'bg-chart-4' },
        ...(primary?.rev_online_other
          ? [{ label: 'On account', value: primary.rev_online_other, color: 'bg-chart-5' }]
          : []),
      ]
  const total = buckets.reduce((s, b) => s + b.value, 0)

  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        actions={
          <Button asChild variant="ghost" size="sm">
            <Link href="/reports/revenue">See report</Link>
          </Button>
        }
      >
        <CardTitle as="h2">By payment method</CardTitle>
      </CardHeader>

      {total === 0 ? (
        <EmptyState size="sm" icon={<Wallet />} title="No payments yet" description="Payments for this period show up here by method." />
      ) : (
        <div className="flex flex-1 flex-col gap-4 px-4 pb-4 pt-4 sm:px-5 sm:pb-5">
          <div className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full" role="img" aria-label={buckets.filter((b) => b.value > 0).map((b) => `${b.label} ${Math.round((b.value / total) * 100)}%`).join(', ')}>
            {buckets.map((b) => {
              const pct = (b.value / total) * 100
              if (pct < 0.1) return null
              return <div key={b.label} className={b.color} style={{ width: `${pct}%` }} />
            })}
          </div>
          <ul role="list" className="flex flex-col divide-y divide-border-muted">
            {buckets.map((b) => (
              <li key={b.label} className="flex items-center gap-2.5 py-2 text-sm">
                <span className={`size-2.5 shrink-0 rounded-[3px] ${b.color}`} aria-hidden="true" />
                <span className="flex-1 text-text-secondary">{b.label}</span>
                <span className="num w-10 text-right text-[13px] text-text-tertiary">
                  {Math.round((b.value / total) * 100)}%
                </span>
                <span className="num w-28 text-right font-medium text-text-primary"><Money value={b.value} /></span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}

/* ── Activity ────────────────────────────────────────────────────────────── */

function ActivityCard({ primary, rollup, ranged, primaryDate }: {
  primary: DailyReport | null
  rollup:  DailyRollup | null
  ranged:  boolean
  primaryDate: string
}) {
  const rows = ranged
    ? [
        { label: 'Check-ins',    value: rollup?.arrivals ?? 0,          href: `/bookings?status=checked_in` },
        { label: 'Check-outs',   value: rollup?.departures ?? 0,        href: `/bookings?status=checked_out` },
        { label: 'Food orders',  value: rollup?.food_orders_count ?? 0, href: `/food/orders` },
        { label: 'Walk-in QR sales', value: rollup?.walkin_count ?? 0,  href: `/visitors` },
      ]
    : [
        { label: 'Arrivals',     value: primary?.arrivals_today ?? 0,    href: `/bookings?from=${primaryDate}&to=${primaryDate}` },
        { label: 'Check-outs',   value: primary?.departures_today ?? 0,  href: `/bookings?status=checked_out&date=${primaryDate}` },
        { label: 'No-shows',     value: primary?.no_shows_today ?? 0,    href: `/bookings?status=no_show&from=${primaryDate}&to=${primaryDate}` },
        { label: 'Food orders',  value: primary?.food_orders_count ?? 0, href: `/food/orders?date=${primaryDate}` },
        { label: 'Walk-in QR sales', value: primary?.walkin_count ?? 0,  href: `/visitors` },
      ]
  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3 sm:pb-3">
        <CardTitle as="h2">Activity</CardTitle>
        <CardDescription>{ranged ? 'Totals for the period' : 'For the day'}</CardDescription>
      </CardHeader>
      <ul role="list" className="divide-y divide-border-muted border-t border-border-muted">
        {rows.map((r) => (
          <ListRow key={r.label} href={r.href} title={r.label} trailing={String(r.value)} className="min-h-12 py-1.5" />
        ))}
      </ul>
    </Card>
  )
}

/* ── Open issues ─────────────────────────────────────────────────────────── */

function OpenIssuesCard({ primary, ranged }: { primary: DailyReport | null; ranged: boolean }) {
  // Open-issue counts are point-in-time. For ranged tabs, show today's
  // current state so the owner sees what's outstanding right now.
  if (!primary) {
    return (
      <Card>
        <CardHeader>
          <CardTitle as="h2">Open issues</CardTitle>
        </CardHeader>
        <EmptyState size="sm" icon={<AlertTriangle />} title="No snapshot yet" description="Refresh to count what's open right now." />
      </Card>
    )
  }

  const items: { label: string; value: number; icon: React.ReactNode; href: string; alert?: boolean }[] = [
    { label: 'Maintenance open',     value: primary.maintenance_open,           icon: <Wrench />,        href: '/maintenance?status=open' },
    { label: 'Housekeeping pending', value: primary.housekeeping_pending,       icon: <SprayCan />,      href: '/housekeeping' },
    { label: 'Laundry in progress',  value: primary.laundry_in_progress,        icon: <Shirt />,         href: '/revenue-points' },
    { label: 'Bank drafts pending',  value: primary.bank_drafts_pending,        icon: <FileWarning />,   href: '/payments/drafts' },
    { label: 'Critical anomalies',   value: primary.anomalies_critical,         icon: <AlertTriangle />, href: '/intelligence/anomalies', alert: primary.anomalies_critical > 0 },
    { label: 'Overdue instalments',  value: primary.overdue_installments_count, icon: <FileWarning />,   href: '/payments?overdue=true', alert: primary.overdue_installments_count > 0 },
  ]

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3 sm:pb-3">
        <CardTitle as="h2">Open issues</CardTitle>
        <CardDescription>{ranged ? 'Right now, not for the period' : 'Right now'}</CardDescription>
      </CardHeader>
      <ul role="list" className="divide-y divide-border-muted border-t border-border-muted">
        {items.map((i) => (
          <ListRow
            key={i.label}
            href={i.href}
            leading={<span className={i.alert ? 'text-warning [&>svg]:size-4' : 'text-text-tertiary [&>svg]:size-4'}>{i.icon}</span>}
            title={i.label}
            trailing={<span className={i.alert ? 'text-warning' : undefined}>{String(i.value)}</span>}
            className="min-h-12 py-1.5"
          />
        ))}
        {primary.outstanding_balance > 0 && (
          <ListRow
            leading={<span className="text-text-tertiary [&>svg]:size-4"><Wallet /></span>}
            title="Outstanding balance"
            trailing={<Money value={primary.outstanding_balance} />}
            className="min-h-12 py-1.5"
          />
        )}
      </ul>
      {primary.first_anomaly_msg && (
        <div className="border-t border-border-muted p-4 sm:px-5">
          <Alert tone="warning" title="Latest critical anomaly">
            {primary.first_anomaly_msg}
          </Alert>
        </div>
      )}
    </Card>
  )
}

/* ── Outlook ─────────────────────────────────────────────────────────────── */

function OutlookCard({ primary }: { primary: DailyReport }) {
  return (
    <section aria-labelledby="outlook-heading" className="flex flex-col gap-2">
      <h2 id="outlook-heading" className="px-1 text-[13px] font-semibold text-text-secondary">Coming up</h2>
      <StatStrip columns={3}>
        <Stat label="Arrivals, next 7 days" value={primary.arrivals_next_7d} href="/bookings?upcoming=7" />
        <Stat label="Renewals, next 30 days" value={primary.renewals_due_30d} href="/bookings/renewals" />
        <Stat label="Leases ending, next 30 days" value={primary.lease_expiry_30d} href="/bookings/renewals" />
      </StatStrip>
    </section>
  )
}

/* ── helpers ─────────────────────────────────────────────────────────────── */

function isoMinus(date: string, days: number): string {
  const d = new Date(date + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() - days)
  return d.toISOString().slice(0, 10)
}
