import type { Metadata } from 'next'
import Link from 'next/link'

import { getTrialBalance, netTrialBalanceColumns } from '@/lib/data/accounting'
import { formatDateRange, formatMoney, toISODate } from '@/lib/format'
import { PeriodPicker } from '@/components/accounting/period-picker'
import { ExportCsvButton } from '@/components/accounting/export-csv-button'
import {
  Statement, StatementSection, StatementLine, StatementSubtotal, StatementEmpty,
} from '@/components/accounting/statement'
import { PageHeader } from '@/components/ui/page-header'
import { Alert } from '@/components/ui/feedback'
import { Card } from '@/components/ui/card'

export const metadata: Metadata = { title: 'Trial balance' }

const TYPE_ORDER = ['asset', 'liability', 'equity', 'revenue', 'expense'] as const
const TYPE_LABELS: Record<string, string> = {
  asset:     'Assets',
  liability: 'Liabilities',
  equity:    'Equity',
  revenue:   'Revenue',
  expense:   'Expenses',
}

function defaultPeriod() {
  // Accra calendar day, so the year start and today always agree.
  const today = toISODate(new Date())
  return {
    from: `${today.slice(0, 4)}-01-01`,
    to:   today,
  }
}

export default async function TrialBalancePage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>
}) {
  const { from: fromParam, to: toParam } = await searchParams
  const def = defaultPeriod()
  const dateFrom = fromParam ?? def.from
  const dateTo   = toParam   ?? def.to

  // One net balance per account, in the debit or the credit column.
  const lines = (await getTrialBalance(dateFrom, dateTo)).map((l) => {
    const { debit, credit } = netTrialBalanceColumns(l)
    return { ...l, debit, credit }
  })

  const totalDebits  = lines.reduce((s, l) => s + l.debit,  0)
  const totalCredits = lines.reduce((s, l) => s + l.credit, 0)
  const balanced = Math.abs(totalDebits - totalCredits) < 0.01

  const grouped = TYPE_ORDER.map((type) => ({
    type,
    label: TYPE_LABELS[type],
    lines: lines.filter((l) => l.type === type),
  })).filter((g) => g.lines.length > 0)

  const csvRows = lines.map((l) => [
    l.code,
    l.name,
    l.type,
    (l.debit / 100).toFixed(2),
    (l.credit / 100).toFixed(2),
  ])

  const SPAN = 3

  return (
    <div className="flex flex-col gap-6">
      <PageHeader className="mb-0"
        title="Trial balance"
        description={<>Each account’s balance, {formatDateRange(dateFrom, dateTo)}</>}
        actions={
          <ExportCsvButton
            filename={`trial-balance-${dateFrom}-to-${dateTo}`}
            headers={['Code', 'Account', 'Type', 'Debit (GHS)', 'Credit (GHS)']}
            rows={csvRows}
          />
        }
        toolbar={<PeriodPicker from={dateFrom} to={dateTo} />}
      />

      {balanced ? (
        <Alert tone="success" title="In balance">Total debits equal total credits.</Alert>
      ) : (
        <Alert tone="danger" title={`Out of balance by ${formatMoney(Math.abs(totalDebits - totalCredits))}`}>
          Check for journal entries that were not posted in full.
        </Alert>
      )}

      <Card className="hidden overflow-hidden md:block">
        <Statement caption="Trial balance" columns={['Debit', 'Credit']}>
          {grouped.length === 0 && <StatementEmpty span={SPAN}>No postings in this period.</StatementEmpty>}
          {grouped.map((group) => (
            <GroupBlock key={group.type} label={group.label} lines={group.lines} span={SPAN} />
          ))}
          <StatementSubtotal label="Totals" values={[totalDebits, totalCredits]} />
        </Statement>
      </Card>

      {/* Phone: stacked rows like the journal, totals at the end */}
      <Card className="overflow-hidden md:hidden">
        {grouped.length === 0 ? (
          <p className="px-4 py-6 text-center text-[13px] text-text-tertiary">No postings in this period.</p>
        ) : (
          grouped.map((group) => (
            <section key={group.type} aria-label={group.label}>
              <h2 className="border-b border-border-muted bg-surface-raised px-4 py-2 text-[13px] font-semibold text-text-primary">
                {group.label}
              </h2>
              <ul role="list" className="divide-y divide-border-muted">
                {group.lines.map((line) => (
                  <li key={line.account_id}>
                    <Link
                      href={`/accounting/journal?account=${line.account_id}`}
                      className="block px-4 py-3 transition-colors duration-fast active:bg-surface-raised"
                    >
                      <span className="block text-sm font-medium text-text-primary [overflow-wrap:anywhere]">
                        <span className="num mr-2 text-xs font-normal text-text-tertiary">{line.code}</span>
                        {line.name}
                      </span>
                      <span className="num mt-1 block text-[13px] text-text-secondary">
                        Debit {line.debit > 0 ? formatMoney(line.debit) : '—'}
                        <span className="text-text-tertiary"> · </span>
                        Credit {line.credit > 0 ? formatMoney(line.credit) : '—'}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 border-t border-border bg-surface-raised px-4 py-3 text-sm">
          <dt className="font-medium text-text-primary">Total debits</dt>
          <dd className="num text-right font-semibold text-text-primary">{formatMoney(totalDebits)}</dd>
          <dt className="font-medium text-text-primary">Total credits</dt>
          <dd className="num text-right font-semibold text-text-primary">{formatMoney(totalCredits)}</dd>
        </dl>
      </Card>
    </div>
  )
}

function GroupBlock({
  label,
  lines,
  span,
}: {
  label: string
  lines: (Awaited<ReturnType<typeof getTrialBalance>>[number] & { debit: number; credit: number })[]
  span: number
}) {
  return (
    <>
      <StatementSection title={label} span={span} />
      {lines.map((line) => (
        <StatementLine
          key={line.account_id}
          code={line.code}
          name={line.name}
          href={`/accounting/journal?account=${line.account_id}`}
          values={[line.debit > 0 ? line.debit : null, line.credit > 0 ? line.credit : null]}
        />
      ))}
    </>
  )
}
