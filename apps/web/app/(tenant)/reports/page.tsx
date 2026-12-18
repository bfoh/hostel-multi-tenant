import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowRight, BarChart3, CalendarClock, Download, HandCoins, MessageSquareHeart,
  Repeat2, SlidersHorizontal, TrendingUp, Users,
} from 'lucide-react'
import {
  getRevenueReport,
  getPaymentMethodBreakdown,
  getOutstandingBalance,
  getOccupancyReport,
  getOverdueRent,
  getBookingSummary,
  getYtdSummary,
} from '@/lib/data/reports'
import { getServerTenantId } from '@/lib/auth/tenant'
import { notFound } from 'next/navigation'
import { PAYMENT_METHOD_LABEL as METHOD_LABEL } from '@/lib/payments/methods'
import {
  getArchivePeriods,
  getPeriodTimestampBounds,
  type ArchiveMode,
} from '@/lib/reports/period-archive'
import { PeriodArchivePicker } from '@/components/reports/period-archive-picker'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { LinkTabs } from '@/components/ui/tabs'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Money, PercentDelta } from '@/components/ui/money'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { Button } from '@/components/ui/button'
import { Table, THead, TBody, TFoot, TR, TH, TD, RowLink } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { formatDate, formatMoney, formatNumber } from '@/lib/format'
import { getStatus, humanizeStatus } from '@/lib/status'
import { BarList, ColumnChart, EMPTY, InlineBar, Legend, ReportCard, periodLabel, type BarTone } from '@/components/reports/report-ui'
import { MetricLabel } from '@/components/ui/info-tip'

export const metadata: Metadata = { title: 'Reports' }

const SOURCE_LABEL: Record<string, string> = {
  walk_in:  'Walk-in',
  phone:    'Phone',
  website:  'Website',
  widget:   'Booking widget',
  voice_ai: 'Voice AI',
  referral: 'Referral',
}

const HK_LABEL: Record<string, string> = {
  clean:        'Clean',
  dirty:        'Needs cleaning',
  inspecting:   'Inspecting',
  out_of_order: 'Out of order',
}

/** Bar colour per status tone, from the shared status map. */
function toneBar(status: string): BarTone {
  const t = getStatus(status).tone
  return t === 'brand' ? 1 : t
}

const IN_PAGE_TABS = [
  { value: 'overview',  label: 'Overview' },
  { value: 'revenue',   label: 'Earned' },
  { value: 'occupancy', label: 'Occupancy' },
  { value: 'overdue',   label: 'Overdue now' },
  { value: 'bookings',  label: 'Bookings' },
]

const MORE_REPORTS: { group: string; items: { href: string; label: string; desc: string; icon: React.ElementType }[] }[] = [
  {
    group: 'Money',
    items: [
      { href: '/reports/revenue',       label: 'Room rates', desc: 'Average rate, earnings per room and occupancy by month', icon: TrendingUp },
      { href: '/reports/staff-revenue', label: 'Staff revenue',      desc: 'Payments recorded by each team member', icon: HandCoins },
      { href: '/reports/debt-aging',    label: 'Debt aging',         desc: 'Unpaid balances by how long they are overdue', icon: BarChart3 },
    ],
  },
  {
    group: 'Guests',
    items: [
      { href: '/reports/retention', label: 'Retention', desc: 'Who comes back, and who renews', icon: Repeat2 },
      { href: '/reports/feedback',  label: 'Feedback',  desc: 'Guest reviews and ratings to approve', icon: MessageSquareHeart },
    ],
  },
  {
    group: 'Your own reports',
    items: [
      { href: '/reports/custom',    label: 'Custom report',    desc: 'Pick what to measure and how to group it, then export', icon: SlidersHorizontal },
      { href: '/reports/export',    label: 'Data export',       desc: 'Download bookings, payments and more as CSV', icon: Download },
      { href: '/reports/schedules', label: 'Scheduled reports', desc: 'Email a CSV to your team on a schedule', icon: CalendarClock },
    ],
  },
]

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ report?: string; archiveMode?: string; archiveIdx?: string }>
}) {
  const { report = 'overview', archiveMode: rawArchiveMode, archiveIdx: rawArchiveIdx } = await searchParams

  const tenantId = await getServerTenantId()
  if (!tenantId) notFound()

  const archiveMode: ArchiveMode = rawArchiveMode === 'week' || rawArchiveMode === 'year' ? rawArchiveMode : 'month'
  const pmPeriods = getArchivePeriods(archiveMode)
  const archiveIdx = Math.min(Math.max(parseInt(rawArchiveIdx ?? '0', 10) || 0, 0), pmPeriods.length - 1)
  const selectedPmPeriod = pmPeriods[archiveIdx]
  const pmDateRange = getPeriodTimestampBounds(selectedPmPeriod)

  // Fetch all data in parallel
  const [ytd, revenue6m, methods, outstanding, occupancy, overdue, bookings] = await Promise.all([
    getYtdSummary(tenantId),
    getRevenueReport(tenantId, 6),
    getPaymentMethodBreakdown(tenantId, pmDateRange.from, pmDateRange.to),
    getOutstandingBalance(tenantId, selectedPmPeriod.from, selectedPmPeriod.to),
    getOccupancyReport(tenantId),
    getOverdueRent(tenantId),
    getBookingSummary(tenantId),
  ])

  const topMethod = methods[0]
  const paymentMethodsTotal = methods.reduce((sum, method) => sum + method.amount, 0)
  const maxRevenue = Math.max(...revenue6m.map((m) => m.amount), 1)
  const todayIso = new Date().toISOString().slice(0, 10)
  const range = `${formatDate(selectedPmPeriod.from, 'dayMonth')} – ${formatDate(selectedPmPeriod.to < todayIso ? selectedPmPeriod.to : todayIso, 'short')}`
  const monthRange = `1–${new Date().getDate()} ${formatDate(new Date(), 'month')}`
  const overdueTop = [...overdue].sort((a, b) => b.balance - a.balance).slice(0, 5)
  const methodLabel = (m: string) => METHOD_LABEL[m as keyof typeof METHOD_LABEL] ?? (m === 'momo' ? 'Mobile money' : humanizeStatus(m))

  const periodPicker = (extra: string) => (
    <PeriodArchivePicker
      basePath="/reports"
      extraParams={{ report: extra }}
      mode={archiveMode}
      periods={pmPeriods}
      selectedIdx={archiveIdx}
    />
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reports"
        description={formatDate(new Date(), 'long')}
        meta={<Badge tone="success" dot>Live</Badge>}
        className="mb-0"
        toolbar={
          <LinkTabs
            aria-label="Reports"
            active={`/reports?report=${IN_PAGE_TABS.some((t) => t.value === report) ? report : 'overview'}`}
            items={IN_PAGE_TABS.map((t) => ({
              href: `/reports?report=${t.value}`,
              label: t.label,
              count: t.value === 'overdue' && overdue.length > 0 ? overdue.length : undefined,
            }))}
          />
        }
      />

      {/* Headline numbers */}
      <StatStrip columns={4}>
        <Stat
          label="Earned this month"
          info={`Room and extra-charge income from bookings, ${monthRange}. Food and shop sales are in the daily summary.`}
          value={<Money value={ytd.mtdTotal} />}
          hint={<>Year to date <Money value={ytd.ytdTotal} /></>}
        />
        <Stat
          label="Occupancy tonight"
          info="Rooms occupied tonight ÷ all rooms."
          value={`${occupancy.occupancyPct}%`}
          hint={`${occupancy.occupied} of ${occupancy.total} rooms`}
        />
        <Stat
          label="Bookings"
          info="Every booking on record, any status."
          value={formatNumber(bookings.total)}
          hint={`${bookings.byStatus['checked_in'] ?? 0} checked in now`}
        />
        <Stat
          label="Overdue now"
          info="Overdue now: unpaid balances on bookings whose check-in date has passed. Same figure on Reports, Debt aging and Intelligence."
          value={<Money value={ytd.overdueTotal} />}
          tone={ytd.overdueTotal > 0 ? 'danger' : 'default'}
          hint={`${overdue.length} booking${overdue.length === 1 ? '' : 's'}`}
          href={overdue.length > 0 ? '/reports?report=overdue' : undefined}
        />
      </StatStrip>

      {/* ── OVERVIEW ──────────────────────────────────────────────── */}
      {report === 'overview' && (
        <>
          <ReportCard title="Earned per month" description={<>Last 6 months · bookings only · this month so far<span className="max-sm:hidden"> ({monthRange})</span></>}>
            <ColumnChart
              caption="Earned per month, last 6 months"
              data={revenue6m.map((m, i) => ({
                key: m.month,
                label: formatDate(`${m.month}-01`, 'month').split(' ')[0],
                value: m.amount,
                current: i === revenue6m.length - 1,
                display: m.amount === 0 ? EMPTY : formatMoney(m.amount, { compact: m.amount >= 100_000, trimZeros: true }),
              }))}
            />
          </ReportCard>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ReportCard title="Payment methods" description="How guests paid" actions={periodPicker('overview')}>
              {methods.length === 0 ? (
                <EmptyState size="sm" title="No payments in this period" description="Pick another period to see how guests paid." />
              ) : (
                <>
                  <p className="mb-4 text-[13px] text-text-secondary">
                    Top method <span className="font-medium text-text-primary">{methodLabel(topMethod.method)}</span>
                  </p>
                  <BarList
                    items={methods.map((m) => ({
                      key: m.method,
                      label: <>{methodLabel(m.method)} <span className="text-text-tertiary">· {m.count} payment{m.count === 1 ? '' : 's'}</span></>,
                      value: <><Money value={m.amount} /> · {m.pct}%</>,
                      pct: m.pct,
                    }))}
                  />
                </>
              )}
              <div className="mt-5 flex items-center justify-between gap-4 border-t border-border-muted pt-4">
                <div>
                  <p className="text-[13px] font-medium text-text-primary">
                    <MetricLabel label="Total earned" info={`Booking income recognised ${range}, by how guests paid.`} />
                  </p>
                  <p className="text-xs text-text-tertiary">All payment methods, {periodLabel(selectedPmPeriod, archiveMode, true)}</p>
                </div>
                <Money value={paymentMethodsTotal} className="text-lg font-semibold text-text-primary" />
              </div>
              {/* A separate fact from how guests paid, so it gets its own row. */}
              <div className="mt-3 flex items-center justify-between gap-4 text-[13px] text-text-secondary">
                <span>Still due on stays starting {selectedPmPeriod.idx === 0 ? '' : 'in '}{periodLabel(selectedPmPeriod, archiveMode, true)}</span>
                <Money value={outstanding} className="font-medium text-text-primary" />
              </div>
            </ReportCard>

            <ReportCard title="Booking status" description="All time">
              {bookings.total === 0 ? (
                <EmptyState size="sm" title="No bookings yet" />
              ) : (
                <BarList
                  items={Object.entries(bookings.byStatus)
                    .sort((a, b) => b[1] - a[1])
                    .map(([status, count]) => {
                      const pct = bookings.total > 0 ? Math.round((count / bookings.total) * 100) : 0
                      return { key: status, label: getStatus(status).label, value: `${count} · ${pct}%`, pct, tone: toneBar(status), dot: true }
                    })}
                />
              )}
            </ReportCard>
          </div>

          {overdue.length > 0 && (
            <ReportCard
              title="Overdue now"
              description={`${overdue.length > 5 ? `${overdue.length} bookings · the 5 largest` : `${overdue.length} booking${overdue.length === 1 ? '' : 's'}`} · days since check-in`}
              flush
              actions={
                <Button variant="link" size="sm" asChild>
                  <Link href="/reports?report=overdue">View all {overdue.length} <ArrowRight aria-hidden="true" /></Link>
                </Button>
              }
            >
              <ListGroup inset={false} className="[&>ul]:border-0">
                {overdueTop.map((b) => (
                  <ListRow
                    key={b.id}
                    href={`/bookings/${b.id}`}
                    title={`${b.occupant?.first_name ?? ''} ${b.occupant?.last_name ?? ''}`}
                    subtitle={`Room ${b.room?.room_number ?? EMPTY} · ${b.daysOverdue} days in`}
                    trailing={<Money value={b.balance} />}
                  />
                ))}
              </ListGroup>
            </ReportCard>
          )}

          <section aria-labelledby="more-reports" className="pt-2">
            <SectionHeader title={<span id="more-reports">More reports</span>} />
            <div className="grid gap-6 lg:grid-cols-3">
              {MORE_REPORTS.map((g) => (
                <div key={g.group}>
                  <h3 className="mb-2 text-[13px] font-medium text-text-tertiary">{g.group}</h3>
                  <Card>
                    <ul className="divide-y divide-border-muted">
                      {g.items.map((it) => {
                        const Icon = it.icon
                        return (
                          <li key={it.href}>
                            <Link
                              href={it.href}
                              className="group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-surface-raised focus-visible:outline-offset-[-2px]"
                            >
                              <Icon className="size-4 shrink-0 text-text-tertiary" aria-hidden="true" />
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-medium text-text-primary">{it.label}</span>
                                <span className="block text-[13px] text-text-tertiary">{it.desc}</span>
                              </span>
                              <ArrowRight className="size-4 shrink-0 text-text-placeholder transition-colors group-hover:text-text-secondary" aria-hidden="true" />
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                  </Card>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {/* ── REVENUE ───────────────────────────────────────────────── */}
      {report === 'revenue' && (
        <>
          <StatStrip columns={3}>
            <Stat label="Earned this month" info={`Room and extra-charge income from bookings, ${monthRange}.`} value={<Money value={ytd.mtdTotal} />} hint="Bookings only, so far" />
            <Stat label="Earned this year" info="Room and extra-charge income from bookings since 1 January." value={<Money value={ytd.ytdTotal} />} hint="Since 1 January" />
            <Stat
              label="Billed"
              info="Total on all active invoices: room charges plus extras such as food, laundry and damages."
              value={<Money value={bookings.totalRevenue} />}
              hint="Active invoices, including extra charges"
            />
          </StatStrip>

          <ReportCard title="Earned per month" description="Last 6 months · bookings only" flush>
            <Table caption="Earned per month">
              <THead>
                <TR>
                  <TH>Month</TH>
                  <TH align="right">Earned</TH>
                  <TH align="right" className="hidden sm:table-cell">Vs last month (full)</TH>
                  <TH className="hidden w-48 lg:table-cell"><span className="sr-only">Share of best month</span></TH>
                </TR>
              </THead>
              <TBody>
                {revenue6m.map((m, i) => {
                  const prev = revenue6m[i - 1]
                  const change = prev && prev.amount > 0 ? ((m.amount - prev.amount) / prev.amount) * 100 : null
                  const barPct = maxRevenue > 0 ? (m.amount / maxRevenue) * 100 : 0
                  return (
                    <TR key={m.month}>
                      <TD className="font-medium">{formatDate(`${m.month}-01`, 'month')}{i === revenue6m.length - 1 ? ' (so far)' : ''}</TD>
                      <TD align="right" label="Earned">{m.amount > 0 ? <Money value={m.amount} /> : <span className="text-text-tertiary">{EMPTY}</span>}</TD>
                      <TD align="right" label="Vs last month (full)" className="hidden sm:table-cell">
                        {change !== null ? <PercentDelta value={Number(change.toFixed(1))} /> : <span className="text-text-tertiary">{EMPTY}</span>}
                      </TD>
                      <TD className="hidden lg:table-cell"><InlineBar pct={barPct} /></TD>
                    </TR>
                  )
                })}
              </TBody>
            </Table>
          </ReportCard>

          <ReportCard title="Earned by payment method" toolbar={periodPicker('revenue')} flush>
            {methods.length === 0 ? (
              <EmptyState size="sm" title="No payments in this period" description="Pick another period to see how guests paid." />
            ) : (
              <Table caption="Earned by payment method">
                <THead>
                  <TR>
                    <TH>Method</TH>
                    <TH align="right">Payments</TH>
                    <TH align="right">Amount</TH>
                    <TH align="right">Share</TH>
                    <TH className="hidden w-40 md:table-cell"><span className="sr-only">Share bar</span></TH>
                  </TR>
                </THead>
                <TBody>
                  {methods.map((m) => (
                    <TR key={m.method}>
                      <TD className="font-medium">{methodLabel(m.method)}</TD>
                      <TD align="right" muted label="Payments">{m.count}</TD>
                      <TD align="right" label="Amount"><Money value={m.amount} /></TD>
                      <TD align="right" muted label="Share">{m.pct}%</TD>
                      <TD className="hidden md:table-cell"><InlineBar pct={m.pct} /></TD>
                    </TR>
                  ))}
                </TBody>
                <TFoot>
                  <TR>
                    <TD>Total</TD>
                    <TD align="right" label="Payments">{methods.reduce((s, m) => s + m.count, 0)}</TD>
                    <TD align="right" label="Amount"><Money value={paymentMethodsTotal} /></TD>
                    <TD />
                    <TD className="hidden md:table-cell" />
                  </TR>
                </TFoot>
              </Table>
            )}
          </ReportCard>
        </>
      )}

      {/* ── OCCUPANCY ─────────────────────────────────────────────── */}
      {report === 'occupancy' && (
        <>
          <StatStrip columns={4}>
            <Stat label="Total rooms" value={occupancy.total} />
            <Stat label="Occupied" value={occupancy.occupied} />
            <Stat label="Reserved" value={occupancy.reserved} />
            <Stat label="Free" value={occupancy.available} />
          </StatStrip>

          <ReportCard
            title="Occupancy tonight"
            actions={<span className="num text-2xl font-semibold text-text-primary">{occupancy.occupancyPct}%</span>}
          >
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-sunken" aria-hidden="true">
              <div className="h-full bg-chart-1" style={{ width: `${occupancy.total ? (occupancy.occupied / occupancy.total) * 100 : 0}%` }} />
              <div className="h-full bg-chart-3" style={{ width: `${occupancy.total ? (occupancy.reserved / occupancy.total) * 100 : 0}%` }} />
            </div>
            <div className="mt-3">
              <Legend
                items={[
                  { label: `Occupied (${occupancy.occupied})`, tone: 1 },
                  { label: `Reserved (${occupancy.reserved})`, tone: 3 },
                  { label: `Available (${occupancy.available})`, tone: 'neutral' },
                ]}
              />
            </div>
          </ReportCard>

          <ReportCard title="Occupancy by room category" flush>
            {occupancy.byCategory.length === 0 ? (
              <EmptyState size="sm" title="No rooms yet" description="Add rooms to see occupancy by category." />
            ) : (
              <Table caption="Occupancy by room category">
                <THead>
                  <TR>
                    <TH>Category</TH>
                    <TH align="right">Rooms</TH>
                    <TH align="right">Occupied</TH>
                    <TH align="right">Rate</TH>
                    <TH className="hidden w-40 md:table-cell"><span className="sr-only">Rate bar</span></TH>
                  </TR>
                </THead>
                <TBody>
                  {occupancy.byCategory.map((c) => (
                    <TR key={c.name}>
                      <TD className="font-medium">{c.name}</TD>
                      <TD align="right" muted label="Rooms">{c.total}</TD>
                      <TD align="right" muted label="Occupied">{c.occupied}</TD>
                      <TD align="right" className="font-medium" label="Rate">{c.pct}%</TD>
                      <TD className="hidden md:table-cell">
                        <InlineBar pct={c.pct} tone={c.pct >= 80 ? 1 : c.pct >= 50 ? 2 : 4} />
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </ReportCard>

          <ReportCard title="Housekeeping status">
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Object.entries(occupancy.hkStatus).map(([status, count]) => (
                <li key={status} className="rounded-md border border-border-muted bg-surface-raised px-3 py-3">
                  <StatusBadge status={status} label={HK_LABEL[status] ?? undefined} />
                  <p className="num mt-2 text-xl font-semibold text-text-primary">{count as number}</p>
                </li>
              ))}
            </ul>
          </ReportCard>
        </>
      )}

      {/* ── OVERDUE RENT ──────────────────────────────────────────── */}
      {report === 'overdue' && (
        <>
          {overdue.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Users />}
                title="No overdue rent"
                description="All active occupants are up to date on payments."
              />
            </Card>
          ) : (
            <>
              <Alert tone="danger" title={<>{formatMoney(ytd.overdueTotal)} outstanding across {overdue.length} booking{overdue.length !== 1 ? 's' : ''}</>}>
                Guests past their check-in date with an unpaid or part-paid balance. Same total as Debt aging.
              </Alert>

              <Card className="hidden overflow-hidden md:block">
                <Table caption="Overdue now">
                  <THead>
                    <TR>
                      <TH>Occupant</TH>
                      <TH>Room</TH>
                      <TH className="hidden lg:table-cell">Check-in</TH>
                      <TH align="right">Days since check-in</TH>
                      <TH align="right">Billed</TH>
                      <TH align="right">Paid</TH>
                      <TH align="right">Balance</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {overdue.map((b) => (
                      <TR key={b.id} href={`/bookings/${b.id}`}>
                        <TD>
                          <RowLink href={`/bookings/${b.id}`}>
                            {b.occupant?.first_name} {b.occupant?.last_name}
                          </RowLink>
                          {(b.occupant?.student_id || b.occupant?.phone) && (
                            <p className="text-xs text-text-tertiary">{[b.occupant?.student_id && `ID ${b.occupant.student_id}`, b.occupant?.phone].filter(Boolean).join(' · ')}</p>
                          )}
                        </TD>
                        <TD muted label="Room">
                          Room {b.room?.room_number}
                          {b.room?.block ? ` · Block ${b.room.block}` : ''}
                        </TD>
                        <TD muted className="hidden whitespace-nowrap lg:table-cell" label="Check-in">{formatDate(b.check_in_date)}</TD>
                        <TD align="right" label="Days since check-in">
                          <Badge tone={b.daysOverdue > 90 ? 'danger' : 'neutral'}>{b.daysOverdue} days</Badge>
                        </TD>
                        <TD align="right" muted label="Billed"><Money value={b.final_amount} /></TD>
                        <TD align="right" muted label="Paid"><Money value={b.paid_amount} /></TD>
                        <TD align="right" className="font-semibold" label="Balance"><Money value={b.balance} /></TD>
                      </TR>
                    ))}
                  </TBody>
                  <TFoot>
                    <TR>
                      <TD colSpan={6} className="text-right">Total overdue now</TD>
                      <TD align="right" label="Total overdue now"><Money value={ytd.overdueTotal} className="text-danger" /></TD>
                    </TR>
                  </TFoot>
                </Table>
              </Card>

              <div className="md:hidden">
                <ListGroup>
                  {overdue.map((b) => (
                    <ListRow
                      key={b.id}
                      href={`/bookings/${b.id}`}
                      title={`${b.occupant?.first_name ?? ''} ${b.occupant?.last_name ?? ''}`}
                      subtitle={`Room ${b.room?.room_number ?? EMPTY} · since ${formatDate(b.check_in_date, "dayMonth")}`}
                      trailing={<Money value={b.balance} />}
                      meta={<Badge tone={b.daysOverdue > 90 ? 'danger' : 'neutral'}>{b.daysOverdue} days</Badge>}
                    />
                  ))}
                </ListGroup>
                <div className="mt-3 flex items-center justify-between rounded-lg border border-border bg-surface-raised px-4 py-3 text-sm font-semibold">
                  <span>Total overdue now</span>
                  <Money value={ytd.overdueTotal} className="text-danger" />
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* ── BOOKINGS ──────────────────────────────────────────────── */}
      {report === 'bookings' && (
        <>
          <StatStrip>
            {Object.entries(bookings.byStatus).map(([status, count]) => (
              <Stat
                key={status}
                label={<span className="inline-flex items-center gap-1.5"><StatusBadge status={status} /></span>}
                value={count}
                hint={`${bookings.total > 0 ? Math.round((count / bookings.total) * 100) : 0}% of total`}
              />
            ))}
          </StatStrip>

          <StatStrip columns={3}>
            <Stat label="Billed" info="Total on all active invoices, including extra charges." value={<Money value={bookings.totalRevenue} />} hint="On active invoices" />
            <Stat
              label="Paid on invoices"
              info="Payments applied to those invoices."

              value={<Money value={bookings.totalPaid} />}
              hint={`${bookings.totalRevenue > 0 ? Math.round((bookings.totalPaid / bookings.totalRevenue) * 100) : 0}% collection rate`}
            />
            <Stat
              label="Total owed"
              info="Total owed: everything guests still owe on active bookings = overdue now + due from arrivals (30 days) + due later (for example next semester)."
              value={<Money value={bookings.totalOutstanding} />}
              hint="On all active bookings"
            />
          </StatStrip>

          {Object.keys(bookings.bySource).length > 0 && (
            <ReportCard title="Where bookings come from">
              <BarList
                items={Object.entries(bookings.bySource)
                  .sort((a, b) => b[1] - a[1])
                  .map(([source, count]) => {
                    const pct = bookings.total > 0 ? Math.round((count / bookings.total) * 100) : 0
                    return { key: source, label: SOURCE_LABEL[source] ?? source, value: `${count} · ${pct}%`, pct }
                  })}
              />
            </ReportCard>
          )}
        </>
      )}
    </div>
  )
}
