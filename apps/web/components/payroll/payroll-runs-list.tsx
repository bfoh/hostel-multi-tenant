import Link from 'next/link'
import { Wallet } from 'lucide-react'
import { formatDate, formatDateRange } from '@/lib/format'
import { Money } from '@/components/ui/money'
import { StatusBadge } from '@/components/ui/badge'
import { TableCard, Table, THead, TBody, TR, TH, TD, RowLink } from '@/components/ui/table'
import { EmptyState } from '@/components/ui/feedback'

export interface PayrollRunSummary {
  id: string
  period_start: string
  period_end: string
  status: string
  total_gross: number | null
  paid_at?: string | null
  notes?: string | null
}

function periodLabel(start: string, end: string) {
  const s = new Date(`${start}T12:00:00Z`)
  const e = new Date(`${end}T12:00:00Z`)
  const lastDay = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + 1, 0)).getUTCDate()
  // A whole calendar month reads better as "March 2027"
  if (s.getUTCDate() === 1 && e.getUTCMonth() === s.getUTCMonth() && e.getUTCFullYear() === s.getUTCFullYear() && e.getUTCDate() === lastDay) {
    return s.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  }
  return formatDateRange(start, end)
}

export { periodLabel as payrollPeriodLabel }

/**
 * One list of payroll runs, used by Staff › Payroll and Accounting › Payroll.
 * Each page fetches its own runs and says where a row opens.
 */
export function PayrollRunsList({
  runs,
  basePath,
  emptyAction,
  emptyDescription = 'Run payroll to work out pay, SSNIT and PAYE for everyone on the team.',
}: {
  runs: PayrollRunSummary[]
  basePath: string
  emptyAction?: React.ReactNode
  emptyDescription?: string
}) {
  const total = runs.reduce((s, r) => s + (r.total_gross ?? 0), 0)

  return (
    <TableCard>
      {runs.length === 0 ? (
        <EmptyState icon={<Wallet />} title="No payroll runs yet" description={emptyDescription} action={emptyAction} />
      ) : (
        <>
          <div className="hidden md:block">
            <Table caption="Payroll runs">
              <THead>
                <TR>
                  <TH>Pay period</TH>
                  <TH>Dates</TH>
                  <TH>Status</TH>
                  <TH align="right">Gross pay</TH>
                </TR>
              </THead>
              <TBody>
                {runs.map(run => (
                  <TR key={run.id} href={`${basePath}/${run.id}`}>
                    <TD>
                      <RowLink href={`${basePath}/${run.id}`}>{periodLabel(run.period_start, run.period_end)}</RowLink>
                      {run.notes && <p className="truncate text-xs text-text-tertiary">{run.notes}</p>}
                    </TD>
                    <TD muted className="whitespace-nowrap">{formatDateRange(run.period_start, run.period_end)}</TD>
                    <TD>
                      <div className="flex flex-col items-start gap-0.5">
                        <StatusBadge status={run.status} />
                        {run.paid_at && <span className="text-xs text-text-tertiary">on {formatDate(run.paid_at)}</span>}
                      </div>
                    </TD>
                    <TD align="right" numeric><Money value={run.total_gross ?? 0} className="font-medium" /></TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </div>
          <ul role="list" className="divide-y divide-border-muted md:hidden">
            {runs.map(run => (
              <li key={run.id}>
                <Link href={`${basePath}/${run.id}`} className="flex items-center gap-3 px-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium text-text-primary">{periodLabel(run.period_start, run.period_end)}</span>
                    <span className="mt-1 flex items-center gap-2">
                      <StatusBadge status={run.status} size="sm" />
                      {run.paid_at && <span className="text-[13px] text-text-tertiary">{formatDate(run.paid_at)}</span>}
                    </span>
                  </span>
                  <Money value={run.total_gross ?? 0} className="shrink-0 text-[15px] font-medium text-text-primary" />
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-3 border-t border-border bg-surface-raised px-4 py-3 text-sm">
            <span className="text-text-secondary">{runs.length} run{runs.length === 1 ? '' : 's'}</span>
            <span className="flex items-baseline gap-2">
              <span className="text-text-secondary">Gross pay, all runs</span>
              <Money value={total} className="font-semibold text-text-primary" />
            </span>
          </div>
        </>
      )}
    </TableCard>
  )
}
