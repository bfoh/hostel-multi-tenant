import type { Metadata } from 'next'

import { getChartOfAccounts } from '@/lib/data/accounting'
import { SupplierForm } from '@/components/accounting/supplier-form'
import { PageHeader } from '@/components/ui/page-header'

export const metadata: Metadata = { title: 'New supplier' }

export default async function NewSupplierPage() {
  const accounts = await getChartOfAccounts()
  const expenseAccounts = accounts
    .filter((a) => a.type === 'expense')
    .map((a) => ({ id: a.id, code: a.code, name: a.name }))

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Suppliers', href: '/accounting/suppliers' }, { label: 'New supplier' }]}
        title="New supplier"
        description="Save their tax number, payment terms and usual expense account once, and every new bill fills them in."
      />
      <SupplierForm expenseAccounts={expenseAccounts} />
    </div>
  )
}
