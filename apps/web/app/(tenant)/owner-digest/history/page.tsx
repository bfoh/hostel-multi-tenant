import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { CalendarDays } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { resolveMobileContext } from '@/lib/auth/mobile-context'
import { listDailyReports, getTenantToday } from '@/lib/reports/daily'
import { PageHeader } from '@/components/ui/page-header'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Money } from '@/components/ui/money'
import { Table, THead, TBody, TR, TH, TD, RowLink } from '@/components/ui/table'
import { ComboChart } from '@/components/ui/chart'
import { ReportCard } from '@/components/reports/report-ui'
import { formatDate, formatMoney } from '@/lib/format'

export const metadata: Metadata = { title: 'Past digests' }
export const dynamic = 'force-dynamic'

const HISTORY_DAYS = 90

export default async function OwnerDigestHistoryPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const ctx = await resolveMobileContext(user.id)
  if (ctx.role !== 'owner' || !ctx.tenantId) redirect('/login')
  const tenantId: string = ctx.tenantId

  const today    = await getTenantToday(tenantId)
  const startIso = isoMinus(today, HISTORY_DAYS)
  const rows     = await listDailyReports(tenantId, startIso, today)

  // Oldest first for the trend line, newest first for the list.
  const ascending = [...rows].sort((a, b) => (a.report_date < b.report_date ? -1 : 1))
  const sorted = [...ascending].reverse()

  // Group by month: "December 2026", newest first, each with its own total.
  const months: { key: string; label: string; total: number; rows: typeof sorted }[] = []
  for (const r of sorted) {
    const key = r.report_date.slice(0, 7)
    let m = months.find((x) => x.key === key)
    if (!m) {
      m = { key, label: formatLongMonth(r.report_date), total: 0, rows: [] }
      months.push(m)
    }
    m.rows.push(r)
    m.total += Number(r.revenue_total)
  }

  const trend = ascending.map((r) => ({ label: formatDate(r.report_date, 'dayMonth'), earned: Number(r.revenue_total) }))

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        className="mb-0"
        breadcrumbs={[{ label: 'Owner digest', href: '/owner-digest' }, { label: 'Past digests' }]}
        title="Past digests"
        description={`The last ${HISTORY_DAYS} days, newest first. Earned (all sales) is bookings plus food, shop and walk-in sales that day.`}
      />

      {sorted.length === 0 ? (
        <Card>
          <EmptyState icon={<CalendarDays />} title="No past digests yet" description="A digest is saved at the end of each day. They’ll appear here." />
        </Card>
      ) : (
        <>
          <ReportCard
            title="Earned (all sales), day by day"
            description={`${formatDate(ascending[0].report_date)} to ${formatDate(ascending[ascending.length - 1].report_date)}`}
          >
            <ComboChart
              data={trend}
              series={[{ key: 'earned', label: 'Earned (all sales)', kind: 'area', tone: 1 }]}
              format="money"
              legend={false}
              height={120}
              caption={`Earned (all sales) each day over the last ${HISTORY_DAYS} days`}
            />
          </ReportCard>

          <ReportCard title="Every day" flush>
            {/* Three short columns fit a phone, so rows stay as rows. */}
            <Table caption="Past digests by day" stack={false}>
              <THead>
                <TR>
                  <TH>Day</TH>
                  {/* Fixed widths keep the two number columns together on the right. */}
                  <TH align="right" className="w-28 sm:w-36">Occupied</TH>
                  <TH align="right" className="w-36 sm:w-48">Earned (all sales)</TH>
                </TR>
              </THead>
              {months.map((m) => (
                <TBody key={m.key}>
                  {/* Month header stays in view while its days scroll past. */}
                  <tr className="sticky top-0 z-[1] bg-surface-raised">
                    <th scope="colgroup" colSpan={2} className="border-y border-border-muted py-2 pl-4 text-left text-[13px] font-semibold text-text-primary sm:pl-5">
                      {m.label}
                      <span className="font-normal text-text-tertiary"> · {m.rows.length} day{m.rows.length === 1 ? '' : 's'}</span>
                    </th>
                    <td className="border-y border-border-muted py-2 pr-4 text-right text-[13px] font-semibold text-text-primary sm:pr-5">
                      <span className="sr-only">Month total </span>
                      <span className="num">{formatMoney(m.total)}</span>
                    </td>
                  </tr>
                  {m.rows.map((r) => (
                    <TR key={r.report_date} href={`/owner-digest/${r.report_date}`}>
                      <TD>
                        <RowLink href={`/owner-digest/${r.report_date}`}>{formatDate(r.report_date, 'weekday')}</RowLink>
                      </TD>
                      <TD align="right" muted label="Occupied">{Math.round(Number(r.occupancy_pct))}%</TD>
                      <TD align="right" label="Earned (all sales)"><Money value={r.revenue_total} /></TD>
                    </TR>
                  ))}
                </TBody>
              ))}
            </Table>
          </ReportCard>
        </>
      )}
    </div>
  )
}

function formatLongMonth(iso: string): string {
  const [y, mo] = iso.split('-').map(Number)
  const name = new Date(Date.UTC(y, mo - 1, 15)).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' })
  return `${name} ${y}`
}

function isoMinus(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() - days)
  return d.toISOString().slice(0, 10)
}
