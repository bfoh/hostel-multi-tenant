import type { Metadata } from 'next'
import Link from 'next/link'
import { FileText, Plus } from 'lucide-react'

import { getBills, getApSummary, getVendorBalances, openBillTabCount, type BillStatus } from '@/lib/data/ap'
import { ExportCsvButton } from '@/components/accounting/export-csv-button'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { StatStrip, Stat } from '@/components/ui/stat'
import { LinkTabs } from '@/components/ui/tabs'
import { TableCard, Table, THead, TBody, TR, TH, TD, RowLink } from '@/components/ui/table'
import { ListRow } from '@/components/ui/list-row'
import { EmptyState } from '@/components/ui/feedback'
import { formatDate } from '@/lib/format'
import { enumLabel } from '@/components/accounting/ledger-labels'

export const metadata: Metadata = { title: 'Bills' }

const STATUS_FILTERS: { id: 'open' | BillStatus | 'all'; label: string }[] = [
  { id: 'open',      label: 'Open'      },
  { id: 'draft',     label: 'Draft'     },
  { id: 'approved',  label: 'Approved'  },
  { id: 'partial',   label: 'Part paid' },
  { id: 'paid',      label: 'Paid'      },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'all',       label: 'All'       },
]

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

function dueNote(b: { daysUntilDue: number; status: BillStatus }) {
  const open = b.status === 'approved' || b.status === 'partial' || b.status === 'draft'
  if (!open) return null
  if (b.daysUntilDue < 0) return { text: `${plural(Math.abs(b.daysUntilDue), 'day')} overdue`, danger: true }
  if (b.daysUntilDue === 0) return { text: 'Due today', danger: false }
  if (b.daysUntilDue <= 7) return { text: `Due in ${plural(b.daysUntilDue, 'day')}`, danger: false }
  return null
}

export default async function AccountsPayablePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: 'open' | BillStatus | 'all' }>
}) {
  const { status = 'open' } = await searchParams

  const [bills, summary, vendors] = await Promise.all([
    getBills({ status }),
    getApSummary(),
    getVendorBalances(),
  ])

  const csvRows = bills.map((b) => [
    b.vendor_name,
    b.bill_number ?? '',
    b.bill_date,
    b.due_date,
    b.status,
    b.category,
    (b.amount / 100).toFixed(2),
    (b.paid_amount / 100).toFixed(2),
    (b.balance / 100).toFixed(2),
  ])

  const countFor = (id: string): number | undefined => {
    if (!summary) return undefined
    // Count what the Open tab lists (drafts included), not only approved bills.
    if (id === 'open') return openBillTabCount(summary.byStatus)
    if (id === 'all') return undefined
    return summary.byStatus[id as BillStatus]?.count
  }

  return (
    <div>
      <PageHeader
        title="Bills"
        description="Bills from your suppliers. Approve a bill, then record the payment when you pay it. Both are added to your books."
        actions={
          <>
            <ExportCsvButton
              filename="ap-bills"
              headers={['Vendor', 'Bill #', 'Bill date', 'Due date', 'Status', 'Category', 'Amount (GHS)', 'Paid (GHS)', 'Balance (GHS)']}
              rows={csvRows}
            />
            <Button asChild leadingIcon={<Plus />}>
              <Link href="/accounting/ap/new">New bill</Link>
            </Button>
          </>
        }
      />

      {summary && (
        <StatStrip className="mb-6" columns={4}>
          <Stat
            label="You owe"
            value={<Money value={summary.totalOutstanding} />}
            hint={
              summary.byStatus.draft.count > 0
                ? `${plural(summary.totalOpenBills, 'approved bill')} · drafts not included`
                : plural(summary.totalOpenBills, 'approved bill')
            }
          />
          <Stat
            label="Overdue"
            value={<Money value={summary.overdueAmount} />}
            hint={summary.overdueCount > 0 ? `${plural(summary.overdueCount, 'bill')} past due` : 'Nothing past due'}
            tone={summary.overdueAmount > 0 ? 'danger' : 'default'}
          />
          <Stat label="Due in the next 7 days" value={<Money value={summary.dueIn7DaysAmount} />} hint={plural(summary.dueIn7DaysCount, 'bill')} />
          <Stat
            label="Waiting for approval"
            value={<Money value={summary.byStatus.draft.amount} />}
            hint={plural(summary.byStatus.draft.count, 'draft')}
          />
        </StatStrip>
      )}

      <LinkTabs
        aria-label="Bill status"
        className="mb-4"
        active={`/accounting/ap?status=${status}`}
        items={STATUS_FILTERS.map((f) => ({ href: `/accounting/ap?status=${f.id}`, label: f.label, count: countFor(f.id) }))}
      />

      <TableCard>
        {bills.length === 0 ? (
          status === 'open' || status === 'all' ? (
            <EmptyState
              icon={<FileText />}
              title={status === 'open' ? 'No open bills' : 'No bills yet'}
              description={status === 'open' ? 'Every bill is paid or cancelled. New bills from suppliers show here until they are paid.' : 'Record a bill when a supplier invoices you, so you know what you owe and when.'}
              action={<Button asChild leadingIcon={<Plus />}><Link href="/accounting/ap/new">New bill</Link></Button>}
            />
          ) : (
            <EmptyState
              icon={<FileText />}
              title={`No ${STATUS_FILTERS.find((f) => f.id === status)?.label.toLowerCase() ?? ''} bills`}
              description="Try another status."
              action={<Button asChild variant="secondary"><Link href="/accounting/ap?status=all">Show all bills</Link></Button>}
            />
          )
        ) : (
          <>
            <div className="hidden md:block">
              <Table caption="Supplier bills">
                <colgroup>
                  <col className="w-[34%]" />
                  <col />
                  <col className="w-[132px]" />
                  <col className="w-[112px]" />
                  <col className="w-[140px]" />
                </colgroup>
                <THead>
                  <TR>
                    <TH>Supplier</TH>
                    <TH>What for</TH>
                    <TH>Due</TH>
                    <TH>Status</TH>
                    <TH align="right">Balance</TH>
                  </TR>
                </THead>
                <TBody>
                  {bills.map((b) => {
                    const href = `/accounting/ap/${b.id}`
                    const note = dueNote(b)
                    return (
                      <TR key={b.id} href={href}>
                        <TD className="max-w-0">
                          <div className="flex min-w-0 items-center gap-2">
                            <RowLink href={href} className="truncate">{b.vendor_name}</RowLink>
                            {b.currency_code && b.currency_code !== 'GHS' && <Badge tone="info">{b.currency_code}</Badge>}
                          </div>
                          {b.bill_number && <p className="truncate text-[13px] text-text-tertiary">Bill {b.bill_number}</p>}
                        </TD>
                        <TD className="max-w-0">
                          <p className="truncate text-text-primary">{b.description}</p>
                          <p className="truncate text-[13px] text-text-tertiary">{enumLabel(b.category)}</p>
                        </TD>
                        <TD>
                          <p className="num whitespace-nowrap text-text-primary">{formatDate(b.due_date)}</p>
                          {note && <p className={note.danger ? 'text-[13px] font-medium text-danger' : 'text-[13px] text-text-tertiary'}>{note.text}</p>}
                        </TD>
                        <TD><StatusBadge status={b.status} /></TD>
                        <TD align="right">
                          {b.balance > 0 ? <Money value={b.balance} className="font-medium" /> : <span className="text-text-placeholder">—</span>}
                          {b.paid_amount > 0 && b.balance > 0 && (
                            <p className="text-[13px] text-text-tertiary"><Money value={b.paid_amount} /> paid</p>
                          )}
                        </TD>
                      </TR>
                    )
                  })}
                </TBody>
              </Table>
            </div>
            <ul className="divide-y divide-border-muted md:hidden">
              {bills.map((b) => {
                const note = dueNote(b)
                return (
                  <ListRow
                    key={b.id}
                    href={`/accounting/ap/${b.id}`}
                    title={b.vendor_name}
                    subtitle={
                      <>
                        <span className="block truncate">{b.description}</span>
                        <span className={note?.danger ? 'block font-medium text-danger' : 'block'}>
                          Due {formatDate(b.due_date)}{note ? ` · ${note.danger ? note.text : note.text.replace(/^Due /, '')}` : ''}
                        </span>
                      </>
                    }
                    trailing={b.balance > 0 ? <Money value={b.balance} /> : 'Paid'}
                    meta={<StatusBadge status={b.status} />}
                  />
                )
              })}
            </ul>
          </>
        )}
      </TableCard>

      {vendors.length > 0 && (
        <section aria-labelledby="who-you-owe" className="mt-8">
          <SectionHeader
            title={<span id="who-you-owe">Who you owe</span>}
            description="Approved bills not yet paid in full, largest balance first."
          />
          <ul role="list" className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface">
            {vendors.slice(0, 10).map((v) => (
              <ListRow
                key={v.vendor_name}
                title={v.vendor_name}
                subtitle={`${plural(v.openBillCount, 'bill')}${v.oldestDueDate ? ` · oldest due ${formatDate(v.oldestDueDate)}` : ''}`}
                trailing={<Money value={v.totalOutstanding} />}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
