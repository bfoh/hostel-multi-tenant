'use client'

import { useState, useTransition } from 'react'
import { CheckCircle, XCircle, Edit3, RotateCcw, ExternalLink, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/format'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Textarea } from '@/components/ui/input'
import { Money } from '@/components/ui/money'
import { EmptyState } from '@/components/ui/feedback'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { toast } from '@/components/ui/toaster'
import type { StatementRow } from '@/lib/data/reconciliation'

type Tab = 'all' | 'unmatched' | 'matched' | 'excluded' | 'manual'

const STATUS_BADGE: Record<StatementRow['status'], { label: string; tone: 'success' | 'warning' | 'neutral' | 'info' }> = {
  matched:   { label: 'Matched',      tone: 'success' },
  unmatched: { label: 'Needs review', tone: 'warning' },
  excluded:  { label: 'Left out',     tone: 'neutral' },
  manual:    { label: 'Checked by hand', tone: 'info' },
}

interface Props {
  rows: StatementRow[]
}

export function ReconReviewTable({ rows }: Props) {
  const [tab,    setTab]    = useState<Tab>('all')
  const [notes,  setNotes]  = useState<Record<string, string>>({})
  const [open,   setOpen]   = useState<string | null>(null)
  const [, start]           = useTransition()

  const filtered = tab === 'all' ? rows : rows.filter((r) => r.status === tab)

  const counts: Record<Tab, number> = {
    all:       rows.length,
    unmatched: rows.filter((r) => r.status === 'unmatched').length,
    matched:   rows.filter((r) => r.status === 'matched').length,
    excluded:  rows.filter((r) => r.status === 'excluded').length,
    manual:    rows.filter((r) => r.status === 'manual').length,
  }

  async function patch(id: string, status: StatementRow['status'], noteText?: string) {
    try {
      const res = await fetch(`/api/reconcile/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, notes: noteText ?? null }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        toast.error('Couldn’t update this line', typeof data.error === 'string' ? data.error : 'Please try again in a moment.')
        return
      }
    } catch {
      toast.error('Couldn’t update this line', 'Check your connection and try again.')
      return
    }
    // Reload to reflect updated data
    start(() => { window.location.reload() })
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'all',       label: 'All' },
    { key: 'unmatched', label: 'Needs review' },
    { key: 'matched',   label: 'Matched' },
    { key: 'manual',    label: 'By hand' },
    { key: 'excluded',  label: 'Left out' },
  ]

  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl
        aria-label="Show lines"
        value={tab}
        onValueChange={(v) => setTab(v as Tab)}
        options={tabs.map((t) => ({ value: t.key, label: t.label, count: counts[t.key] }))}
      />

      {filtered.length === 0 ? (
        <EmptyState size="sm" icon={<CheckCircle />} title="No lines here" description="Choose another group to see its lines." />
      ) : (
        <ul className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface">
          {filtered.map((row) => {
            const badge    = STATUS_BADGE[row.status]
            const isOpen   = open === row.id
            const noteText = notes[row.id] ?? row.notes ?? ''
            const panelId  = `recon-row-${row.id}`

            return (
              <li key={row.id} className="text-sm">
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : row.id)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className="flex min-h-[56px] w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-raised/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-text-primary">{row.description}</p>
                    <p className="truncate text-[13px] text-text-tertiary">
                      {formatDate(row.txn_date)}
                      {row.reference && <> · <span className="font-mono text-xs">{row.reference}</span></>}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    {row.credit > 0 && <Money value={row.credit} className="block font-semibold text-text-primary" />}
                    {row.debit > 0 && <Money value={-row.debit} className="block font-semibold text-text-primary" />}
                    <Badge tone={badge.tone} dot className="mt-1 sm:hidden">{badge.label}</Badge>
                  </div>
                  <Badge tone={badge.tone} dot className="hidden w-[132px] shrink-0 justify-center sm:inline-flex">{badge.label}</Badge>
                  <ChevronDown className={cn('size-4 shrink-0 text-text-tertiary transition-transform', isOpen && 'rotate-180')} aria-hidden="true" />
                </button>

                {isOpen && (
                  <div id={panelId} className="flex flex-col gap-3 border-t border-border-muted bg-surface-raised px-4 py-4">
                    {row.matched_entry_id && (
                      <a href={`/accounting/journal`} className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-brand-text hover:underline">
                        <ExternalLink className="size-4" aria-hidden="true" />
                        See the matching journal entry
                      </a>
                    )}

                    <Field label="Note" optional>
                      <Textarea
                        rows={2}
                        value={noteText}
                        onChange={(e) => setNotes((prev) => ({ ...prev, [row.id]: e.target.value }))}
                      />
                    </Field>

                    <div className="flex flex-wrap gap-2">
                      {row.status !== 'matched' && (
                        <Button size="sm" leadingIcon={<CheckCircle />} onClick={() => patch(row.id, 'matched', noteText)}>Mark as matched</Button>
                      )}
                      {row.status !== 'manual' && (
                        <Button size="sm" variant="secondary" leadingIcon={<Edit3 />} onClick={() => patch(row.id, 'manual', noteText)}>Checked by hand</Button>
                      )}
                      {row.status !== 'excluded' && (
                        <Button size="sm" variant="secondary" leadingIcon={<XCircle />} onClick={() => patch(row.id, 'excluded', noteText)}>Leave out</Button>
                      )}
                      {row.status !== 'unmatched' && (
                        <Button size="sm" variant="ghost" leadingIcon={<RotateCcw />} onClick={() => patch(row.id, 'unmatched', noteText)}>Back to review</Button>
                      )}
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
