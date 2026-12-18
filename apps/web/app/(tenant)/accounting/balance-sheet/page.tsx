import type { Metadata } from 'next'
import { CheckCircle2, AlertTriangle } from 'lucide-react'

import { getBalanceSheet } from '@/lib/data/accounting'
import { formatDate } from '@/lib/format'
import { PeriodPicker } from '@/components/accounting/period-picker'
import { ExportCsvButton } from '@/components/accounting/export-csv-button'
import {
  Statement, StatementSection, StatementLine, StatementSubtotal, StatementTotal, StatementEmpty,
} from '@/components/accounting/statement'
import { PageHeader } from '@/components/ui/page-header'
import { Alert } from '@/components/ui/feedback'
import { Money } from '@/components/ui/money'
import { Card } from '@/components/ui/card'

export const metadata: Metadata = { title: 'Balance sheet' }

type Row = { account_id: string; code: string; name: string; balance: number }

export default async function BalanceSheetPage({
  searchParams,
}: {
  searchParams: Promise<{ asOf?: string }>
}) {
  const { asOf: asOfParam } = await searchParams
  const asOf = asOfParam ?? new Date().toISOString().slice(0, 10)

  const bs = await getBalanceSheet(asOf)
  const balanced = Math.abs(bs.totalAssets - (bs.totalLiabilities + bs.totalEquity)) <= 1

  const csvRows: (string | number)[][] = [
    ...bs.assets.map((a) => [a.code, a.name, 'asset', (a.balance / 100).toFixed(2)]),
    ...bs.liabilities.map((a) => [a.code, a.name, 'liability', (a.balance / 100).toFixed(2)]),
    ...bs.equity.map((a) => [a.code, a.name, 'equity', (a.balance / 100).toFixed(2)]),
  ]

  const lines = (rows: Row[], empty: string) =>
    rows.length === 0 ? (
      <StatementEmpty span={2}>{empty}</StatementEmpty>
    ) : (
      rows.map((a) => (
        <StatementLine
          key={a.account_id}
          code={a.code}
          name={a.name}
          values={[<Money key="v" value={a.balance} />]}
          href={`/accounting/journal?account=${a.account_id}`}
        />
      ))
    )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader className="mb-0"
        title="Balance sheet"
        description={<>What the business owns and owes as at {formatDate(asOf)}</>}
        actions={
          <ExportCsvButton
            filename={`balance-sheet-${asOf}`}
            headers={['Code', 'Account', 'Section', 'Balance (GHS)']}
            rows={csvRows}
          />
        }
        toolbar={<PeriodPicker mode="asOf" asOf={asOf} from="" to="" />}
      />

      {!balanced && (
        <Alert tone="danger" title="The balance sheet doesn’t balance">
          Assets don’t equal liabilities plus equity. Check for journal entries that were not posted in full.
        </Alert>
      )}

      <div className="grid gap-4 xl:grid-cols-2 xl:items-start">
        <Card className="overflow-hidden">
          <Statement caption="Assets" columns={['Balance']}>
            <StatementSection title="Assets" span={2} />
            {lines(bs.assets, 'No asset balances.')}
            <StatementTotal label="Total assets" values={[bs.totalAssets]} />
          </Statement>
        </Card>

        <Card className="overflow-hidden">
          <Statement caption="Liabilities and equity" columns={['Balance']}>
            <StatementSection title="Liabilities" span={2} />
            {lines(bs.liabilities, 'No liabilities.')}
            <StatementSubtotal label="Total liabilities" values={[bs.totalLiabilities]} />
            <StatementSection title="Equity" span={2} />
            {lines(bs.equity, 'No equity balances.')}
            <StatementSubtotal label="Total equity" values={[bs.totalEquity]} />
            <StatementTotal label="Total liabilities and equity" values={[bs.totalLiabilities + bs.totalEquity]} />
          </Statement>
        </Card>
      </div>

      <div
        className="flex flex-col gap-2 rounded-lg border border-border bg-surface px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-5"
        role="status"
      >
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-text-secondary">
          <span>Assets <Money value={bs.totalAssets} className="font-medium text-text-primary" /></span>
          <span aria-hidden="true">=</span>
          <span>Liabilities <Money value={bs.totalLiabilities} className="font-medium text-text-primary" /></span>
          <span aria-hidden="true">+</span>
          <span>Equity <Money value={bs.totalEquity} className="font-medium text-text-primary" /></span>
        </p>
        {balanced ? (
          <span className="inline-flex items-center gap-1.5 font-medium text-success">
            <CheckCircle2 className="size-4" aria-hidden="true" /> Balanced
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 font-medium text-danger">
            <AlertTriangle className="size-4" aria-hidden="true" /> Out of balance
          </span>
        )}
      </div>
    </div>
  )
}
