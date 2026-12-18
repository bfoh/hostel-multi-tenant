import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { FileText, Plus } from 'lucide-react'

import { getSupplierById } from '@/lib/data/suppliers'
import { getChartOfAccounts } from '@/lib/data/accounting'
import { SupplierEditSheet } from '@/components/accounting/supplier-edit-sheet'
import { createAdminClient } from '@/lib/supabase/admin'
import { getServerTenantId } from '@/lib/auth/tenant'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DescriptionList } from '@/components/ui/description-list'
import { TableCard, Table, THead, TBody, TR, TH, TD, RowLink } from '@/components/ui/table'
import { ListRow } from '@/components/ui/list-row'
import { EmptyState } from '@/components/ui/feedback'
import { formatDate } from '@/lib/format'

export const metadata: Metadata = { title: 'Supplier' }

export default async function SupplierDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [supplier, accounts] = await Promise.all([
    getSupplierById(id),
    getChartOfAccounts(),
  ])
  if (!supplier) notFound()

  // Bills for this supplier
  const tenantId = await getServerTenantId()
  const admin = createAdminClient()
  const { data: billRows } = tenantId
    ? await (admin as any)
        .from('supplier_bills')
        .select('id, vendor_name, description, bill_date, due_date, amount, paid_amount, status, currency_code')
        .eq('tenant_id', tenantId)
        .eq('supplier_id', id)
        .order('bill_date', { ascending: false })
        .limit(50)
    : { data: [] as any[] }

  const expenseAccounts = accounts
    .filter((a) => a.type === 'expense')
    .map((a) => ({ id: a.id, code: a.code, name: a.name }))
  const defaultAccount = expenseAccounts.find((a) => a.id === supplier.default_expense_account_id)

  const bills = (billRows ?? []) as any[]
  const totalOutstanding = bills
    .filter((b) => b.status === 'approved' || b.status === 'partial')
    .reduce((s, b) => s + Math.max(0, Number(b.amount) - Number(b.paid_amount)), 0)

  const newBillHref = `/accounting/ap/new?supplier=${supplier.id}`

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Suppliers', href: '/accounting/suppliers' }, { label: supplier.name }]}
        title={supplier.name}
        meta={supplier.is_active ? <StatusBadge status="active" /> : <StatusBadge status="inactive" />}
        description={supplier.is_active ? undefined : 'Inactive suppliers are hidden when you record a new bill.'}
        actions={
          <>
            <SupplierEditSheet supplier={supplier} expenseAccounts={expenseAccounts} />
            <Button asChild leadingIcon={<Plus />}>
              <Link href={newBillHref}>New bill</Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-labelledby="bills-title" className="min-w-0">
          <div className="mb-3 flex items-end justify-between gap-4">
            <h2 id="bills-title" className="text-base font-semibold text-text-primary">Bills</h2>
            <p className="text-sm text-text-secondary">
              You owe <Money value={totalOutstanding} className="font-semibold text-text-primary" />
            </p>
          </div>
          <TableCard>
            {bills.length === 0 ? (
              <EmptyState
                size="sm"
                icon={<FileText />}
                title="No bills from this supplier yet"
                description="Bills you record against this supplier show here with what is still owed."
                action={<Button asChild variant="secondary" leadingIcon={<Plus />}><Link href={newBillHref}>New bill</Link></Button>}
              />
            ) : (
              <>
                <div className="hidden md:block">
                  <Table caption={`Bills from ${supplier.name}`}>
                    <THead>
                      <TR>
                        <TH>Bill</TH>
                        <TH className="w-[120px]">Due</TH>
                        <TH className="w-[110px]">Status</TH>
                        <TH align="right" className="w-[140px]">Balance</TH>
                      </TR>
                    </THead>
                    <TBody>
                      {bills.map((b) => {
                        const bal = Math.max(0, Number(b.amount) - Number(b.paid_amount))
                        const href = `/accounting/ap/${b.id}`
                        return (
                          <TR key={b.id} href={href}>
                            <TD className="max-w-0">
                              <RowLink href={href} className="block truncate">{b.description}</RowLink>
                              <p className="text-[13px] text-text-tertiary">Billed {formatDate(b.bill_date)}</p>
                            </TD>
                            <TD muted className="num whitespace-nowrap">{formatDate(b.due_date)}</TD>
                            <TD><StatusBadge status={b.status} /></TD>
                            <TD align="right">{bal > 0 ? <Money value={bal} /> : <span className="text-text-placeholder">—</span>}</TD>
                          </TR>
                        )
                      })}
                    </TBody>
                  </Table>
                </div>
                <ul className="divide-y divide-border-muted md:hidden">
                  {bills.map((b) => {
                    const bal = Math.max(0, Number(b.amount) - Number(b.paid_amount))
                    return (
                      <ListRow
                        key={b.id}
                        href={`/accounting/ap/${b.id}`}
                        title={b.description}
                        subtitle={`Due ${formatDate(b.due_date)}`}
                        trailing={bal > 0 ? <Money value={bal} /> : 'Paid'}
                        meta={<StatusBadge status={b.status} />}
                      />
                    )
                  })}
                </ul>
              </>
            )}
          </TableCard>
        </section>

        <Card className="self-start">
          <CardHeader><CardTitle as="h2">Details</CardTitle></CardHeader>
          <CardContent>
            <DescriptionList
              items={[
                { label: 'Contact', value: supplier.contact_name },
                { label: 'Phone', value: supplier.phone ? <a className="text-brand-text hover:underline" href={`tel:${supplier.phone}`}>{supplier.phone}</a> : null },
                { label: 'Email', value: supplier.email ? <a className="break-all text-brand-text hover:underline" href={`mailto:${supplier.email}`}>{supplier.email}</a> : null },
                { label: 'Tax number', value: supplier.tin ? <span className="font-mono text-xs">{supplier.tin}</span> : null },
                { label: 'Terms', value: supplier.payment_terms_days ? `${supplier.payment_terms_days} days` : 'On receipt' },
                { label: 'Currency', value: supplier.default_currency === 'GHS' ? 'Ghana cedi' : <Badge tone="info">{supplier.default_currency}</Badge> },
                { label: 'Expense account', value: defaultAccount ? `${defaultAccount.code} · ${defaultAccount.name}` : 'Chosen per bill' },
                ...(supplier.address ? [{ label: 'Address', value: supplier.address }] : []),
              ]}
            />
            {supplier.notes && <p className="mt-4 border-t border-border-muted pt-3 text-sm text-text-secondary">{supplier.notes}</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
