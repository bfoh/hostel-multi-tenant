import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ArrowDownRight, ArrowUpRight, FileBarChart } from 'lucide-react'

import { getCustomReportById, runCustomReport } from '@/lib/data/custom-reports'
import { formatDateRange, formatMoney, formatPercent } from '@/lib/format'
import { cn } from '@/lib/utils'
import { ExportCsvButton } from '@/components/accounting/export-csv-button'
import { PageHeader } from '@/components/ui/page-header'
import { StatStrip, Stat } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { Card } from '@/components/ui/card'
import { Table, THead, TBody, TFoot, TR, TH, TD, RowLink } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { EmptyState } from '@/components/ui/feedback'

export const metadata: Metadata = { title: 'Custom report' }

const TYPE_LABEL: Record<string, string> = {
  asset: 'Asset', liability: 'Liability', equity: 'Equity', revenue: 'Revenue', expense: 'Expense',
}

/** Change against the earlier period. Rising costs are bad, rising revenue is good; arrow and sign carry it too. */
function Change({ value, type, className }: { value: number; type?: string; className?: string }) {
  if (value === 0) return <span className={cn('num text-text-tertiary', className)}>—</span>
  const good = type === 'expense' ? value < 0 : value > 0
  const Icon = value > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cn('num inline-flex items-center gap-0.5 whitespace-nowrap', good ? 'text-success' : 'text-danger', className)}>
      <Icon className="size-3.5" aria-hidden="true" />
      {formatMoney(value, { sign: 'always' })}
    </span>
  )
}

export default async function CustomReportRunPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const report = await getCustomReportById(id)
  if (!report) notFound()

  const result = await runCustomReport(report.definition)
  if (!result) notFound()

  const hasComparison = Boolean(result.priorPeriod)

  const csvHeaders = hasComparison
    ? ['Code', 'Name', 'Type', 'Amount (GHS)', 'Prior (GHS)', 'Delta (GHS)', 'Delta %']
    : ['Code', 'Name', 'Type', 'Amount (GHS)']

  const csvRows: (string | number)[][] = result.rows.map((r) => {
    const base: (string | number)[] = [r.code ?? '', r.name, r.type, (r.amount / 100).toFixed(2)]
    if (hasComparison) {
      base.push(
        ((r.priorAmount ?? 0) / 100).toFixed(2),
        ((r.delta ?? 0) / 100).toFixed(2),
        r.deltaPct === null || r.deltaPct === undefined ? '' : r.deltaPct.toFixed(1),
      )
    }
    return base
  })

  const totalChange = result.total - (result.priorTotal ?? 0)
  const totalPct = result.priorTotal ? (totalChange / result.priorTotal) * 100 : null
  const drill = (accountId?: string | null) =>
    accountId ? `/accounting/journal?account=${accountId}&from=${result.period.from}&to=${result.period.to}` : null

  return (
    <div className="flex flex-col gap-6">
      <PageHeader className="mb-0"
        breadcrumbs={[{ label: 'Custom reports', href: '/accounting/reports' }, { label: report.name }]}
        title={report.name}
        description={
          <>
            {report.description && <span className="block">{report.description}</span>}
            <span className="text-text-tertiary">
              {result.period.label}, {formatDateRange(result.period.from, result.period.to)}
              {result.priorPeriod && <> · compared with {formatDateRange(result.priorPeriod.from, result.priorPeriod.to)}</>}
            </span>
          </>
        }
        actions={
          result.rows.length > 0 ? (
            <ExportCsvButton
              filename={report.name.replace(/[^\w-]+/g, '-').toLowerCase()}
              headers={csvHeaders}
              rows={csvRows}
            />
          ) : undefined
        }
      />

      {hasComparison && (
        <StatStrip columns={3}>
          <Stat label={result.period.label} value={<Money value={result.total} />} />
          <Stat label={result.priorPeriod!.label} value={<Money value={result.priorTotal ?? 0} />} />
          <Stat
            label="Change"
            value={totalChange === 0 ? <span className="text-text-secondary">No change</span> : <Change value={totalChange} />}
            hint={totalPct !== null ? `${totalPct >= 0 ? '+' : ''}${formatPercent(totalPct, 1)} on the earlier period` : undefined}
          />
        </StatStrip>
      )}

      {result.rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FileBarChart />}
            title="Nothing to show for this period"
            description="No postings matched the accounts in this report."
          />
        </Card>
      ) : (
        <>
          <Card className="hidden overflow-hidden md:block">
            <Table caption={report.name}>
              <THead>
                <TR>
                  <TH>{result.groupedBy === 'by_account' ? 'Account' : 'Kind of account'}</TH>
                  <TH align="right">Amount</TH>
                  {hasComparison && (
                    <>
                      <TH align="right">Earlier</TH>
                      <TH align="right">Change</TH>
                      <TH align="right">%</TH>
                    </>
                  )}
                </TR>
              </THead>
              <TBody>
                {result.rows.map((r, idx) => {
                  const href = drill(r.account_id)
                  return (
                    <TR key={r.account_id ?? idx} href={href ?? undefined}>
                      <TD>
                        {result.groupedBy === 'by_account' && r.code && (
                          <span className="num mr-2 text-xs text-text-tertiary">{r.code}</span>
                        )}
                        {href ? <RowLink href={href}>{r.name}</RowLink> : <span className="font-medium">{r.name}</span>}
                        {result.groupedBy === 'by_account' && (
                          <span className="ml-2 text-[13px] text-text-tertiary">{TYPE_LABEL[r.type] ?? r.type}</span>
                        )}
                      </TD>
                      <TD align="right"><Money value={r.amount} /></TD>
                      {hasComparison && (
                        <>
                          <TD align="right" muted><Money value={r.priorAmount ?? 0} /></TD>
                          <TD align="right"><Change value={r.delta ?? 0} type={r.type} /></TD>
                          <TD align="right" muted className="text-[13px]">
                            {r.deltaPct === null || r.deltaPct === undefined ? '—' : `${r.deltaPct >= 0 ? '+' : ''}${formatPercent(r.deltaPct, 1)}`}
                          </TD>
                        </>
                      )}
                    </TR>
                  )
                })}
              </TBody>
              <TFoot>
                <TR>
                  <TD>Total</TD>
                  <TD align="right"><Money value={result.total} /></TD>
                  {hasComparison && (
                    <>
                      <TD align="right"><Money value={result.priorTotal ?? 0} /></TD>
                      <TD align="right"><Change value={totalChange} /></TD>
                      <TD />
                    </>
                  )}
                </TR>
              </TFoot>
            </Table>
          </Card>

          <div className="md:hidden">
            <ListGroup>
              {result.rows.map((r, idx) => (
                <ListRow
                  key={r.account_id ?? idx}
                  href={drill(r.account_id) ?? undefined}
                  title={r.name}
                  subtitle={[r.code, TYPE_LABEL[r.type] ?? r.type].filter(Boolean).join(' · ')}
                  trailing={<Money value={r.amount} />}
                  meta={hasComparison ? <Change value={r.delta ?? 0} type={r.type} className="text-xs" /> : undefined}
                />
              ))}
              <ListRow title="Total" trailing={<Money value={result.total} className="font-semibold" />} />
            </ListGroup>
          </div>
        </>
      )}
    </div>
  )
}
