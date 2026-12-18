import type { Metadata } from 'next'
import Link from 'next/link'
import { Plus } from 'lucide-react'

import { getSuppliers } from '@/lib/data/suppliers'
import { ExportCsvButton } from '@/components/accounting/export-csv-button'
import { SuppliersTable } from '@/components/accounting/suppliers-table'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { LinkTabs } from '@/components/ui/tabs'
import { Money } from '@/components/ui/money'

export const metadata: Metadata = { title: 'Suppliers' }

export default async function SuppliersPage({
  searchParams,
}: {
  searchParams: Promise<{ inactive?: string }>
}) {
  const { inactive } = await searchParams
  const showInactive = inactive === '1'
  const suppliers = await getSuppliers(showInactive)

  const totalOpen = suppliers.reduce((s, v) => s + (v.openBalance ?? 0), 0)
  const totalBills = suppliers.reduce((s, v) => s + (v.openCount ?? 0), 0)

  const csvRows = suppliers.map((s) => [
    s.name, s.contact_name ?? '', s.phone ?? '', s.email ?? '',
    s.tin ?? '', s.payment_terms_days, s.default_currency,
    ((s.openBalance ?? 0) / 100).toFixed(2),
    s.is_active ? 'active' : 'inactive',
  ])

  return (
    <div>
      <PageHeader
        title="Suppliers"
        description="The businesses you buy from, with their tax number, payment terms and usual expense account. New bills fill these in for you."
        actions={
          <>
            <ExportCsvButton
              filename="suppliers"
              headers={['Name', 'Contact', 'Phone', 'Email', 'TIN', 'Terms (days)', 'Currency', 'Open balance (GHS)', 'Status']}
              rows={csvRows}
            />
            <Button asChild leadingIcon={<Plus />}>
              <Link href="/accounting/suppliers/new">New supplier</Link>
            </Button>
          </>
        }
        toolbar={
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <LinkTabs
              aria-label="Which suppliers"
              active={showInactive ? '/accounting/suppliers?inactive=1' : '/accounting/suppliers'}
              items={[
                { href: '/accounting/suppliers', label: 'Active' },
                { href: '/accounting/suppliers?inactive=1', label: 'All, including inactive' },
              ]}
            />
            {suppliers.length > 0 && (
              <p className="text-sm text-text-secondary">
                {totalBills} open {totalBills === 1 ? 'bill' : 'bills'} · you owe <Money value={totalOpen} className="font-semibold text-text-primary" />
              </p>
            )}
          </div>
        }
      />

      <SuppliersTable suppliers={suppliers} />
    </div>
  )
}
