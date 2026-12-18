import type { Metadata } from 'next'

import Link from 'next/link'
import { CalendarDays, Target } from 'lucide-react'

import { getBudgetVariance } from '@/lib/data/budgets'
import { ExportCsvButton } from '@/components/accounting/export-csv-button'
import { BudgetMonthPicker, BudgetVarianceTable } from '@/components/accounting/budget-client'
import { PageHeader } from '@/components/ui/page-header'
import { StatStrip, Stat } from '@/components/ui/stat'
import { Money, MoneyDelta } from '@/components/ui/money'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/feedback'

export const metadata: Metadata = { title: 'Budgets' }

export default async function BudgetsPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>
}) {
  const sp = await searchParams
  const now = new Date()
  const year  = sp.year  ? parseInt(sp.year,  10) : now.getFullYear()
  const month = sp.month ? parseInt(sp.month, 10) : now.getMonth() + 1

  const report = await getBudgetVariance(year, month)

  if (!report) {
    return (
      <Card>
        <EmptyState icon={<Target />} title="Budgets aren’t available" description="Sign in to a property to see its budgets." />
      </Card>
    )
  }

  const csvRows = [...report.revenue, ...report.expenses].map((r) => [
    r.code,
    r.name,
    r.type,
    (r.budget / 100).toFixed(2),
    (r.actual / 100).toFixed(2),
    (r.variance / 100).toFixed(2),
    r.variancePct === null ? '' : r.variancePct.toFixed(1),
  ])

  const t = report.totals

  return (
    <div className="flex flex-col gap-6">
      <PageHeader className="mb-0"
        title="Budgets"
        description={<>Budget against actual for each account, {report.monthLabel}</>}
        actions={
          <>
            <Button asChild variant="secondary" size="sm" leadingIcon={<CalendarDays />}>
              <Link href={`/accounting/budgets/annual?year=${year}`}>Whole year</Link>
            </Button>
            <ExportCsvButton
              filename={`budget-variance-${year}-${String(month).padStart(2, '0')}`}
              headers={['Code', 'Account', 'Type', 'Budget (GHS)', 'Actual (GHS)', 'Variance (GHS)', 'Variance %']}
              rows={csvRows}
            />
          </>
        }
        toolbar={<BudgetMonthPicker year={year} month={month} />}
      />

      <StatStrip columns={3}>
        <Stat
          label="Revenue"
          value={<Money value={t.actualRevenue} />}
          delta={t.revenueVariance !== 0 ? <MoneyDelta value={t.revenueVariance} /> : undefined}
          hint={<>against <Money value={t.budgetedRevenue} /> budget</>}
        />
        <Stat
          label="Expenses"
          value={<Money value={t.actualExpenses} />}
          delta={t.expenseVariance !== 0 ? <MoneyDelta value={t.expenseVariance} invert /> : undefined}
          hint={<>against <Money value={t.budgetedExpenses} /> budget</>}
        />
        <Stat
          label="Net profit"
          value={<Money value={t.actualNetProfit} tone="auto" />}
          delta={t.netProfitVariance !== 0 ? <MoneyDelta value={t.netProfitVariance} /> : undefined}
          hint={<>against <Money value={t.budgetedNetProfit} /> budget</>}
        />
      </StatStrip>

      <BudgetVarianceTable
        year={year}
        month={month}
        revenue={report.revenue}
        expenses={report.expenses}
      />

      <p className="text-xs text-text-tertiary">
        Green with an up or down arrow means better than budget; red means worse. Select an amount to change a budget.
      </p>
    </div>
  )
}
