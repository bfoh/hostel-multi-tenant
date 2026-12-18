import type { Metadata } from 'next'

import { getChartOfAccounts } from '@/lib/data/accounting'
import { NewJournalEntryForm } from '@/components/accounting/new-journal-entry-form'
import { PageHeader } from '@/components/ui/page-header'

export const metadata: Metadata = { title: 'New journal entry' }

export default async function NewJournalEntryPage() {
  const accounts = await getChartOfAccounts()

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Journal', href: '/accounting/journal' }, { label: 'New entry' }]}
        title="New journal entry"
        description="Post a manual double entry. Total debits must equal total credits."
      />
      <NewJournalEntryForm
        accounts={accounts.map((a) => ({ id: a.id, code: a.code, name: a.name, type: a.type }))}
      />
    </div>
  )
}
