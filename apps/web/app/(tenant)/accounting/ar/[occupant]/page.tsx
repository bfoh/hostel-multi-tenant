import type { Metadata } from 'next'
import Link from 'next/link'
import { FileText } from 'lucide-react'
import { notFound } from 'next/navigation'

import { getCustomerStatement } from '@/lib/data/customer-statement'
import { ExportCsvButton } from '@/components/accounting/export-csv-button'
import { SendReminderButton } from '@/components/accounting/send-reminder-button'
import { PageHeader } from '@/components/ui/page-header'
import { Badge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { StatStrip, Stat } from '@/components/ui/stat'
import { TableCard, Table, THead, TBody, TFoot, TR, TH, TD } from '@/components/ui/table'
import { EmptyState } from '@/components/ui/feedback'
import { formatDate } from '@/lib/format'

export const metadata: Metadata = { title: 'Guest statement' }

export default async function CustomerStatementPage({
  params,
  searchParams,
}: {
  params:       Promise<{ occupant: string }>
  searchParams: Promise<{ from?: string; to?: string }>
}) {
  const { occupant: occupantId } = await params
  const sp = await searchParams

  const statement = await getCustomerStatement(occupantId, sp.from, sp.to)
  if (!statement) notFound()

  const csvRows = statement.lines.map((l) => [
    l.date, l.kind, l.reference, l.description,
    l.charge   ? (l.charge   / 100).toFixed(2) : '',
    l.payment  ? (l.payment  / 100).toFixed(2) : '',
    (l.balance / 100).toFixed(2),
  ])

  const o = statement.occupant
  const name = `${o.first_name} ${o.last_name}`
  const closing = statement.closingBalance
  const contact = [o.phone, o.email, o.institution, o.student_id ? `ID ${o.student_id}` : null].filter(Boolean).join(' · ')

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Receivables', href: '/accounting/ar' }, { label: name }]}
        title={name}
        description={
          <>
            Statement of account for this year, up to <span className="font-medium text-text-primary">{formatDate(statement.asOf)}</span>.
            {contact && <span className="mt-1 block text-[13px] text-text-tertiary">{contact}</span>}
          </>
        }
        actions={
          <>
            <ExportCsvButton
              filename={`statement-${o.last_name}-${statement.asOf}`}
              headers={['Date', 'Kind', 'Reference', 'Description', 'Charge (GHS)', 'Payment (GHS)', 'Balance (GHS)']}
              rows={csvRows}
            />
            {closing > 0 && <SendReminderButton occupantId={occupantId} balance={closing} />}
          </>
        }
      />

      <StatStrip className="mb-6" columns={4}>
        <Stat label="Opening balance" value={<Money value={statement.openingBalance} />} />
        <Stat label="Charged" value={<Money value={statement.charges} />} />
        <Stat label="Paid" value={<Money value={statement.payments} />} />
        <Stat
          label="Closing balance"
          value={<Money value={closing} />}
          hint={closing > 0 ? 'Still owed' : closing < 0 ? 'In credit' : 'Settled'}
          tone={closing > 0 ? 'danger' : 'default'}
        />
      </StatStrip>

      <TableCard>
        {statement.lines.length === 0 ? (
          <EmptyState icon={<FileText />} title="No activity in this period" description="Invoices and payments for this guest show here." />
        ) : (
          <>
            <div className="hidden md:block">
              <Table caption={`Statement for ${name}`}>
                <THead>
                  <TR>
                    <TH className="w-[116px]">Date</TH>
                    <TH>Description</TH>
                    <TH align="right" className="w-[124px]">Charge</TH>
                    <TH align="right" className="w-[124px]">Payment</TH>
                    <TH align="right" className="w-[132px]">Balance</TH>
                  </TR>
                </THead>
                <TBody>
                  <TR className="bg-surface-raised/60">
                    <TD colSpan={4} muted>Opening balance</TD>
                    <TD align="right"><Money value={statement.openingBalance} /></TD>
                  </TR>
                  {statement.lines.map((l, i) => (
                    <TR key={i}>
                      <TD className="num whitespace-nowrap" muted>{formatDate(l.date)}</TD>
                      <TD className="max-w-0">
                        <div className="flex min-w-0 items-center gap-2">
                          <Badge tone={l.kind === 'invoice' ? 'neutral' : 'success'}>{l.kind === 'invoice' ? 'Invoice' : 'Payment'}</Badge>
                          <span className="truncate text-text-primary first-letter:uppercase">{l.description}</span>
                        </div>
                        <p className="font-mono text-xs text-text-tertiary">
                          {l.link ? <Link href={l.link} className="hover:text-text-primary hover:underline">{l.reference}</Link> : l.reference}
                        </p>
                      </TD>
                      <TD align="right">{l.charge > 0 ? <Money value={l.charge} /> : <span className="text-text-placeholder">—</span>}</TD>
                      <TD align="right">{l.payment > 0 ? <Money value={l.payment} /> : <span className="text-text-placeholder">—</span>}</TD>
                      <TD align="right" className="font-medium"><Money value={l.balance} /></TD>
                    </TR>
                  ))}
                </TBody>
                <TFoot>
                  <TR className="hover:bg-transparent">
                    <TD colSpan={2}>Closing balance</TD>
                    <TD align="right"><Money value={statement.charges} /></TD>
                    <TD align="right"><Money value={statement.payments} /></TD>
                    <TD align="right" className={closing > 0 ? '!text-danger' : undefined}><Money value={closing} /></TD>
                  </TR>
                </TFoot>
              </Table>
            </div>
            <ul className="divide-y divide-border-muted md:hidden">
              {statement.lines.map((l, i) => (
                <li key={i} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium text-text-primary first-letter:uppercase">{l.description}</p>
                    <p className="truncate text-[13px] text-text-tertiary">{formatDate(l.date)} · {l.kind === 'invoice' ? 'Invoice' : 'Payment'} {l.reference}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-medium text-text-primary">
                      {l.payment > 0 ? <Money value={-l.payment} /> : <Money value={l.charge} />}
                    </p>
                    <p className="text-[13px] text-text-tertiary">Balance <Money value={l.balance} /></p>
                  </div>
                </li>
              ))}
              <li className="flex items-center justify-between bg-surface-raised px-4 py-3 text-sm font-semibold text-text-primary">
                <span>Closing balance</span>
                <Money value={closing} className={closing > 0 ? 'text-danger' : undefined} />
              </li>
            </ul>
          </>
        )}
      </TableCard>
    </div>
  )
}
