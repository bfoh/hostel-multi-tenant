import type { Metadata } from 'next'
import Link from 'next/link'
import { Download, SlidersHorizontal } from 'lucide-react'
import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { getBookingRevenueReport } from '@/lib/data/booking-finance'
import { formatDate, formatDateRange, formatNumber } from '@/lib/format'
import { getStatus } from '@/lib/status'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { NativeSelect } from '@/components/ui/input'
import { DateRangePicker } from '@/components/ui/date-picker'
import { Money } from '@/components/ui/money'
import { EmptyState } from '@/components/ui/feedback'
import { Table, THead, TBody, TFoot, TR, TH, TD } from '@/components/ui/table'
import { EMPTY, InlineBar, REPORTS_CRUMB, ReportCard } from '@/components/reports/report-ui'

export const metadata: Metadata = { title: 'Custom report' }

const SOURCE_LABEL: Record<string, string> = {
  walk_in: 'Walk-in', phone: 'Phone', website: 'Website', widget: 'Booking widget',
  voice_ai: 'Voice AI', referral: 'Referral', direct: 'Direct',
}

// ── Report config ─────────────────────────────────────────────────────────

const METRICS = [
  { value: 'revenue',   label: 'Earned from bookings' },
  { value: 'bookings',  label: 'Number of bookings' },
  { value: 'occupancy', label: 'Room-nights booked' },
] as const

const GROUP_BY_OPTIONS: Record<string, { label: string; groups: { value: string; label: string }[] }> = {
  revenue: {
    label: 'Group by',
    groups: [
      { value: 'day',            label: 'Day' },
      { value: 'week',           label: 'Week' },
      { value: 'month',          label: 'Month' },
      { value: 'payment_method', label: 'Payment method' },
      { value: 'room_category',  label: 'Room category' },
    ],
  },
  bookings: {
    label: 'Group by',
    groups: [
      { value: 'day',            label: 'Day' },
      { value: 'week',           label: 'Week' },
      { value: 'month',          label: 'Month' },
      { value: 'status',         label: 'Status' },
      { value: 'source',         label: 'Booking source' },
      { value: 'room_category',  label: 'Room category' },
    ],
  },
  occupancy: {
    label: 'Group by',
    groups: [
      { value: 'month',          label: 'Month' },
      { value: 'week',           label: 'Week' },
      { value: 'room_category',  label: 'Room category' },
    ],
  },
}

// ── Date helpers ──────────────────────────────────────────────────────────

function truncDate(iso: string, groupBy: string): string {
  const d = new Date(iso)
  if (groupBy === 'day') return d.toISOString().slice(0, 10)
  if (groupBy === 'week') {
    const day   = d.getDay()
    const diff  = d.getDate() - day + (day === 0 ? -6 : 1)
    const mon   = new Date(d.setDate(diff))
    // Grouping key is the Monday the week starts on.
    return 'Week of ' + formatDate(mon, 'dayMonth')
  }
  if (groupBy === 'month') return formatDate(d, 'month')
  return iso
}

// ── Data fetching + aggregation ───────────────────────────────────────────

interface Row { label: string; count: number; amount?: number }

async function runReport(
  tenantId: string,
  metric: string,
  from: string,
  to: string,
  groupBy: string,
): Promise<Row[]> {
  const supabase = createAdminClient()

  if (metric === 'revenue') {
    return getBookingRevenueReport(tenantId, from, to, groupBy)
  }

  if (metric === 'bookings') {
    const { data } = await supabase
      .from('bookings')
      .select('id, status, source, created_at, check_in_date, room_categories(name)')
      .eq('tenant_id', tenantId)
      .gte('created_at', from + 'T00:00:00Z')
      .lte('created_at', to   + 'T23:59:59Z')
      .order('created_at')

    const map = new Map<string, number>()
    for (const b of data ?? []) {
      let label: string
      if (groupBy === 'status') label = b.status ?? 'Unknown'
      else if (groupBy === 'source') label = b.source ?? 'direct'
      else if (groupBy === 'room_category') label = (b.room_categories as any)?.name ?? 'Unknown'
      else label = truncDate(b.created_at, groupBy)

      map.set(label, (map.get(label) ?? 0) + 1)
    }

    return Array.from(map.entries()).map(([label, count]) => ({ label, count }))
  }

  if (metric === 'occupancy') {
    // Count room-nights booked (check_in ≤ to AND check_out ≥ from)
    const { data: bookings } = await supabase
      .from('bookings')
      .select('check_in_date, check_out_date, room_categories(name)')
      .eq('tenant_id', tenantId)
      .in('status', ['confirmed', 'checked_in', 'checked_out'])
      .lte('check_in_date', to)
      .not('check_out_date', 'is', null)

    const { data: rooms } = await supabase
      .from('rooms')
      .select('id, category_id, room_categories(name)')
      .eq('tenant_id', tenantId)

    const totalRooms = rooms?.length ?? 1

    const map = new Map<string, { nights: number; capacity: number }>()

    for (const b of bookings ?? []) {
      if (!b.check_out_date) continue
      const start = new Date(Math.max(new Date(b.check_in_date).getTime(),  new Date(from).getTime()))
      const end   = new Date(Math.min(new Date(b.check_out_date).getTime(), new Date(to + 'T23:59:59').getTime()))

      let cur = new Date(start)
      while (cur < end) {
        const key = groupBy === 'room_category'
          ? ((b.room_categories as any)?.name ?? 'Unknown')
          : truncDate(cur.toISOString(), groupBy)

        const existing = map.get(key) ?? { nights: 0, capacity: 0 }
        map.set(key, { nights: existing.nights + 1, capacity: totalRooms })
        cur.setDate(cur.getDate() + 1)
      }
    }

    return Array.from(map.entries()).map(([label, v]) => ({
      label,
      count: v.nights,
      amount: totalRooms > 0 ? Math.round((v.nights / totalRooms) * 100) : 0,
    }))
  }

  return []
}

// ── Page ──────────────────────────────────────────────────────────────────

export default async function CustomReportPage({
  searchParams,
}: {
  searchParams: Promise<{
    metric?:  string
    from?:    string
    to?:      string
    groupby?: string
  }>
}) {
  const params = await searchParams
  const metric  = METRICS.find(m => m.value === params.metric)?.value ?? 'revenue'
  const today   = new Date().toISOString().split('T')[0]
  const firstOfMonth = today.slice(0, 8) + '01'
  const from    = params.from    ?? firstOfMonth
  const to      = params.to      ?? today
  const groups  = GROUP_BY_OPTIONS[metric].groups
  const groupBy = groups.find(g => g.value === params.groupby)?.value ?? groups[0].value

  const headersList = await headers()
  const tenantId    = headersList.get('x-tenant-id') ?? ''

  const rows = tenantId ? await runReport(tenantId, metric, from, to, groupBy) : []

  // Totals
  const totalCount  = rows.reduce((s, r) => s + r.count, 0)
  const totalAmount = rows.reduce((s, r) => s + (r.amount ?? 0), 0)
  const hasAmount   = rows.some(r => r.amount !== undefined)

  const isOccupancy = metric === 'occupancy'
  const amountLabel = isOccupancy ? 'Occupancy' : 'Earned'
  const countLabel = metric === 'bookings' ? 'Bookings' : metric === 'occupancy' ? 'Room-nights' : 'Entries'
  const rowLabel = (label: string) =>
    groupBy === 'status' ? getStatus(label).label
      : groupBy === 'source' ? (SOURCE_LABEL[label] ?? label)
      : groupBy === 'day' && /^\d{4}-\d{2}-\d{2}$/.test(label) ? formatDate(label, 'weekday')
      : label
  // No choices in the address yet means the person hasn't pressed Run report.
  const hasRun = Boolean(params.metric || params.groupby || params.from || params.to)
  const metricLabel = METRICS.find((m) => m.value === metric)?.label
  const groupLabel = groups.find((g) => g.value === groupBy)?.label ?? groupBy

  return (
    // Same width as Data export and Scheduled reports.
    <div className="flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        className="mb-0"
        breadcrumbs={[REPORTS_CRUMB, { label: 'Custom report' }]}
        title="Custom report"
        description="Choose what to measure, the dates and how to group it, then run the report."
      />

      <Card>
        <form method="get" className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-end">
          <div className="grid flex-1 gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,1fr)]">
            <Field label="Measure">
              <NativeSelect name="metric" defaultValue={metric}>
                {METRICS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Dates" className="sm:col-span-2 lg:col-span-1">
              <DateRangePicker nameFrom="from" nameTo="to" defaultValue={{ from, to }} max={today} />
            </Field>
            <Field label={GROUP_BY_OPTIONS[metric].label}>
              <NativeSelect name="groupby" defaultValue={groupBy}>
                {groups.map((g) => (
                  <option key={g.value} value={g.value}>{g.label}</option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <Button type="submit" className="lg:mb-px lg:w-auto">Run report</Button>
        </form>
      </Card>

      {rows.length === 0 ? (
        <Card>
          {hasRun ? (
            <EmptyState
              icon={<SlidersHorizontal />}
              title="Nothing to show for these dates"
              description="Try other dates, another measure or a different grouping."
            />
          ) : (
            <EmptyState
              icon={<SlidersHorizontal />}
              title="Run a report to see results"
              description="Results show here as a table, ready to download as a CSV file."
            />
          )}
        </Card>
      ) : (
        <ReportCard
          title={`${metricLabel}, by ${groupLabel.toLowerCase()}`}
          description={`${formatDateRange(from, to)} · ${rows.length} row${rows.length !== 1 ? 's' : ''}`}
          actions={
            // Export appears with the results it exports, after Run report.
            <Button variant="secondary" size="sm" asChild>
              <Link href={`/reports/custom/export?metric=${metric}&from=${from}&to=${to}&groupby=${groupBy}`}>
                <Download aria-hidden="true" />
                Export CSV
              </Link>
            </Button>
          }
          flush
        >
          <Table caption={`${metricLabel} by ${groupLabel.toLowerCase()}`}>
            <THead>
              <TR>
                <TH>{groupLabel}</TH>
                <TH align="right">{countLabel}</TH>
                {hasAmount && <TH align="right">{amountLabel}</TH>}
                <TH align="right">Share of total</TH>
              </TR>
            </THead>
            <TBody>
              {rows.map((row, i) => {
                const pct = totalCount > 0 ? (row.count / totalCount) * 100 : 0
                return (
                  <TR key={i}>
                    <TD className="font-medium">{rowLabel(row.label)}</TD>
                    <TD align="right" label={countLabel}>{formatNumber(row.count)}</TD>
                    {hasAmount && (
                      <TD align="right" className="font-medium" label={amountLabel}>
                        {isOccupancy ? `${row.amount}%` : <Money value={row.amount ?? 0} />}
                      </TD>
                    )}
                    <TD align="right" label="Share of total">
                      <span className="inline-flex items-center justify-end gap-2">
                        <InlineBar pct={pct} className="hidden w-16 sm:block" />
                        <span className="num w-12 text-right text-text-secondary">{pct.toFixed(1)}%</span>
                      </span>
                    </TD>
                  </TR>
                )
              })}
            </TBody>
            <TFoot>
              <TR>
                <TD>Total</TD>
                <TD align="right" label={countLabel}>{formatNumber(totalCount)}</TD>
                {hasAmount && (
                  <TD align="right" label={amountLabel}>{isOccupancy ? EMPTY : <Money value={totalAmount} />}</TD>
                )}
                <TD align="right" muted label="Share of total">100%</TD>
              </TR>
            </TFoot>
          </Table>
        </ReportCard>
      )}
    </div>
  )
}
