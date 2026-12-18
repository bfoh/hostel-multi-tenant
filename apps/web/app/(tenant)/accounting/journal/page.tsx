import type { Metadata } from 'next'
import Link from 'next/link'
import { BookOpen, Plus } from 'lucide-react'

import { getJournalEntries, getChartOfAccounts } from '@/lib/data/accounting'
import { formatDate } from '@/lib/format'
import { JournalFilters } from '@/components/accounting/journal-filters'
import { VoidEntryButton } from '@/components/accounting/void-entry-button'
import { sourceLabel, JOURNAL_FILTER_SOURCES } from '@/components/accounting/ledger-labels'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { TableCard, Table, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { EmptyState } from '@/components/ui/feedback'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Journal' }

export default async function JournalPage({
  searchParams,
}: {
  searchParams: Promise<{ source?: string; from?: string; to?: string; account?: string }>
}) {
  const sp = await searchParams

  const [entries, accounts] = await Promise.all([
    getJournalEntries(100, 0, {
      source:    sp.source,
      dateFrom:  sp.from,
      dateTo:    sp.to,
      accountId: sp.account,
    }),
    getChartOfAccounts(),
  ])

  const activeAccount = sp.account ? accounts.find((a) => a.id === sp.account) : null
  const filtered = Boolean(sp.source || sp.from || sp.to || sp.account)

  return (
    <div>
      <PageHeader
        title="Journal"
        description={
          activeAccount
            ? <>Entries that touch <span className="font-medium text-text-primary">{activeAccount.code} · {activeAccount.name}</span>, newest first.</>
            : 'Every double-entry transaction, newest first. Payments, payroll and expenses post here on their own.'
        }
        actions={
          <Button asChild leadingIcon={<Plus />}>
            <Link href="/accounting/journal/new">New entry</Link>
          </Button>
        }
      />

      <JournalFilters
        accounts={accounts.map((a) => ({ id: a.id, code: a.code, name: a.name }))}
        sources={JOURNAL_FILTER_SOURCES.map((id) => ({ id, label: sourceLabel(id) }))}
        activeSource={sp.source}
        activeFrom={sp.from}
        activeTo={sp.to}
        activeAccount={sp.account}
      />

      {entries.length === 0 ? (
        <TableCard>
          {filtered ? (
            <EmptyState
              icon={<BookOpen />}
              title="No entries match these filters"
              description="Try a wider date range or another account."
              action={<Button variant="secondary" asChild><Link href="/accounting/journal">Clear filters</Link></Button>}
            />
          ) : (
            <EmptyState
              icon={<BookOpen />}
              title="No journal entries yet"
              description="Entries appear here when you record payments, payroll or expenses. You can also post one by hand."
              action={<Button asChild leadingIcon={<Plus />}><Link href="/accounting/journal/new">New entry</Link></Button>}
            />
          )}
        </TableCard>
      ) : (
        <TableCard>
          {/* Desktop and tablet: one table, each entry a group of rows */}
          <div className="hidden md:block">
            <Table caption="Journal entries" density="compact">
              <colgroup>
                <col className="w-[112px]" />
                <col />
                <col className="w-[136px]" />
                <col className="w-[136px]" />
                <col className="w-[52px]" />
              </colgroup>
              <THead>
                <TR>
                  <TH>Date</TH>
                  <TH>Entry and accounts</TH>
                  <TH align="right">Debit</TH>
                  <TH align="right">Credit</TH>
                  <TH><span className="sr-only">Actions</span></TH>
                </TR>
              </THead>
              {entries.map((entry) => {
                const total = entry.lines.reduce((s, l) => s + l.debit, 0)
                const isVoided = Boolean(entry.voided_at)
                return (
                  <TBody key={entry.id} className={cn('border-t border-border first:border-t-0', isVoided && 'text-text-tertiary')}>
                    <TR className="border-b-0 bg-surface-raised/50 hover:bg-surface-raised/50">
                      <TD className="num whitespace-nowrap pt-3 text-[13px] text-text-secondary">{formatDate(entry.entry_date)}</TD>
                      <TD className="pt-3">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className={cn('font-medium text-text-primary', isVoided && 'text-text-tertiary line-through')}>
                            {entry.description}
                          </span>
                          <Badge>{sourceLabel(entry.source)}</Badge>
                          {entry.reverses_entry_id && <Badge tone="warning">Reversal</Badge>}
                          {isVoided && <StatusBadge status="void" />}
                        </div>
                        {(entry.reference || (isVoided && entry.void_reason)) && (
                          <p className="mt-0.5 text-[13px] text-text-tertiary">
                            {entry.reference && <span className="whitespace-nowrap font-mono text-xs">{entry.reference}</span>}
                            {entry.reference && isVoided && entry.void_reason && ' · '}
                            {isVoided && entry.void_reason && <>Voided: {entry.void_reason}</>}
                          </p>
                        )}
                      </TD>
                      <TD colSpan={2} align="right" className="pt-3 text-[13px] text-text-tertiary">
                        Total <Money value={total} className={cn('ml-1 font-semibold text-text-primary', isVoided && 'text-text-tertiary line-through')} />
                      </TD>
                      <TD actions className="pt-3">
                        <VoidEntryButton entryId={entry.id} isVoided={isVoided} label={entry.description} />
                      </TD>
                    </TR>
                    {entry.lines.map((line, li) => {
                      const pad = li === entry.lines.length - 1 ? 'pb-3 pt-1.5' : 'py-1.5'
                      return (
                      <TR key={line.id} className="border-b-0 hover:bg-transparent">
                        <TD className={pad} />
                        <TD className={pad}>
                          <span className={cn('inline-flex gap-2', line.credit > 0 && line.debit === 0 && 'pl-6')}>
                            <span className="num w-10 shrink-0 text-[13px] text-text-tertiary">{line.account?.code}</span>
                            <span className="text-text-secondary">{line.account?.name ?? 'Unknown account'}</span>
                          </span>
                        </TD>
                        <TD align="right" className={pad}>
                          {line.debit > 0 ? <Money value={line.debit} /> : <span className="text-text-placeholder" aria-label="none">—</span>}
                        </TD>
                        <TD align="right" className={pad}>
                          {line.credit > 0 ? <Money value={line.credit} /> : <span className="text-text-placeholder" aria-label="none">—</span>}
                        </TD>
                        <TD className={pad} />
                      </TR>
                      )
                    })}
                  </TBody>
                )
              })}
            </Table>
          </div>

          {/* Phones: one block per entry with its lines underneath */}
          <ul className="divide-y divide-border md:hidden">
            {entries.map((entry) => {
              const total = entry.lines.reduce((s, l) => s + l.debit, 0)
              const isVoided = Boolean(entry.voided_at)
              return (
                <li key={entry.id} className="px-4 py-3">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className={cn('text-[15px] font-medium leading-5 text-text-primary', isVoided && 'text-text-tertiary line-through')}>
                        {entry.description}
                      </p>
                      <p className="mt-0.5 text-[13px] text-text-tertiary">
                        {formatDate(entry.entry_date)} · {sourceLabel(entry.source)}
                        {entry.reference && <> · <span className="whitespace-nowrap font-mono text-xs">{entry.reference}</span></>}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Money value={total} className="text-sm font-semibold text-text-primary" />
                      {isVoided && <StatusBadge status="void" />}
                      {entry.reverses_entry_id && <Badge tone="warning">Reversal</Badge>}
                    </div>
                    <div className="-mr-2 -mt-1">
                      <VoidEntryButton entryId={entry.id} isVoided={isVoided} label={entry.description} />
                    </div>
                  </div>
                  <dl className="mt-2 space-y-1 rounded-md bg-surface-raised px-3 py-2">
                    {entry.lines.map((line) => (
                      <div key={line.id} className="flex items-baseline justify-between gap-3 text-[13px]">
                        <dt className="min-w-0 truncate text-text-secondary">
                          <span className="num text-text-tertiary">{line.account?.code}</span> {line.account?.name}
                        </dt>
                        <dd className="shrink-0 text-text-primary">
                          <span className="mr-1.5 text-xs text-text-tertiary">{line.debit > 0 ? 'Debit' : 'Credit'}</span>
                          <Money value={line.debit > 0 ? line.debit : line.credit} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {isVoided && entry.void_reason && (
                    <p className="mt-1.5 text-[13px] text-text-tertiary">Voided: {entry.void_reason}</p>
                  )}
                </li>
              )
            })}
          </ul>
        </TableCard>
      )}
    </div>
  )
}
