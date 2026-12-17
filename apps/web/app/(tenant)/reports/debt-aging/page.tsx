import type { Metadata } from 'next'
import { CheckCircle2 } from 'lucide-react'
import { getServerTenantId } from '@/lib/auth/tenant'
import { formatDate } from '@/lib/format'
import { PageHeader } from '@/components/ui/page-header'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/feedback'
import { Table, THead, TBody, TFoot, TR, TH, TD, RowLink } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { REPORTS_CRUMB, ReportCard } from '@/components/reports/report-ui'
import { notFound } from 'next/navigation'
import { getBookingAgingRows } from '@/lib/data/booking-finance'

export const metadata: Metadata = { title: 'Debt Aging Report' }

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
        description="Outstanding balances grouped by how long they’ve been overdue."
      />

      <StatStrip columns={5}>
        <Stat
          className="col-span-full md:col-span-1"
          label="Total outstanding"
          value={<Money value={grandTotal} />}
          tone={grandTotal > 0 ? 'danger' : 'default'}
          hint={`${rows.length} overdue booking${rows.length !== 1 ? 's' : ''}`}
        />
        {bucketData.map((b) => (
          <Stat
            key={b.label}
            label={b.label}
            value={<Money value={b.total} />}
            hint={`${b.count} booking${b.count !== 1 ? 's' : ''}`}
          />
        ))}
      </StatStrip>

      {rows.length === 0 && (
        <Card>
          <EmptyState icon={<CheckCircle2 />} title="No overdue balances" description="All active occupants are up to date." />
        </Card>
      )}

      {bucketData.filter((b) => b.count > 0).map((bucket) => (
        <ReportCard
          key={bucket.label}
          title={bucket.label}
          description={`${bucket.count} booking${bucket.count !== 1 ? 's' : ''}`}
          actions={<Money value={bucket.total} className="text-[15px] font-semibold text-danger" />}
          flush
        >
          <div className="hidden md:block">
            <Table caption={`Overdue ${bucket.label}`}>
              <THead>
                <TR>
                  <TH>Occupant</TH>
                  <TH>Room</TH>
                  <TH className="hidden lg:table-cell">Phone</TH>
                  <TH align="right">Days</TH>
                  <TH align="right">Billed</TH>
                  <TH align="right">Paid</TH>
                  <TH align="right">Balance</TH>
                </TR>
              </THead>
              <TBody>
                {bucket.items.map((b) => (
                  <TR key={b.id} href={`/bookings/${b.id}`}>
                    <TD>
                      <RowLink href={`/bookings/${b.id}`}>{b.occupant?.first_name} {b.occupant?.last_name}</RowLink>
                      {b.occupant?.student_id && <p className="text-xs text-text-tertiary">{b.occupant.student_id}</p>}
                    </TD>
                    <TD muted>Room {b.room?.room_number}{b.room?.block ? ` · ${b.room.block}` : ''}</TD>
                    <TD muted className="hidden lg:table-cell">{b.occupant?.phone ?? '—'}</TD>
                    <TD align="right"><Badge tone={b.daysOverdue > 30 ? 'danger' : 'warning'}>{b.daysOverdue} days</Badge></TD>
                    <TD align="right" muted><Money value={b.final_amount} /></TD>
                    <TD align="right" muted><Money value={b.paid_amount} /></TD>
                    <TD align="right" className="font-semibold"><Money value={b.balance} className="text-danger" /></TD>
                  </TR>
                ))}
              </TBody>
              <TFoot>
                <TR>
                  <TD colSpan={6} className="text-right">Total</TD>
                  <TD align="right"><Money value={bucket.total} className="text-danger" /></TD>
                </TR>
              </TFoot>
            </Table>
          </div>
          <div className="md:hidden">
            <ListGroup inset={false} className="[&>ul]:border-0">
              {bucket.items.map((b) => (
                <ListRow
                  key={b.id}
                  href={`/bookings/${b.id}`}
                  title={`${b.occupant?.first_name ?? ''} ${b.occupant?.last_name ?? ''}`}
                  subtitle={`Room ${b.room?.room_number ?? '—'} · since ${formatDate(b.check_in_date, "dayMonth")}`}
                  trailing={<Money value={b.balance} className="text-danger" />}
                  meta={<Badge tone={b.daysOverdue > 30 ? 'danger' : 'warning'}>{b.daysOverdue} days</Badge>}
                />
              ))}
            </ListGroup>
          </div>
        </ReportCard>
      ))}
    </div>
  )
}
