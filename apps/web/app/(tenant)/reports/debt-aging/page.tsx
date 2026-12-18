import type { Metadata } from 'next'
import { CheckCircle2 } from 'lucide-react'
import { getServerTenantId } from '@/lib/auth/tenant'
import { PageHeader } from '@/components/ui/page-header'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/feedback'
import { Table, THead, TBody, TFoot, TR, TH, TD, RowLink } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { EMPTY, REPORTS_CRUMB, ReportCard } from '@/components/reports/report-ui'
import { notFound } from 'next/navigation'
import { getBookingAgingRows } from '@/lib/data/booking-finance'

export const metadata: Metadata = { title: 'Debt aging' }

const BUCKETS = [
  { label: '0–30 days',  min: 0,  max: 30 },
  { label: '31–60 days', min: 31, max: 60 },
  { label: '61–90 days', min: 61, max: 90 },
  { label: 'Over 90 days', min: 91, max: 9999 },
]

export default async function DebtAgingPage() {
  const tenantId = await getServerTenantId()
  if (!tenantId) notFound()

  const today = new Date().toISOString().slice(0, 10)
  const aging = await getBookingAgingRows(tenantId)

  const rows = aging.filter((b) => (
    ['confirmed', 'checked_in'].includes(b.booking_status)
    && b.check_in_date < today
  )).map((b) => {
    const occupant = b.occupant_id ? {
      first_name: b.first_name,
      last_name: b.last_name,
      phone: b.phone,
      email: b.email,
      student_id: b.student_id,
    } : null
    const room = b.room_number ? { room_number: b.room_number, block: b.block } : null
    const daysOverdue = Math.floor((Date.now() - new Date(b.check_in_date).getTime()) / 86_400_000)
    return {
      ...b,
      final_amount: b.invoice_total,
      paid_amount: b.invoice_received,
      occupant,
      room,
      balance: b.outstanding,
      daysOverdue,
    }
  })

  // Bucket totals
  const bucketData = BUCKETS.map((bucket) => {
    const items = rows.filter(r => r.daysOverdue >= bucket.min && r.daysOverdue <= bucket.max)
    const total = items.reduce((s, r) => s + r.balance, 0)
    return { ...bucket, items, total, count: items.length }
  })

  const grandTotal = rows.reduce((s, r) => s + r.balance, 0)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        className="mb-0"
        breadcrumbs={[REPORTS_CRUMB, { label: 'Debt aging' }]}
        title="Debt aging"
        description="Overdue balances, grouped by how long ago the guest checked in."
      />

      {/* Overdue spans the strip; the four age buckets sit below it, so no grid cell is ever empty. */}
      <StatStrip columns={4}>
        <Stat
          className="col-span-full"
          label="Overdue now"
          info="Overdue now: unpaid balances on bookings whose check-in date has passed. Same figure on Reports, Debt aging and Intelligence."
          value={<Money value={grandTotal} tone={grandTotal === 0 ? 'muted' : 'default'} />}
          tone={grandTotal > 0 ? 'danger' : 'default'}
          hint={`${rows.length} booking${rows.length !== 1 ? 's' : ''}`}
        />
        {bucketData.map((b) => (
          <Stat
            key={b.label}
            label={b.label}
            value={<Money value={b.total} tone={b.total === 0 ? 'muted' : 'default'} />}
            hint={b.count === 0 ? 'None' : `${b.count} booking${b.count !== 1 ? 's' : ''}`}
          />
        ))}
      </StatStrip>

      {rows.length === 0 ? (
        <Card>
          <EmptyState icon={<CheckCircle2 />} title="No overdue balances" description="Every guest past check-in is paid up." />
        </Card>
      ) : (
        <ReportCard title="Overdue by age" description="Grouped by days since check-in" flush>
          {/* One table, shared column widths, a header row per age group */}
          <div className="hidden md:block">
            <Table caption="Overdue balances by age" className="table-fixed" stack={false}>
              <colgroup>
                <col />
                <col className="w-[16%]" />
                <col className="hidden w-[16%] lg:table-column" />
                <col className="w-[13%]" />
                <col className="w-[13%]" />
                <col className="w-[13%]" />
              </colgroup>
              <THead>
                <TR>
                  <TH>Guest</TH>
                  <TH>Room</TH>
                  <TH className="hidden lg:table-cell">Phone</TH>
                  <TH align="right">Billed</TH>
                  <TH align="right">Paid</TH>
                  <TH align="right">Balance</TH>
                </TR>
              </THead>
              {bucketData.filter((b) => b.count > 0).map((bucket) => (
                <TBody key={bucket.label} className="[&_tr:last-child]:border-b">
                  <tr className="border-b border-border-muted bg-surface-raised">
                    <th scope="colgroup" colSpan={3} className="h-9 pl-4 pr-3 text-left text-[13px] font-semibold text-text-primary sm:pl-5 lg:hidden">
                      {bucket.label} <span className="font-normal text-text-tertiary">· {bucket.count}</span>
                    </th>
                    <th scope="colgroup" colSpan={4} className="hidden h-9 pl-4 pr-3 text-left text-[13px] font-semibold text-text-primary sm:pl-5 lg:table-cell">
                      {bucket.label} <span className="font-normal text-text-tertiary">· {bucket.count} booking{bucket.count !== 1 ? 's' : ''}</span>
                    </th>
                    <td colSpan={2} className="num h-9 px-3 pr-5 text-right text-[13px] font-semibold text-text-primary">
                      <span className="sr-only">Subtotal </span>
                      <Money value={bucket.total} className={bucket.min > 90 ? 'text-danger' : undefined} />
                    </td>
                  </tr>
                  {bucket.items.map((b) => (
                    <TR key={b.id} href={`/bookings/${b.id}`}>
                      <TD className="truncate">
                        <RowLink href={`/bookings/${b.id}`}>{b.occupant?.first_name} {b.occupant?.last_name}</RowLink>
                        <span className="ml-2 text-xs text-text-tertiary">{b.daysOverdue} days</span>
                      </TD>
                      <TD muted className="truncate">{b.room?.room_number ?? EMPTY}</TD>
                      <TD muted className="hidden truncate lg:table-cell">{b.occupant?.phone ?? EMPTY}</TD>
                      <TD align="right" muted><Money value={b.final_amount} /></TD>
                      <TD align="right" muted><Money value={b.paid_amount} tone={Number(b.paid_amount) === 0 ? 'muted' : 'default'} /></TD>
                      <TD align="right" className="font-medium"><Money value={b.balance} /></TD>
                    </TR>
                  ))}
                </TBody>
              ))}
              <TFoot>
                <TR>
                  <TD colSpan={3} className="lg:hidden">Total overdue now</TD>
                  <TD colSpan={4} className="hidden pl-4 sm:pl-5 lg:table-cell">Total overdue now</TD>
                  <TD colSpan={2} align="right"><Money value={grandTotal} className="text-danger" /></TD>
                </TR>
              </TFoot>
            </Table>
          </div>

          <div className="md:hidden">
            {bucketData.filter((b) => b.count > 0).map((bucket) => (
              <section key={bucket.label} aria-label={bucket.label}>
                <div className="flex items-baseline justify-between border-b border-border-muted bg-surface-raised py-2 pl-4 pr-11 text-[13px] font-semibold text-text-primary">
                  <span>{bucket.label} <span className="font-normal text-text-tertiary">· {bucket.count}</span></span>
                  <Money value={bucket.total} className={bucket.min > 90 ? 'text-danger' : undefined} />
                </div>
                <ListGroup inset={false} className="[&>ul]:border-0">
                  {bucket.items.map((b) => (
                    <ListRow
                      key={b.id}
                      href={`/bookings/${b.id}`}
                      title={`${b.occupant?.first_name ?? ''} ${b.occupant?.last_name ?? ''}`}
                      subtitle={`Room ${b.room?.room_number ?? EMPTY} · ${b.daysOverdue} days in`}
                      trailing={<Money value={b.balance} />}
                    />
                  ))}
                </ListGroup>
              </section>
            ))}
            {/* pr-11 lines totals up with row amounts, which sit left of each row's chevron. */}
            <div className="flex items-center justify-between border-t border-border py-3 pl-4 pr-11 text-sm font-semibold">
              <span>Total overdue now</span>
              <Money value={grandTotal} className="text-danger" />
            </div>
          </div>
        </ReportCard>
      )}
    </div>
  )
}
