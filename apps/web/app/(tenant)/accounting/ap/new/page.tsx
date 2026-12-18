import type { Metadata } from 'next'

import { getChartOfAccounts } from '@/lib/data/accounting'
import { getLatestFxRates } from '@/lib/data/fx'
import { getSuppliers } from '@/lib/data/suppliers'
import { NewBillForm } from '@/components/accounting/new-bill-form'
import { PageHeader } from '@/components/ui/page-header'

export const metadata: Metadata = { title: 'New bill' }

export default async function NewBillPage({
  searchParams,
}: {
  searchParams: Promise<{ supplier?: string }>
}) {
  const sp = await searchParams
  const [accounts, fxRates, suppliers] = await Promise.all([
    getChartOfAccounts(),
    getLatestFxRates(),
    getSuppliers(false),
  ])

  const expenseAccounts = accounts
    .filter((a) => a.type === 'expense')
    .map((a) => ({ id: a.id, code: a.code, name: a.name }))

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Bills', href: '/accounting/ap' }, { label: 'New bill' }]}
        title="New bill"
        description="Record a bill a supplier has sent you. It starts as a draft until you approve it."
      />

      <NewBillForm
        expenseAccounts={expenseAccounts}
        fxRates={fxRates.map((r) => ({ code: r.currency_code, rate: r.rate_to_base, asOf: r.as_of_date }))}
        suppliers={suppliers.map((s) => ({
          id:                  s.id,
          name:                s.name,
          phone:               s.phone,
          email:               s.email,
          payment_terms_days:  s.payment_terms_days,
          default_expense_account_id: s.default_expense_account_id,
          default_currency:    s.default_currency,
        }))}
        preselectSupplierId={sp.supplier}
      />
    </div>
  )
}
