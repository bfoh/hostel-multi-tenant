import type { Metadata } from 'next'
import Link from 'next/link'
import { Receipt } from 'lucide-react'
import { notFound } from 'next/navigation'

import { getServerTenantId } from '@/lib/auth/tenant'
import { createAdminClient } from '@/lib/supabase/admin'
import { BillActionsPanel } from '@/components/accounting/bill-actions-panel'
import type { BillStatus } from '@/lib/data/ap'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DescriptionList } from '@/components/ui/description-list'
import { TableCard, Table, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { EmptyState } from '@/components/ui/feedback'
import { formatDate } from '@/lib/format'
import { enumLabel, methodLabel } from '@/components/accounting/ledger-labels'

export const metadata: Metadata = { title: 'Bill' }

export default async function BillDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const tenantId = await getServerTenantId()
  if (!tenantId) notFound()

  const supabase = createAdminClient()

  const [{ data: bill }, { data: payments }] = await Promise.all([
    (supabase as any)
      .from('supplier_bills')
      .select(`*, expense_account:chart_of_accounts(code, name)`)
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .maybeSingle(),
    (supabase as any)
      .from('supplier_bill_payments')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('bill_id', id)
      .order('paid_at', { ascending: false }),
  ])

  if (!bill) notFound()

  const balance = Math.max(0, Number(bill.amount) - Number(bill.paid_amount))
  const expenseAccount = Array.isArray(bill.expense_account) ? bill.expense_account[0] : bill.expense_account
  const pays = (payments ?? []) as any[]
  const foreign = bill.currency_code && bill.currency_code !== 'GHS' && bill.original_amount

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Bills', href: '/accounting/ap' }, { label: bill.bill_number ? `Bill ${bill.bill_number}` : bill.vendor_name }]}
        title={bill.vendor_name}
        meta={<StatusBadge status={bill.status} />}
        description={bill.description}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader><CardTitle as="h2">Bill details</CardTitle></CardHeader>
            <CardContent>
              <DescriptionList
                layout="grid"
                items={[
                  { label: 'Bill number', value: bill.bill_number },
                  { label: 'Category', value: enumLabel(bill.category) },
                  { label: 'Bill date', value: formatDate(bill.bill_date) },
                  { label: 'Due date', value: formatDate(bill.due_date) },
                  { label: 'Supplier contact', value: bill.vendor_contact },
                  { label: 'Expense account', value: expenseAccount ? `${expenseAccount.code} · ${expenseAccount.name}` : 'Usual account for the category' },
                  ...(foreign
                    ? [{
                        label: 'Billed in',
                        value: <>{bill.currency_code} {(Number(bill.original_amount) / 100).toLocaleString('en-GH', { minimumFractionDigits: 2 })} <span className="text-text-tertiary">at {Number(bill.fx_rate_used).toFixed(4)}</span></>,
                      }]
                    : []),
                  ...(bill.notes ? [{ label: 'Notes', value: bill.notes, full: true }] : []),
                ]}
              />
            </CardContent>
            <dl className="flex flex-col gap-2 rounded-b-[inherit] border-t border-border-muted bg-surface-raised px-4 py-3 sm:grid sm:grid-cols-3 sm:gap-6 sm:px-5">
              <div className="flex items-baseline justify-between gap-4 sm:block">
                <dt className="text-[13px] text-text-tertiary">Bill total</dt>
                <dd className="font-semibold sm:mt-0.5 text-text-primary"><Money value={bill.amount} /></dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 sm:block">
                <dt className="text-[13px] text-text-tertiary">Paid</dt>
                <dd className="font-semibold sm:mt-0.5 text-text-primary"><Money value={bill.paid_amount} /></dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 sm:block">
                <dt className="text-[13px] text-text-tertiary">Still owed</dt>
                <dd className="font-semibold sm:mt-0.5 text-text-primary"><Money value={balance} /></dd>
              </div>
            </dl>
          </Card>

          <section aria-labelledby="payments-title">
            <h2 id="payments-title" className="mb-3 text-base font-semibold text-text-primary">Payments</h2>
            <TableCard>
              {pays.length === 0 ? (
                <EmptyState
                  size="sm"
                  icon={<Receipt />}
                  title="No payments yet"
                  description={
                    bill.status === 'draft'
                      ? 'Approve the bill first, then record payments here as you make them.'
                      : 'Payments you record against this bill show here.'
                  }
                />
              ) : (
                <>
                  <div className="hidden sm:block">
                    <Table caption="Payments on this bill">
                      <THead>
                        <TR>
                          <TH>Date</TH>
                          <TH>Paid by</TH>
                          <TH>Reference</TH>
                          <TH align="right">Amount</TH>
                        </TR>
                      </THead>
                      <TBody>
                        {pays.map((p) => (
                          <TR key={p.id}>
                            <TD className="num whitespace-nowrap">{formatDate(p.paid_at)}</TD>
                            <TD>{methodLabel(p.payment_method)}</TD>
                            <TD muted>{p.reference ?? '—'}</TD>
                            <TD align="right"><Money value={p.amount} /></TD>
                          </TR>
                        ))}
                      </TBody>
                    </Table>
                  </div>
                  <ul className="divide-y divide-border-muted sm:hidden">
                    {pays.map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                        <div className="min-w-0">
                          <p className="text-[15px] font-medium text-text-primary">{methodLabel(p.payment_method)}</p>
                          <p className="truncate text-[13px] text-text-tertiary">{formatDate(p.paid_at)}{p.reference ? ` · ${p.reference}` : ''}</p>
                        </div>
                        <Money value={p.amount} className="shrink-0 text-sm font-medium" />
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </TableCard>
          </section>

          {bill.approval_entry_id && (
            <p className="text-[13px] text-text-tertiary">
              Approving this bill added it to your books.{' '}
              <Link href="/accounting/journal" className="font-medium text-brand-text hover:underline">See the journal</Link>
            </p>
          )}
        </div>

        <BillActionsPanel
          billId={bill.id}
          status={bill.status as BillStatus}
          outstanding={balance}
        />
      </div>
    </div>
  )
}
