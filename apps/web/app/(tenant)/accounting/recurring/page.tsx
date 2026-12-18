import type { Metadata } from 'next'
import Link from 'next/link'
import { Plus, Repeat } from 'lucide-react'

import { getRecurringBills, getRecurringJournals } from '@/lib/data/recurring'
import { RecurringGenerateButton } from '@/components/accounting/recurring-generate-button'
import { DeleteRecurringButton } from '@/components/accounting/delete-recurring-button'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { TableCard, Table, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { EmptyState } from '@/components/ui/feedback'
import { formatDate } from '@/lib/format'

export const metadata: Metadata = { title: 'Recurring' }

const FREQ_LABEL: Record<string, string> = {
  monthly:   'Monthly',
  quarterly: 'Every 3 months',
  yearly:    'Yearly',
}

function NextRun({ date, isDue, active = true }: { date: string; isDue: boolean; active?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="num whitespace-nowrap text-text-primary">{formatDate(date)}</span>
      {!active ? <Badge>Paused</Badge> : isDue ? <Badge tone="warning" dot>Due</Badge> : null}
    </div>
  )
}

export default async function RecurringPage() {
  const [bills, journals] = await Promise.all([
    getRecurringBills(),
    getRecurringJournals(),
  ])

  const dueBillsCount    = bills.filter((b) => b.isDue).length
  const dueJournalsCount = journals.filter((j) => j.isDue).length

  return (
    <div>
      <PageHeader
        title="Recurring"
        description="Templates for costs that repeat, such as rent, internet or prepaid insurance. When a template is due, run it to create the bill or journal entry."
        actions={<RecurringGenerateButton dueCount={dueBillsCount + dueJournalsCount} />}
      />

      <section aria-labelledby="rb-title" className="mb-8">
        <SectionHeader
          className="flex-col items-start gap-2 sm:flex-row sm:items-end"
          title={<span id="rb-title">Recurring bills</span>}
          description={`${bills.length} ${bills.length === 1 ? 'template' : 'templates'} · ${dueBillsCount} due now. Bills are created as drafts for you to approve.`}
          actions={
            <Button asChild variant="secondary" size="sm" leadingIcon={<Plus />}>
              <Link href="/accounting/recurring/bills/new">New bill template</Link>
            </Button>
          }
        />
        <TableCard>
          {bills.length === 0 ? (
            <EmptyState
              size="sm"
              icon={<Repeat />}
              title="No recurring bills"
              description="Add one for rent, internet or anything you are billed for on a schedule."
            />
          ) : (
            <>
              <div className="hidden md:block">
                <Table caption="Recurring bill templates">
                  <THead>
                    <TR>
                      <TH>Supplier and description</TH>
                      <TH className="w-[140px]">Repeats</TH>
                      <TH className="w-[170px]">Next run</TH>
                      <TH align="right" className="w-[140px]">Amount</TH>
                      <TH className="w-12"><span className="sr-only">Actions</span></TH>
                    </TR>
                  </THead>
                  <TBody>
                    {bills.map((b) => (
                      <TR key={b.id}>
                        <TD className="max-w-0">
                          <p className="truncate font-medium text-text-primary">{b.supplier_name ?? b.vendor_name}</p>
                          <p className="truncate text-[13px] text-text-tertiary">{b.description}</p>
                        </TD>
                        <TD muted>{FREQ_LABEL[b.frequency] ?? b.frequency}</TD>
                        <TD><NextRun date={b.next_run_date} isDue={b.isDue} active={b.is_active} /></TD>
                        <TD align="right"><Money value={b.amount} /></TD>
                        <TD actions><DeleteRecurringButton id={b.id} kind="bills" name={b.description} /></TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </div>
              <ul className="divide-y divide-border-muted md:hidden">
                {bills.map((b) => (
                  <li key={b.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium text-text-primary">{b.supplier_name ?? b.vendor_name}</p>
                      <p className="truncate text-[13px] text-text-tertiary">{FREQ_LABEL[b.frequency] ?? b.frequency} · next {formatDate(b.next_run_date)}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Money value={b.amount} className="text-sm font-medium" />
                      {!b.is_active ? <Badge>Paused</Badge> : b.isDue ? <Badge tone="warning" dot>Due</Badge> : null}
                    </div>
                    <DeleteRecurringButton id={b.id} kind="bills" name={b.description} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </TableCard>
      </section>

      <section aria-labelledby="rj-title">
        <SectionHeader
          className="flex-col items-start gap-2 sm:flex-row sm:items-end"
          title={<span id="rj-title">Recurring journal entries</span>}
          description={`${journals.length} ${journals.length === 1 ? 'template' : 'templates'} · ${dueJournalsCount} due now. Use these to spread prepaid costs or record accruals each month.`}
          actions={
            <Button asChild variant="secondary" size="sm" leadingIcon={<Plus />}>
              <Link href="/accounting/recurring/journals/new">New journal template</Link>
            </Button>
          }
        />
        <TableCard>
          {journals.length === 0 ? (
            <EmptyState
              size="sm"
              icon={<Repeat />}
              title="No recurring journal entries"
              description="Useful for spreading a yearly cost, such as insurance, across the months it covers."
            />
          ) : (
            <>
              <div className="hidden md:block">
                <Table caption="Recurring journal templates">
                  <THead>
                    <TR>
                      <TH>Name</TH>
                      <TH className="w-[140px]">Repeats</TH>
                      <TH className="w-[170px]">Next run</TH>
                      <TH align="right" className="w-[140px]">Amount</TH>
                      <TH className="w-12"><span className="sr-only">Actions</span></TH>
                    </TR>
                  </THead>
                  <TBody>
                    {journals.map((j) => {
                      const total = j.lines.filter((l) => l.side === 'debit').reduce((s, l) => s + l.amount, 0)
                      return (
                        <TR key={j.id}>
                          <TD className="max-w-0">
                            <p className="truncate font-medium text-text-primary">{j.name}</p>
                            <p className="truncate text-[13px] text-text-tertiary">{j.description} · {j.lines.length} lines</p>
                          </TD>
                          <TD muted>{FREQ_LABEL[j.frequency] ?? j.frequency}</TD>
                          <TD><NextRun date={j.next_run_date} isDue={j.isDue} active={j.is_active} /></TD>
                          <TD align="right"><Money value={total} /></TD>
                          <TD actions><DeleteRecurringButton id={j.id} kind="journals" name={j.name} /></TD>
                        </TR>
                      )
                    })}
                  </TBody>
                </Table>
              </div>
              <ul className="divide-y divide-border-muted md:hidden">
                {journals.map((j) => {
                  const total = j.lines.filter((l) => l.side === 'debit').reduce((s, l) => s + l.amount, 0)
                  return (
                    <li key={j.id} className="flex items-center gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-medium text-text-primary">{j.name}</p>
                        <p className="truncate text-[13px] text-text-tertiary">{FREQ_LABEL[j.frequency] ?? j.frequency} · next {formatDate(j.next_run_date)}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <Money value={total} className="text-sm font-medium" />
                        {!j.is_active ? <Badge>Paused</Badge> : j.isDue ? <Badge tone="warning" dot>Due</Badge> : null}
                      </div>
                      <DeleteRecurringButton id={j.id} kind="journals" name={j.name} />
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </TableCard>
      </section>
    </div>
  )
}
