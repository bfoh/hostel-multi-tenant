import type { Metadata } from 'next'
import Link from 'next/link'
import { CheckCircle2 } from 'lucide-react'

import { getAgingReport, AGING_BUCKETS, type AgingBucketId, type AgingReport } from '@/lib/data/ar-aging'
import { ExportCsvButton } from '@/components/accounting/export-csv-button'
import { SendReminderButton } from '@/components/accounting/send-reminder-button'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Money } from '@/components/ui/money'
import { StatStrip, Stat } from '@/components/ui/stat'
import { LinkTabs } from '@/components/ui/tabs'
import { TableCard, Table, THead, TBody, TR, TH, TD, RowLink } from '@/components/ui/table'
import { ListRow } from '@/components/ui/list-row'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Receivables' }

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** Age as plain text; red only once it is past 60 days. */
function Age({ days }: { days: number }) {
  if (days <= 0) return <span className="text-text-tertiary">Not yet due</span>
  return <span className={cn('num', days > 60 ? 'font-medium text-danger' : 'text-text-primary')}>{plural(days, 'day')}</span>
}

export default async function AccountsReceivablePage({
  searchParams,
}: {
  searchParams: Promise<{ bucket?: AgingBucketId; view?: 'invoices' | 'customers' }>
}) {
  const sp = await searchParams
  const view = sp.view ?? 'customers'
  const bucketFilter = sp.bucket

  const report = await getAgingReport()

  if (!report) {
    return (
      <ErrorState title="Receivables aren’t available" description="We couldn’t work out which property you are signed in to. Reload the page, or sign in again." />
    )
  }

  const filteredInvoices = bucketFilter
    ? report.invoices.filter((i) => i.bucket === bucketFilter)
    : report.invoices

  const filteredCustomers = bucketFilter
    ? report.customers.filter((c) => c.bucketTotals[bucketFilter] > 0)
    : report.customers

  const csvRows = report.invoices.map((i) => [
    i.booking_ref ?? '',
    i.occupant ? `${i.occupant.first_name} ${i.occupant.last_name}` : '',
    i.check_in_date ?? '',
    i.daysOverdue.toString(),
    AGING_BUCKETS.find((b) => b.id === i.bucket)?.label ?? '',
    (i.final_amount / 100).toFixed(2),
    (i.paid_amount / 100).toFixed(2),
    (i.balance / 100).toFixed(2),
  ])

  const withBucket = (v: string) => `/accounting/ar?view=${v}${bucketFilter ? `&bucket=${bucketFilter}` : ''}`
  const activeBucket = AGING_BUCKETS.find((b) => b.id === bucketFilter)

  return (
    <div>
      <PageHeader
        title="Receivables"
        description={<>Money guests still owe you, grouped by how long since check-in. As at <span className="font-medium text-text-primary">{formatDate(report.asOf)}</span>.</>}
        actions={
          <ExportCsvButton
            filename={`ar-aging-${report.asOf}`}
            headers={['Booking ref', 'Customer', 'Due date', 'Days overdue', 'Bucket', 'Total (GHS)', 'Paid (GHS)', 'Balance (GHS)']}
            rows={csvRows}
          />
        }
      />

      <StatStrip className="mb-2" columns={3}>
        <Stat
          label="Owed to you"
          value={<Money value={report.totalOutstanding} />}
          hint={`${plural(report.invoices.length, 'invoice')} · ${plural(report.customers.length, 'guest')}`}
          href={bucketFilter ? `/accounting/ar?view=${view}` : undefined}
        />
        {AGING_BUCKETS.map((b) => {
          const total = report.bucketTotals[b.id]
          const count = report.bucketCounts[b.id]
          const active = bucketFilter === b.id
          const share = report.totalOutstanding > 0 ? Math.round((total / report.totalOutstanding) * 100) : 0
          const late = (b.id === '61_90' || b.id === '90_plus') && total > 0
          return (
            <Stat
              key={b.id}
              label={b.label}
              value={<Money value={total} />}
              hint={count > 0 ? `${plural(count, 'invoice')} · ${share}%` : 'None'}
              tone={late ? 'danger' : 'default'}
              href={active ? `/accounting/ar?view=${view}` : `/accounting/ar?bucket=${b.id}&view=${view}`}
              className={active ? 'bg-brand-subtle/50 shadow-[inset_0_-2px_0_hsl(var(--color-brand))] hover:bg-brand-subtle/60' : undefined}
            />
          )
        })}
      </StatStrip>
      <p className="mb-6 text-[13px] text-text-tertiary">Select an age group to show only those balances.</p>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <LinkTabs
          aria-label="View"
          active={withBucket(view)}
          items={[
            { href: withBucket('customers'), label: 'By guest', count: filteredCustomers.length },
            { href: withBucket('invoices'), label: 'By invoice', count: filteredInvoices.length },
          ]}
        />
        {activeBucket && (
          <p className="text-sm text-text-secondary">
            Showing {activeBucket.label.toLowerCase()} only ·{' '}
            <Link href={`/accounting/ar?view=${view}`} className="font-medium text-brand-text hover:underline">Show all</Link>
          </p>
        )}
      </div>

      {view === 'customers' ? (
        <CustomersTable customers={filteredCustomers} filtered={Boolean(bucketFilter)} />
      ) : (
        <InvoicesTable invoices={filteredInvoices} filtered={Boolean(bucketFilter)} />
      )}
    </div>
  )
}

/* ── Tables ─────────────────────────────────────────────────────────────── */

function NothingOwed({ filtered }: { filtered: boolean }) {
  return filtered ? (
    <EmptyState
      icon={<CheckCircle2 />}
      title="Nothing in this age group"
      description="No guest has a balance this old."
      action={<Button asChild variant="secondary"><Link href="/accounting/ar">Show all balances</Link></Button>}
    />
  ) : (
    <EmptyState icon={<CheckCircle2 />} title="Nobody owes you money" description="Every invoice is paid. Unpaid balances show here as soon as a guest falls behind." />
  )
}

function CustomersTable({
  customers,
  filtered,
}: {
  customers: AgingReport['customers']
  filtered: boolean
}) {
  if (customers.length === 0) return <TableCard><NothingOwed filtered={filtered} /></TableCard>

  return (
    <TableCard>
      <div className="hidden md:block">
        <Table caption="Balances by guest">
          <THead>
            <TR>
              <TH>Guest</TH>
              <TH align="right" className="w-[96px]">Invoices</TH>
              <TH align="right" className="w-[130px]">Oldest</TH>
              <TH align="right" className="w-[150px]">Owes</TH>
              <TH className="w-[110px]"><span className="sr-only">Actions</span></TH>
            </TR>
          </THead>
          <TBody>
            {customers.map((c) => {
              const href = `/accounting/ar/${c.occupant_id}`
              return (
                <TR key={c.occupant_id} href={href}>
                  <TD className="max-w-0">
                    <RowLink href={href}>{c.first_name} {c.last_name}</RowLink>
                    {(c.phone || c.email) && <p className="truncate text-[13px] text-text-tertiary">{[c.phone, c.email].filter(Boolean).join(' · ')}</p>}
                  </TD>
                  <TD align="right" muted>{c.invoiceCount}</TD>
                  <TD align="right"><Age days={c.oldestDaysOverdue} /></TD>
                  <TD align="right" className="font-medium"><Money value={c.totalOutstanding} /></TD>
                  <TD actions>
                    {c.oldestDaysOverdue > 0 && c.phone ? (
                      <SendReminderButton occupantId={c.occupant_id} balance={c.totalOutstanding} compact />
                    ) : null}
                  </TD>
                </TR>
              )
            })}
          </TBody>
        </Table>
      </div>
      <ul className="divide-y divide-border-muted md:hidden">
        {customers.map((c) => (
          <ListRow
            key={c.occupant_id}
            href={`/accounting/ar/${c.occupant_id}`}
            title={`${c.first_name} ${c.last_name}`}
            subtitle={
              c.oldestDaysOverdue > 0
                ? <>Oldest <Age days={c.oldestDaysOverdue} /> · {plural(c.invoiceCount, 'invoice')}</>
                : plural(c.invoiceCount, 'invoice')
            }
            trailing={<Money value={c.totalOutstanding} />}
          />
        ))}
      </ul>
    </TableCard>
  )
}

function InvoicesTable({
  invoices,
  filtered,
}: {
  invoices: AgingReport['invoices']
  filtered: boolean
}) {
  if (invoices.length === 0) return <TableCard><NothingOwed filtered={filtered} /></TableCard>

  return (
    <TableCard>
      <div className="hidden md:block">
        <Table caption="Open invoices by age">
          <THead>
            <TR>
              <TH>Invoice</TH>
              <TH className="w-[120px]">Check-in</TH>
              <TH align="right" className="w-[110px]">Overdue</TH>
              <TH align="right" className="w-[130px]">Invoiced</TH>
              <TH align="right" className="w-[130px]">Paid</TH>
              <TH align="right" className="w-[130px]">Owes</TH>
            </TR>
          </THead>
          <TBody>
            {invoices.map((inv) => {
              const href = `/invoices/${inv.id}`
              const name = inv.occupant ? `${inv.occupant.first_name} ${inv.occupant.last_name}` : 'Unknown guest'
              return (
                <TR key={inv.id} href={href}>
                  <TD className="max-w-0">
                    <RowLink href={href} className="truncate">{name}</RowLink>
                    <p className="font-mono text-xs text-text-tertiary">{inv.booking_ref ?? inv.id.slice(0, 8)}</p>
                  </TD>
                  <TD muted className="num whitespace-nowrap">{inv.check_in_date ? formatDate(inv.check_in_date) : '—'}</TD>
                  <TD align="right"><Age days={inv.daysOverdue} /></TD>
                  <TD align="right" muted><Money value={inv.final_amount} /></TD>
                  <TD align="right" muted><Money value={inv.paid_amount} /></TD>
                  <TD align="right" className="font-medium"><Money value={inv.balance} /></TD>
                </TR>
              )
            })}
          </TBody>
        </Table>
      </div>
      <ul className="divide-y divide-border-muted md:hidden">
        {invoices.map((inv) => (
          <ListRow
            key={inv.id}
            href={`/invoices/${inv.id}`}
            title={inv.occupant ? `${inv.occupant.first_name} ${inv.occupant.last_name}` : 'Unknown guest'}
            subtitle={<>{inv.booking_ref ?? inv.id.slice(0, 8)} · <Age days={inv.daysOverdue} /></>}
            trailing={<Money value={inv.balance} />}
          />
        ))}
      </ul>
    </TableCard>
  )
}
