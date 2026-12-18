import type { Metadata } from 'next'
import { Lock } from 'lucide-react'

import { getAccountingPeriods } from '@/lib/data/periods'
import { getPnL } from '@/lib/data/accounting'
import { formatDate, formatMoney } from '@/lib/format'
import { ClosePeriodActions } from '@/components/accounting/close-period-actions'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { Money } from '@/components/ui/money'
import { StatusBadge } from '@/components/ui/badge'

export const metadata: Metadata = { title: 'Close month' }

function buildLast12Months(): { year: number; month: number }[] {
  const now = new Date()
  const out: { year: number; month: number }[] = []
  for (let i = 1; i <= 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    out.push({ year: d.getFullYear(), month: d.getMonth() + 1 })
  }
  return out
}

export default async function PeriodClosePage() {
  const periods = await getAccountingPeriods(24)

  const periodByKey = new Map(periods.map((p) => [`${p.year}-${p.month}`, p]))
  const months = buildLast12Months()

  // Compute on-the-fly P&L for each open prior month so the operator can see
  // what they're closing without leaving the page
  const proposals = await Promise.all(
    months.map(async (m) => {
      const closed = periodByKey.get(`${m.year}-${m.month}`)
      if (closed?.status === 'closed') {
        return {
          year:  m.year,
          month: m.month,
          monthLabel: formatDate(new Date(Date.UTC(m.year, m.month - 1, 1)), 'month'),
          status: 'closed' as const,
          revenue: closed.revenue_total ?? 0,
          expense: closed.expense_total ?? 0,
          netProfit: closed.net_profit ?? 0,
          closedAt: closed.closed_at,
        }
      }
      const mm = String(m.month).padStart(2, '0')
      const dayMax = new Date(m.year, m.month, 0).getDate()
      const pnl = await getPnL(`${m.year}-${mm}-01`, `${m.year}-${mm}-${String(dayMax).padStart(2, '0')}`)
      return {
        year:  m.year,
        month: m.month,
        monthLabel: formatDate(new Date(Date.UTC(m.year, m.month - 1, 1)), 'month'),
        status: 'open' as const,
        revenue: pnl.totalRevenue,
        expense: pnl.totalExpenses,
        netProfit: pnl.netProfit,
        closedAt: null,
      }
    })
  )

  // Months must be closed in order, so only the oldest open month gets the primary button.
  const nextToClose = [...proposals].reverse().find((p) => p.status === 'open')
  const isNext = (p: (typeof proposals)[number]) => nextToClose != null && p.year === nextToClose.year && p.month === nextToClose.month
  const openCount = proposals.filter((p) => p.status === 'open').length

  return (
    <div className="flex flex-col gap-6">
      <PageHeader className="mb-0"
        title="Close month"
        description="Closing a month moves its profit to retained earnings and locks it, so the figures can’t change."
        meta={openCount > 0 ? <span className="text-[13px] text-text-tertiary">{openCount} open</span> : undefined}
      />

      <Card className="hidden overflow-hidden md:block">
        <Table caption="Months and their status">
          <THead>
            <TR>
              <TH>Month</TH>
              <TH>Status</TH>
              <TH align="right">Revenue</TH>
              <TH align="right">Expenses</TH>
              <TH align="right">Net profit</TH>
              <TH><span className="sr-only">Actions</span></TH>
            </TR>
          </THead>
          <TBody>
            {proposals.map((p) => (
              <TR key={`${p.year}-${p.month}`} selected={isNext(p)}>
                <TD>
                  <span className="block font-medium">{p.monthLabel}</span>
                  {p.closedAt && <span className="block text-[13px] text-text-tertiary">Closed {formatDate(p.closedAt)}</span>}
                  {isNext(p) && <span className="block text-[13px] text-text-tertiary">Next to close</span>}
                </TD>
                <TD><StatusBadge status={p.status} domain="period" /></TD>
                <TD align="right">{p.revenue > 0 ? <Money value={p.revenue} /> : <span className="text-text-tertiary">—</span>}</TD>
                <TD align="right" muted>{p.expense > 0 ? <Money value={p.expense} /> : <span className="text-text-tertiary">—</span>}</TD>
                <TD align="right" className="font-medium">{p.netProfit === 0 ? <span className="text-text-tertiary">—</span> : <Money value={p.netProfit} tone="auto" />}</TD>
                <TD actions>
                  <ClosePeriodActions year={p.year} month={p.month} status={p.status} primary={isNext(p)} />
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>

      <div className="md:hidden">
        <ListGroup>
          {proposals.map((p) => (
            <ListRow
              key={`${p.year}-${p.month}`}
              leading={p.status === 'closed' ? <Lock aria-label="Closed" /> : undefined}
              title={p.monthLabel}
              subtitle={
                p.status === 'closed'
                  ? `Closed${p.closedAt ? ` ${formatDate(p.closedAt)}` : ''} · net ${formatMoney(p.netProfit)}`
                  : `Open · net ${formatMoney(p.netProfit)}`
              }
              control={<ClosePeriodActions year={p.year} month={p.month} status={p.status} primary={isNext(p)} />}
            />
          ))}
        </ListGroup>
      </div>

      <Card>
        <CardHeader>
          <CardTitle as="h2">Before you close a month</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-text-secondary marker:text-text-tertiary">
            <li>Reconcile the bank up to the last day of the month.</li>
            <li>Post depreciation for the month.</li>
            <li>Make sure every bill, payroll run and refund for the month is recorded.</li>
          </ul>
          <p className="mt-3 text-[13px] text-text-tertiary">
            A closed month can’t take new journal entries. Reopening removes the closing entry; leave that to your accountant.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
