import type { Metadata } from 'next'
import Link from 'next/link'
import { Plus, FileBarChart } from 'lucide-react'

import { getCustomReports } from '@/lib/data/custom-reports'
import { DeleteReportButton } from '@/components/accounting/delete-report-button'
import { PageHeader } from '@/components/ui/page-header'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'

export const metadata: Metadata = { title: 'Custom reports' }

const PERIOD_LABEL: Record<string, string> = {
  mtd:        'This month',
  qtd:        'This quarter',
  ytd:        'Year to date',
  last_month: 'Last month',
  last_year:  'Last year',
  custom:     'Custom dates',
}

const TYPE_LABEL: Record<string, string> = {
  asset: 'Assets', liability: 'Liabilities', equity: 'Equity', revenue: 'Revenue', expense: 'Expenses',
}

export default async function CustomReportsPage() {
  const reports = await getCustomReports()

  const newButton = (
    <Button asChild leadingIcon={<Plus />}>
      <Link href="/accounting/reports/new">New report</Link>
    </Button>
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader className="mb-0"
        title="Custom reports"
        description="Saved reports you can run again at any time"
        actions={reports.length > 0 ? newButton : undefined}
      />

      {reports.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FileBarChart />}
            title="No saved reports yet"
            description="Choose which accounts to include, a period and how to group them, then save it to run again."
            action={newButton}
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul role="list" className="divide-y divide-border-muted">
            {reports.map((r) => {
              const summary = [
                PERIOD_LABEL[r.definition.period.kind] ?? r.definition.period.kind,
                r.definition.accountTypes.map((t) => TYPE_LABEL[t] ?? t).join(', '),
                r.definition.grouping === 'by_account' ? 'by account' : 'by type',
                r.definition.comparison && r.definition.comparison !== 'none'
                  ? `compared with ${r.definition.comparison === 'prior_year' ? 'last year' : 'the period before'}`
                  : null,
              ].filter(Boolean).join(' · ')
              return (
                <li key={r.id} className="relative flex items-center gap-3 px-4 py-3.5 transition-colors duration-fast hover:bg-surface-raised sm:px-5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-surface-sunken text-text-secondary" aria-hidden="true">
                    <FileBarChart className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/accounting/reports/${r.id}`}
                      className="block truncate text-sm font-medium text-text-primary after:absolute after:inset-0 after:content-[''] hover:underline underline-offset-4"
                    >
                      {r.name}
                    </Link>
                    {r.description && <p className="truncate text-[13px] text-text-secondary">{r.description}</p>}
                    <p className="mt-0.5 truncate text-[13px] text-text-tertiary">{summary}</p>
                  </div>
                  <div className="relative z-[1] flex shrink-0 items-center gap-1">
                    <Button asChild variant="secondary" size="sm" className="hidden sm:inline-flex">
                      <Link href={`/accounting/reports/${r.id}`}>Run</Link>
                    </Button>
                    <DeleteReportButton id={r.id} name={r.name} />
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </div>
  )
}
