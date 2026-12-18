import type { Metadata } from 'next'
import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react'

import { getBudgetVariance } from '@/lib/data/budgets'
import { formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'
import { ExportCsvButton } from '@/components/accounting/export-csv-button'
import { PageHeader } from '@/components/ui/page-header'
import { LinkSegmentedControl } from '@/components/ui/segmented-control'
import { StatStrip, Stat } from '@/components/ui/stat'
import { Money, MoneyDelta } from '@/components/ui/money'
import { Card } from '@/components/ui/card'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { EmptyState } from '@/components/ui/feedback'

export const metadata: Metadata = { title: 'Annual budget' }

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

export default async function AnnualBudgetPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>
}) {
  const sp = await searchParams
  const year = sp.year ? parseInt(sp.year, 10) : new Date().getFullYear()

  // Pull all 12 monthly reports in parallel
  const monthly = await Promise.all(
    Array.from({ length: 12 }, (_, i) => getBudgetVariance(year, i + 1)),
  )

  // Build a per-account 12-month grid
  type CellMap = Map<number, { budget: number; actual: number }>
  type AccountRow = {
    account_id: string
    code:       string
    name:       string
    type:       'revenue' | 'expense'
    cells:      CellMap
    totalBudget:number
    totalActual:number
  }

  const byAccount = new Map<string, AccountRow>()

  monthly.forEach((m, idx) => {
    if (!m) return
    const month = idx + 1
    for (const r of [...m.revenue, ...m.expenses]) {
      let row = byAccount.get(r.account_id)
      if (!row) {
        row = {
          account_id:  r.account_id,
          code:        r.code,
          name:        r.name,
          type:        r.type as 'revenue' | 'expense',
          cells:       new Map(),
          totalBudget: 0,
          totalActual: 0,
        }
        byAccount.set(r.account_id, row)
      }
      const cur = row.cells.get(month) ?? { budget: 0, actual: 0 }
      cur.budget += r.budget
      cur.actual += r.actual
      row.cells.set(month, cur)
      row.totalBudget += r.budget
      row.totalActual += r.actual
    }
  })

  const sortedRows = Array.from(byAccount.values()).sort((a, b) => a.code.localeCompare(b.code))
  const revenueRows = sortedRows.filter((r) => r.type === 'revenue')
  const expenseRows = sortedRows.filter((r) => r.type === 'expense')

  const sectionTotal = (rows: AccountRow[]) => rows.reduce(
    (t, r) => ({ b: t.b + r.totalBudget, a: t.a + r.totalActual }),
    { b: 0, a: 0 },
  )

  const revTotal = sectionTotal(revenueRows)
  const expTotal = sectionTotal(expenseRows)
  const profitBudget = revTotal.b - expTotal.b
  const profitActual = revTotal.a - expTotal.a

  // CSV: account, type, jan budget, jan actual, ..., total budget, total actual
  const csvHeaders = ['Code', 'Account', 'Type',
    ...MONTHS.flatMap((m) => [`${m} budget`, `${m} actual`]),
    'YTD budget', 'YTD actual']
  const csvRows = sortedRows.map((r) => {
    const row: (string | number)[] = [r.code, r.name, r.type]
    for (let m = 1; m <= 12; m++) {
      const c = r.cells.get(m) ?? { budget: 0, actual: 0 }
      row.push((c.budget / 100).toFixed(2), (c.actual / 100).toFixed(2))
    }
    row.push((r.totalBudget / 100).toFixed(2), (r.totalActual / 100).toFixed(2))
    return row
  })

  const years = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 2 + i)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader className="mb-0"
        breadcrumbs={[{ label: 'Budgets', href: '/accounting/budgets' }, { label: `${year}` }]}
        title={`Budget for ${year}`}
        description="Actual against budget for every account, month by month"
        actions={<ExportCsvButton filename={`annual-budget-${year}`} headers={csvHeaders} rows={csvRows} />}
        toolbar={
          <LinkSegmentedControl
            aria-label="Year"
            items={years.map((y) => ({ href: `?year=${y}`, label: String(y), active: y === year }))}
          />
        }
      />

      <StatStrip columns={3}>
        <Stat
          label="Revenue"
          value={<Money value={revTotal.a} />}
          delta={revTotal.a !== revTotal.b ? <MoneyDelta value={revTotal.a - revTotal.b} /> : undefined}
          hint={<>against <Money value={revTotal.b} /></>}
        />
        <Stat
          label="Expenses"
          value={<Money value={expTotal.a} />}
          delta={expTotal.a !== expTotal.b ? <MoneyDelta value={expTotal.a - expTotal.b} invert /> : undefined}
          hint={<>against <Money value={expTotal.b} /></>}
        />
        <Stat
          label="Net profit"
          value={<Money value={profitActual} tone="auto" />}
          delta={profitActual !== profitBudget ? <MoneyDelta value={profitActual - profitBudget} /> : undefined}
          hint={<>against <Money value={profitBudget} /></>}
        />
      </StatStrip>

      <Section title="Revenue" rows={revenueRows} />
      <Section title="Expenses" rows={expenseRows} />
    </div>
  )
}

type Row = {
  account_id: string; code: string; name: string;
  cells: Map<number, { budget: number; actual: number }>
  totalBudget: number; totalActual: number;
  type: 'revenue' | 'expense'
}

function YearVariance({ row }: { row: Row }) {
  const v = row.totalActual - row.totalBudget
  if (v === 0) return <span className="num text-text-tertiary">—</span>
  const favorable = row.type === 'revenue' ? v >= 0 : v <= 0
  const Icon = v > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cn('num inline-flex items-center gap-0.5 whitespace-nowrap text-xs', favorable ? 'text-success' : 'text-danger')}>
      <Icon className="size-3.5" aria-hidden="true" />
      {formatMoney(v, { sign: 'always' })}
      <span className="sr-only">{favorable ? ' better than budget' : ' worse than budget'}</span>
    </span>
  )
}

function Section({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="px-1 text-[15px] font-semibold text-text-primary">{title}</h2>

      {rows.length === 0 ? (
        <Card><EmptyState size="sm" title={`No ${title.toLowerCase()} accounts`} /></Card>
      ) : (
        <>
          {/* Phone: one row per account with the year's totals */}
          <div className="md:hidden">
            <ListGroup>
              {rows.map((r) => (
                <ListRow
                  key={r.account_id}
                  title={r.name}
                  subtitle={<>Budget {formatMoney(r.totalBudget)}</>}
                  trailing={<Money value={r.totalActual} />}
                  meta={<YearVariance row={r} />}
                />
              ))}
            </ListGroup>
          </div>

          {/* Desktop: 12-month grid, account column stays put while you scroll */}
          <Card className="hidden overflow-hidden md:block">
            <div className="flex items-center justify-between gap-3 border-b border-border-muted px-4 py-2 text-xs text-text-tertiary">
              <span>Each month shows actual on top and budget below.</span>
              <span className="inline-flex items-center gap-1 text-text-secondary">
                Scroll sideways for every month <ArrowRight className="size-3.5" aria-hidden="true" />
              </span>
            </div>
            <div className="relative">
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`${title} by month, scrolls sideways`}>
              <table className="w-full min-w-[1640px] border-collapse text-[13px]">
                <caption className="sr-only">{title}: actual and budget by month</caption>
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="sticky left-0 z-[2] h-9 w-56 bg-surface-raised px-4 text-left text-xs font-medium text-text-secondary shadow-[1px_0_0_hsl(var(--border))]">Account</th>
                    {MONTHS.map((m) => (
                      <th key={m} scope="col" className="h-9 bg-surface-raised px-3 text-right text-xs font-medium text-text-secondary">{m}</th>
                    ))}
                    <th scope="col" className="h-9 bg-surface-raised px-3 pr-4 text-right text-xs font-medium text-text-secondary">Year</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.account_id} className="group border-b border-border-muted last:border-0">
                      <th scope="row" className="sticky left-0 z-[1] w-56 bg-surface px-4 py-2 text-left align-top font-normal shadow-[1px_0_0_hsl(var(--border))] group-hover:bg-surface-raised">
                        <span className="grid grid-cols-[3rem_minmax(0,1fr)] items-baseline gap-x-2">
                          <span className="num text-xs text-text-tertiary">{r.code}</span>
                          <span className="text-text-primary">{r.name}</span>
                        </span>
                      </th>
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
                        const c = r.cells.get(m) ?? { budget: 0, actual: 0 }
                        return (
                          <td key={m} className="num whitespace-nowrap px-3 py-2 text-right align-top group-hover:bg-surface-raised">
                            <span className="block text-text-primary">{c.actual > 0 ? formatMoney(c.actual) : '—'}</span>
                            <span className="block text-xs text-text-tertiary">{c.budget > 0 ? formatMoney(c.budget) : '—'}</span>
                          </td>
                        )
                      })}
                      <td className="whitespace-nowrap px-3 py-2 pr-4 text-right align-top group-hover:bg-surface-raised">
                        <span className="num block font-medium text-text-primary"><Money value={r.totalActual} /></span>
                        <YearVariance row={r} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Right-edge fade: more months off to the side */}
            <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-surface to-transparent" aria-hidden="true" />
            </div>
          </Card>
        </>
      )}
    </section>
  )
}
