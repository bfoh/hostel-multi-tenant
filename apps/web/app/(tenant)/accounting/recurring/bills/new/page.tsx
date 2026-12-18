import type { Metadata } from 'next'

import { getChartOfAccounts } from '@/lib/data/accounting'
import { getSuppliers } from '@/lib/data/suppliers'
import { NewRecurringBillForm } from '@/components/accounting/new-recurring-bill-form'
import { PageHeader } from '@/components/ui/page-header'

export const metadata: Metadata = { title: 'New recurring bill' }

export default async function NewRecurringBillPage() {
  const [accounts, suppliers] = await Promise.all([
    getChartOfAccounts(),
    getSuppliers(false),
  ])

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Recurring', href: '/accounting/recurring' }, { label: 'New recurring bill' }]}
        title="New recurring bill"
        description="For costs that arrive on a schedule, such as electricity, internet, rent or insurance."
      />

      <NewRecurringBillForm
        suppliers={suppliers.map((s) => ({
          id: s.id, name: s.name,
          payment_terms_days: s.payment_terms_days,
          default_expense_account_id: s.default_expense_account_id,
        }))}
        expenseAccounts={accounts.filter((a) => a.type === 'expense').map((a) => ({
          id: a.id, code: a.code, name: a.name,
        }))}
      />
    </div>
  )
}
