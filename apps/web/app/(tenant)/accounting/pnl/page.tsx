import type { Metadata } from 'next'

import { getPnL } from '@/lib/data/accounting'
import { formatDateRange, formatPercent, toISODate } from '@/lib/format'
import { PeriodPicker } from '@/components/accounting/period-picker'
import { ExportCsvButton } from '@/components/accounting/export-csv-button'
import {
  Statement, StatementSection, StatementLine, StatementSubtotal, StatementTotal, StatementEmpty,
} from '@/components/accounting/statement'
import { PageHeader } from '@/components/ui/page-header'
import { StatStrip, Stat } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { Card } from '@/components/ui/card'

export const metadata: Metadata = { title: 'Profit and loss' }

export default async function PnLPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>
}) {
  const { from, to } = await searchParams
  // Accra calendar day: local year/month mixed with a UTC day could pair
  // 1 Jan with 31 Dec on a server ahead of UTC.
  const today    = toISODate(new Date())
  const dateFrom = from ?? `${today.slice(0, 7)}-01`
  const dateTo   = to   ?? today

  const report = await getPnL(dateFrom, dateTo)
  const margin = report.totalRevenue > 0
    ? (report.netProfit / report.totalRevenue) * 100
    : null

  const csvRows: (string | number)[][] = [
    ...report.revenue.map((r) => [r.code, r.name, 'revenue', (r.amount / 100).toFixed(2)]),
    ...report.expenses.map((r) => [r.code, r.name, 'expense', (r.amount / 100).toFixed(2)]),
  ]

  const SPAN = 3

  return (
    <div className="flex flex-col gap-6">
      <PageHeader className="mb-0"
        title="Profit and loss"
        description={<>Revenue minus expenses, {formatDateRange(dateFrom, dateTo)}</>}
        actions={
          <ExportCsvButton
            filename={`pnl-${dateFrom}-to-${dateTo}`}
            headers={['Code', 'Account', 'Section', 'Amount (GHS)']}
            rows={csvRows}
          />
        }
        toolbar={<PeriodPicker from={dateFrom} to={dateTo} />}
      />

      <StatStrip columns={3}>
        <Stat label="Revenue" value={<Money value={report.totalRevenue} />} />
        <Stat label="Expenses" value={<Money value={report.totalExpenses} />} />
        <Stat
          label={report.netProfit >= 0 ? 'Net profit' : 'Net loss'}
          value={<Money value={report.netProfit} tone="auto" />}
          hint={margin !== null ? `${formatPercent(margin, 1)} margin` : undefined}
        />
      </StatStrip>

      <Card className="overflow-hidden">
        <Statement caption="Profit and loss statement" columns={['Amount']} showShare="Share">
          <StatementSection title="Revenue" span={SPAN} />
          {report.revenue.length === 0 ? (
            <StatementEmpty span={SPAN}>No revenue in this period.</StatementEmpty>
          ) : (
            report.revenue.map((r) => (
              <StatementLine
                key={r.account_id}
                code={r.code}
                name={r.name}
                values={[r.amount]}
                showShare
                share={report.totalRevenue > 0 ? (r.amount / report.totalRevenue) * 100 : null}
                href={`/accounting/journal?account=${r.account_id}`}
              />
            ))
          )}
          <StatementSubtotal label="Total revenue" values={[report.totalRevenue]} showShare />

          <StatementSection title="Expenses" span={SPAN} />
          {report.expenses.length === 0 ? (
            <StatementEmpty span={SPAN}>No expenses in this period.</StatementEmpty>
          ) : (
            report.expenses.map((r) => (
              <StatementLine
                key={r.account_id}
                code={r.code}
                name={r.name}
                values={[r.amount]}
                showShare
                share={report.totalExpenses > 0 ? (r.amount / report.totalExpenses) * 100 : null}
                href={`/accounting/journal?account=${r.account_id}`}
              />
            ))
          )}
          <StatementSubtotal label="Total expenses" values={[report.totalExpenses]} showShare />

          <StatementTotal
            label={report.netProfit >= 0 ? 'Net profit' : 'Net loss'}
            hint={margin !== null ? `${formatPercent(margin, 1)} of revenue` : undefined}
            values={[report.netProfit]}
            showShare
          />
        </Statement>
      </Card>
      <p className="hidden text-xs text-text-tertiary sm:block">Share is each account’s part of its section total.</p>
    </div>
  )
}
