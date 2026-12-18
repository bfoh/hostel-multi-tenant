import type { Metadata } from 'next'

import { getChartOfAccounts } from '@/lib/data/accounting'
import { NewRecurringJournalForm } from '@/components/accounting/new-recurring-journal-form'
import { PageHeader } from '@/components/ui/page-header'

export const metadata: Metadata = { title: 'New recurring journal entry' }

export default async function NewRecurringJournalPage() {
  const accounts = await getChartOfAccounts()
  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Recurring', href: '/accounting/recurring' }, { label: 'New recurring journal entry' }]}
        title="New recurring journal entry"
        description="For entries you post on a schedule, such as spreading a yearly insurance payment across twelve months."
      />

      <NewRecurringJournalForm
        accounts={accounts.map((a) => ({ id: a.id, code: a.code, name: a.name, type: a.type }))}
      />
    </div>
  )
}
