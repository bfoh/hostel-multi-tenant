import type { Metadata } from 'next'

import { getChartOfAccounts } from '@/lib/data/accounting'
import { NewReportForm } from '@/components/accounting/new-report-form'
import { PageHeader } from '@/components/ui/page-header'

export const metadata: Metadata = { title: 'New report' }

export default async function NewReportPage() {
  const accounts = await getChartOfAccounts()
  return (
    <div className="flex max-w-form flex-col gap-6">
      <PageHeader className="mb-0"
        breadcrumbs={[{ label: 'Custom reports', href: '/accounting/reports' }, { label: 'New report' }]}
        title="New report"
        description="Choose the accounts, the period and how to group the results. Save it once and run it any time."
      />
      <NewReportForm
        accounts={accounts.map((a) => ({ id: a.id, code: a.code, name: a.name, type: a.type }))}
      />
    </div>
  )
}
