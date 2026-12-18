import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ChevronRight } from 'lucide-react'

import { getRevenueMetrics } from '@/lib/data/reports'
import { getServerTenantId } from '@/lib/auth/tenant'
import { formatDate, formatMoney } from '@/lib/format'
import { PageHeader } from '@/components/ui/page-header'
import { LinkSegmentedControl } from '@/components/ui/segmented-control'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Money, PercentDelta } from '@/components/ui/money'
import { Alert } from '@/components/ui/feedback'
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { ColumnChart, EMPTY, InlineBar, REPORTS_CRUMB, ReportCard } from '@/components/reports/report-ui'

export const metadata: Metadata = { title: 'Room rates' }

export default async function RevenueManagementPage({
  searchParams,
}: {
  searchParams: Promise<{ months?: string }>
}) {
  const { months: monthsParam } = await searchParams
  const months = Math.min(12, Math.max(3, parseInt(monthsParam ?? '6') || 6))

  const tenantId = await getServerTenantId()
  if (!tenantId) notFound()

  const data = await getRevenueMetrics(tenantId, months)

  // Headline KPIs come from the most recent COMPLETE month, compared with the month before,
  // so a part-month never sits against a full one. The current month shows in the chart and
  // table, marked "so far".
  const latest   = data.length >= 2 ? data[data.length - 2] : data[data.length - 1]
  const previous = data.length >= 3 ? data[data.length - 3] : undefined
  const currentKey = data[data.length - 1]?.month
  const monthName = (m: { month: string }) => formatDate(`${m.month}-01`, 'month')
  // The rate comes from what bookings charge a night, so any booked night gives a fair one.
  const rateReliable = (m: { bookedNights: number }) => m.bookedNights > 0
  const anyUnreliable = data.some((m) => m.revenue > 0 && !rateReliable(m))
  const RATE_NOTE = '— No nights booked that month.'

  function delta(curr: number, prev: number) {
    if (!prev) return null
    return Math.round(((curr - prev) / prev) * 100)
  }

  const revparDelta    = previous ? delta(latest.revpar,       previous.revpar)       : null
  const adrDelta       = previous ? delta(latest.adr,          previous.adr)          : null
  const occupancyDelta = previous ? delta(latest.occupancyPct, previous.occupancyPct) : null
  // Each room counts once a night however many guests share it, so this never passes 100%.
  const OVER_NOTE = 'Occupancy counts each room once a night, however many guests share it.'
  const yieldDelta     = previous ? delta(latest.yieldPct,     previous.yieldPct)     : null
  const vs = previous ? `${monthName(latest)} vs ${monthName(previous)}` : undefined

  // Advice for the headline month; the section only renders when there is some.
  const tips: React.ReactNode[] = [
    (latest.occupancyPct < 70) && (
      <Alert key="t0" tone="warning" title="Few rooms in use: consider promotional pricing">
        Occupancy in {monthName(latest)} was {latest.occupancyPct}%. A short-term discount or early-bird rate could fill empty rooms and raise earnings per room.
      </Alert>
    ),
    (latest.occupancyPct >= 90 && latest.occupancyPct <= 100) && (
      <Alert key="t1" tone="info" title="Busy month: room to raise rates">
        Occupancy in {monthName(latest)} was {latest.occupancyPct}%. A modest rate increase on your most popular room categories could raise your rate per room night without losing many bookings.
      </Alert>
    ),
    (latest.yieldPct < 30) && (
      <Alert key="t2" tone="warning" role="status" title="Rooms are earning under 30% of their top rate: review your base rates">
        Your rooms are earning well below what they could. Check that base rates are set correctly in room categories.
      </Alert>
    ),
    (latest.adr > 0 && latest.revpar > 0 && latest.occupancyPct >= 70 && latest.occupancyPct <= 100 && latest.yieldPct >= 50) && (
      <Alert key="t3" tone="success" title="Performance looks healthy">
        {formatMoney(latest.revpar)} per room at {latest.occupancyPct}% occupancy and {latest.yieldPct}% of earning potential is solid. Track it week by week to spot seasonal patterns.
      </Alert>
    ),
    (data.every((m) => m.revenue === 0)) && (
      <Alert key="t4" tone="info" title="No payments recorded yet">
        These numbers fill in once booking payments are marked as paid.
      </Alert>
    ),
  ].filter(Boolean)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        className="mb-0"
        breadcrumbs={[REPORTS_CRUMB, { label: 'Room rates' }]}
        title="Room rates"
        description={`How well your rooms earn, month by month. The figures below are for ${monthName(latest)}, the last complete month.`}
        actions={
          <LinkSegmentedControl
            aria-label="Period"
            items={[3, 6, 12].map((m) => ({ href: `/reports/revenue?months=${m}`, label: `${m} months`, active: months === m }))}
          />
        }
      />

      <StatStrip columns={4}>
        <Stat
          label="Earnings per room"
          info={`Also called RevPAR. What an average room earned per night in ${monthName(latest)}, booked or empty: earned ÷ (rooms × nights).`}
          value={<Money value={latest.revpar} />}
          delta={revparDelta !== null ? <PercentDelta value={revparDelta} /> : undefined}
          hint={vs ?? 'Per room, per night'}
        />
        <Stat
          label="Rate per room night"
          info={`Also called ADR. What the bookings charge for the room nights booked in ${monthName(latest)} ÷ those nights. It comes from booking prices, not from payments.`}
          value={rateReliable(latest) ? <Money value={latest.adr} /> : EMPTY}
          delta={adrDelta !== null && rateReliable(latest) && (!previous || rateReliable(previous)) ? <PercentDelta value={adrDelta} /> : undefined}
          hint={rateReliable(latest) ? (vs ?? 'Per booked night') : 'Too few nights booked'}
        />
        <Stat
          label="Occupancy"
          info={`Room nights in use ÷ room nights available across ${monthName(latest)}. ${OVER_NOTE}`}
          value={`${latest.occupancyPct}%`}
          delta={occupancyDelta !== null ? <PercentDelta value={occupancyDelta} /> : undefined}
          hint={vs ?? 'Across the month'}
        />
        <Stat
          label="Earning potential"
          info="Also called yield. Earnings per room ÷ your highest nightly rate: how close you came to the most your rooms could earn."
          value={`${latest.yieldPct}%`}
          delta={yieldDelta !== null ? <PercentDelta value={yieldDelta} /> : undefined}
          hint={vs ?? 'Of the most you could earn'}
        />
      </StatStrip>

      <ReportCard title="Earned per month" description="Bookings only · the current month is so far">
        <ColumnChart
          caption="Earned per month"
          data={data.map((m, i) => ({
            key: m.month,
            label: formatDate(`${m.month}-01`, 'month').split(' ')[0],
            value: m.revenue,
            current: i === data.length - 1,
            display: m.revenue > 0 ? formatMoney(m.revenue, { compact: m.revenue >= 100_000 }) : EMPTY,
          }))}
        />
      </ReportCard>

      <ReportCard title="Monthly breakdown" flush>
        <div className="hidden md:block">
          <Table caption="Monthly revenue metrics">
            <THead>
              <TR>
                <TH>Month</TH>
                <TH align="right">Earned</TH>
                <TH align="right">Per room</TH>
                <TH align="right">Per room night</TH>
                <TH align="right">Occupancy</TH>
                <TH align="right">Earning potential</TH>
              </TR>
            </THead>
            <TBody>
              {[...data].reverse().map((m) => (
                <TR key={m.month}>
                  <TD className="font-medium">{monthName(m)}{m.month === currentKey ? ' (so far)' : ''}</TD>
                  <TD align="right" label="Earned"><Money value={m.revenue} /></TD>
                  <TD align="right" muted label="Per room"><Money value={m.revpar} /></TD>
                  <TD align="right" muted label="Per room night">{rateReliable(m) ? <Money value={m.adr} /> : EMPTY}</TD>
                  <TD align="right" label="Occupancy">
                    <span className="inline-flex items-center justify-end gap-2">
                      <InlineBar pct={Math.min(100, m.occupancyPct)} className="w-16" />
                      <span className="w-10 text-text-secondary">{m.occupancyPct}%</span>
                    </span>
                  </TD>
                  <TD align="right" muted label="Earning potential">{m.yieldPct}%</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
        <div className="md:hidden">
          <ListGroup inset={false} className="[&>ul]:border-0">
            {[...data].reverse().map((m) => (
              <ListRow
                key={m.month}
                title={`${monthName(m)}${m.month === currentKey ? ' (so far)' : ''}`}
                subtitle={<>{m.occupancyPct}% occupancy · {rateReliable(m) ? `${formatMoney(m.adr)} a room night` : `${EMPTY} a room night`}</>}
                trailing={<Money value={m.revenue} />}
              />
            ))}
          </ListGroup>
        </div>
        {/* How occupancy is counted. */}
        <div className="flex flex-col gap-1 border-t border-border-muted px-4 py-3 text-xs text-text-tertiary sm:px-5">
          <p>{OVER_NOTE}</p>
          {anyUnreliable && <p>{RATE_NOTE}</p>}
        </div>
      </ReportCard>

      {tips.length > 0 && (
        <section aria-labelledby="yield-tips" className="flex flex-col gap-3">
          <h2 id="yield-tips" className="text-base font-semibold text-text-primary">Ways to earn more per room</h2>
          {tips}
        </section>
      )}

      <details className="group rounded-lg border border-border bg-surface-raised px-4 py-3 text-[13px] text-text-secondary sm:px-5">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-medium text-text-primary [&::-webkit-details-marker]:hidden">
          <ChevronRight className="size-4 transition-transform duration-fast group-open:rotate-90" aria-hidden="true" />
          How these are worked out
        </summary>
        <dl className="mt-3 grid gap-1.5">
          <div><dt className="inline font-medium text-text-primary">Earnings per room (RevPAR)</dt> <dd className="inline">= earned ÷ (total rooms × days in month)</dd></div>
          <div><dt className="inline font-medium text-text-primary">Rate per room night (ADR)</dt> <dd className="inline">= what bookings charge for the nights booked ÷ room nights booked (from booking prices, not payments)</dd></div>
          <div><dt className="inline font-medium text-text-primary">Occupancy</dt> <dd className="inline">= room nights in use ÷ room nights available (each room counts once a night)</dd></div>
          <div><dt className="inline font-medium text-text-primary">Earning potential (yield)</dt> <dd className="inline">= earnings per room ÷ top nightly rate: how close you are to the most you could earn</dd></div>
          <p className="mt-1 text-text-tertiary">Weekly, monthly and semester rates are converted to a per-night equivalent.</p>
        </dl>
      </details>
    </div>
  )
}
