import type { Metadata } from 'next'

import { getCashFlow } from '@/lib/data/accounting'
import { formatDateRange, toISODate } from '@/lib/format'
import { PeriodPicker } from '@/components/accounting/period-picker'
import { ExportCsvButton } from '@/components/accounting/export-csv-button'
import {
  Statement, StatementSection, StatementLine, StatementSubtotal, StatementTotal, StatementEmpty,
} from '@/components/accounting/statement'
import { PageHeader } from '@/components/ui/page-header'
import { Money } from '@/components/ui/money'
import { Card } from '@/components/ui/card'

export const metadata: Metadata = { title: 'Cash flow' }

function defaultDates() {
  // Accra calendar day, so the month start and today never disagree.
  const today = toISODate(new Date())
  return { from: `${today.slice(0, 7)}-01`, to: today }
}

export default async function CashFlowPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>
}) {
  const { from: fromParam, to: toParam } = await searchParams
  const defaults = defaultDates()
  const dateFrom = fromParam ?? defaults.from
  const dateTo   = toParam   ?? defaults.to

  const cf = await getCashFlow(dateFrom, dateTo)

  const csvRows: (string | number)[][] = cf.operating.map((row) => [
    'operating',
    row.label,
    (row.amount / 100).toFixed(2),
  ])

  const SPAN = 2

  return (
    <div className="flex flex-col gap-6">
      <PageHeader className="mb-0"
        title="Cash flow"
        description={<>Cash in and out of your cash and mobile money accounts, {formatDateRange(dateFrom, dateTo)}</>}
        actions={
          <ExportCsvButton
            filename={`cash-flow-${dateFrom}-to-${dateTo}`}
            headers={['Section', 'Description', 'Amount (GHS)']}
            rows={csvRows}
          />
        }
        toolbar={<PeriodPicker from={dateFrom} to={dateTo} />}
      />

      <Card className="overflow-hidden">
        <Statement caption="Cash flow statement" columns={['Amount']}>
          <StatementSection title="Operating activities" span={SPAN} />
          {cf.operating.length === 0 ? (
            <StatementEmpty span={SPAN}>No cash movements in this period.</StatementEmpty>
          ) : (
            cf.operating.map((row, i) => (
              <StatementLine key={i} name={row.label} values={[<Money key="v" value={row.amount} />]} />
            ))
          )}
          <StatementSubtotal label="Net cash from operating" values={[cf.totalOperating]} />

          <StatementSection title="Investing activities" span={SPAN} />
          <StatementEmpty span={SPAN}>Nothing recorded. Buying or selling property and equipment will show here once it is tagged in the journal.</StatementEmpty>

          <StatementSection title="Financing activities" span={SPAN} />
          <StatementEmpty span={SPAN}>Nothing recorded. Loans and owner contributions will show here once they are tagged in the journal.</StatementEmpty>

          <StatementTotal label="Net change in cash" values={[cf.netChange]} hint="All activities for the period" />
        </Statement>
      </Card>

      <p className="text-xs text-text-tertiary">
        Worked out from journal lines that touch cash and mobile money accounts. Money in is positive, money out has a minus sign.
      </p>
    </div>
  )
}
