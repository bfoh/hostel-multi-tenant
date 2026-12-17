import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { getRevenueMetrics } from '@/lib/data/reports'
import { getServerTenantId } from '@/lib/auth/tenant'
import { formatMoney } from '@/lib/format'
import { PageHeader } from '@/components/ui/page-header'
import { LinkSegmentedControl } from '@/components/ui/segmented-control'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Money, PercentDelta } from '@/components/ui/money'
import { Badge } from '@/components/ui/badge'
import { Alert } from '@/components/ui/feedback'
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { ColumnChart, InlineBar, REPORTS_CRUMB, ReportCard } from '@/components/reports/report-ui'

export const metadata: Metadata = { title: 'Revenue Management' }

function yieldTone(pct: number) {
  return pct >= 70 ? 'success' : pct >= 40 ? 'warning' : 'danger'
}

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

  // Headline KPIs from the most recent full month
  const latest   = data[data.length - 1]
  const previous = data[data.length - 2]

  function delta(curr: number, prev: number) {
    if (!prev) return null
    return Math.round(((curr - prev) / prev) * 100)
  }

  const revparDelta    = previous ? delta(latest.revpar,       previous.revpar)       : null
  const adrDelta       = previous ? delta(latest.adr,          previous.adr)          : null
  const occupancyDelta = previous ? delta(latest.occupancyPct, previous.occupancyPct) : null
  const yieldDelta     = previous ? delta(latest.yieldPct,     previous.yieldPct)     : null
  const vs = previous ? `vs ${previous.label}` : undefined

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        className="mb-0"
        breadcrumbs={[REPORTS_CRUMB, { label: 'Revenue management' }]}
        title="Revenue management"
        description="RevPAR, ADR, occupancy and yield: how well your rooms earn."
        actions={
          <LinkSegmentedControl
            aria-label="Period"
            items={[3, 6, 12].map((m) => ({ href: `/reports/revenue?months=${m}`, label: `${m} months`, active: months === m }))}
          />
        }
      />

      <StatStrip columns={4}>
        <Stat
          label="RevPAR"
          value={<Money value={latest.revpar} />}
          delta={revparDelta !== null ? <PercentDelta value={revparDelta} /> : undefined}
          hint={vs ?? 'Revenue per available room'}
        />
        <Stat
          label="ADR"
          value={<Money value={latest.adr} />}
          delta={adrDelta !== null ? <PercentDelta value={adrDelta} /> : undefined}
          hint={vs ?? 'Average daily rate'}
        />
        <Stat
          label="Occupancy"
          value={`${latest.occupancyPct}%`}
          delta={occupancyDelta !== null ? <PercentDelta value={occupancyDelta} /> : undefined}
          hint={vs ?? 'Booked room-nights'}
        />
        <Stat
          label="Yield"
          value={`${latest.yieldPct}%`}
          tone={yieldTone(latest.yieldPct) === 'danger' ? 'danger' : 'default'}
          delta={yieldDelta !== null ? <PercentDelta value={yieldDelta} /> : undefined}
          hint={vs ?? 'Of maximum potential'}
        />
      </StatStrip>

      <ReportCard title="Monthly revenue" description="Payments collected per month">
        <ColumnChart
          caption="Payments collected per month"
          data={data.map((m) => ({
            key: m.month,
            label: m.label,
            value: m.revenue,
            display: m.revenue > 0 ? formatMoney(m.revenue, { compact: m.revenue >= 100_000 }) : '—',
          }))}
        />
      </ReportCard>

      <ReportCard title="Monthly breakdown" flush>
        <div className="hidden md:block">
          <Table caption="Monthly revenue metrics">
            <THead>
              <TR>
                <TH>Month</TH>
                <TH align="right">Revenue</TH>
                <TH align="right">RevPAR</TH>
                <TH align="right">ADR</TH>
                <TH align="right">Occupancy</TH>
                <TH align="right">Yield</TH>
              </TR>
            </THead>
            <TBody>
              {[...data].reverse().map((m) => (
                <TR key={m.month}>
                  <TD className="font-medium">{m.label}</TD>
                  <TD align="right"><Money value={m.revenue} /></TD>
                  <TD align="right" muted><Money value={m.revpar} /></TD>
                  <TD align="right" muted><Money value={m.adr} /></TD>
                  <TD align="right">
                    <span className="inline-flex items-center justify-end gap-2">
                      <InlineBar pct={m.occupancyPct} className="w-16" />
                      <span className="w-10 text-text-secondary">{m.occupancyPct}%</span>
                    </span>
                  </TD>
                  <TD align="right"><Badge tone={yieldTone(m.yieldPct)}>{m.yieldPct}%</Badge></TD>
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
                title={m.label}
                subtitle={<>RevPAR {formatMoney(m.revpar)} · ADR {formatMoney(m.adr)} · {m.occupancyPct}% full</>}
                trailing={<Money value={m.revenue} />}
                meta={<Badge tone={yieldTone(m.yieldPct)}>Yield {m.yieldPct}%</Badge>}
              />
            ))}
          </ListGroup>
        </div>
      </ReportCard>

      <section aria-labelledby="yield-tips" className="flex flex-col gap-3">
        <h2 id="yield-tips" className="text-base font-semibold text-text-primary">Ways to improve yield</h2>
        {latest.occupancyPct < 70 && (
          <Alert tone="warning" title="Low occupancy: consider promotional pricing">
            Your occupancy is {latest.occupancyPct}%. A short-term discount or early-bird rate could fill empty rooms and improve RevPAR.
          </Alert>
        )}
        {latest.occupancyPct >= 90 && (
          <Alert tone="info" title="High occupancy: room to raise rates">
            You&apos;re at {latest.occupancyPct}% occupancy. A modest rate increase on your most popular room categories could improve ADR without losing many bookings.
          </Alert>
        )}
        {latest.yieldPct < 30 && (
          <Alert tone="danger" role="status" title="Yield is below 30%: review your base rates">
            Your actual revenue is well below your maximum potential. Check that base rates are set correctly in room categories.
          </Alert>
        )}
        {latest.adr > 0 && latest.revpar > 0 && latest.occupancyPct >= 70 && latest.yieldPct >= 50 && (
          <Alert tone="success" title="Performance looks healthy">
            RevPAR of {formatMoney(latest.revpar)} with {latest.occupancyPct}% occupancy and {latest.yieldPct}% yield is solid. Track it week by week to spot seasonal patterns.
          </Alert>
        )}
        {data.every((m) => m.revenue === 0) && (
          <Alert tone="neutral" title="No payments recorded yet">
            These numbers fill in once booking payments are marked as paid.
          </Alert>
        )}
      </section>

      <details className="group rounded-lg border border-border bg-surface-raised px-4 py-3 text-[13px] text-text-secondary sm:px-5">
        <summary className="cursor-pointer list-none font-medium text-text-primary [&::-webkit-details-marker]:hidden">
          How these are calculated
        </summary>
        <dl className="mt-3 grid gap-1.5">
          <div><dt className="inline font-medium text-text-primary">RevPAR</dt> <dd className="inline">= revenue ÷ (total rooms × days in month)</dd></div>
          <div><dt className="inline font-medium text-text-primary">ADR</dt> <dd className="inline">= revenue ÷ booked room-nights</dd></div>
          <div><dt className="inline font-medium text-text-primary">Occupancy</dt> <dd className="inline">= booked room-nights ÷ available room-nights</dd></div>
          <div><dt className="inline font-medium text-text-primary">Yield</dt> <dd className="inline">= RevPAR ÷ top nightly rate: how close you are to the most you could earn</dd></div>
          <p className="mt-1 text-text-tertiary">Weekly, monthly and semester rates are converted to a per-night equivalent.</p>
        </dl>
      </details>
    </div>
  )
}
