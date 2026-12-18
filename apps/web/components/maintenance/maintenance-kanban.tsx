'use client'

import Link from 'next/link'
import { CheckCircle2, Play } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { PriorityIndicator, StatusBadge } from '@/components/ui/badge'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { ageLabel, categoryLabel, useAdvance, type MaintenanceRow } from './maintenance-list'

const COLUMNS: Array<{ key: 'open' | 'in_progress' | 'completed'; label: string; dot: string; statuses: string[] }> = [
  { key: 'open',        label: 'Open',        dot: 'bg-warning-solid', statuses: ['open'] },
  { key: 'in_progress', label: 'In progress', dot: 'bg-info-solid',    statuses: ['in_progress', 'on_hold'] },
  { key: 'completed',   label: 'Completed',   dot: 'bg-success-solid', statuses: ['completed', 'resolved'] },
]

/**
 * Board view of maintenance_requests, an alternative to the list. Cancelled
 * requests are left out; on hold sits in In progress with its own badge.
 * Cards use the same anatomy as the list rows.
 */
export function MaintenanceKanban({ requests }: { requests: MaintenanceRow[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {COLUMNS.map((col) => {
        const items = requests.filter((r) => col.statuses.includes(r.status))
        return (
          <section key={col.key} aria-label={col.label} className="flex min-w-0 flex-col rounded-lg bg-surface-sunken p-2">
            <h3 className="mb-2 flex items-center gap-2 px-2 pt-1 text-sm font-semibold text-text-primary">
              <span className={cn('size-2 rounded-full', col.dot)} aria-hidden="true" />
              {col.label}
              <span className="num font-normal text-text-tertiary">{items.length}</span>
            </h3>
            <div className="flex flex-col gap-2">
              {items.length === 0 ? (
                <p className="rounded-md border border-dashed border-border-strong px-3 py-6 text-center text-[13px] text-text-tertiary">
                  Nothing here
                </p>
              ) : (
                items.map((req) => <KanbanCard key={req.id} req={req} />)
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function KanbanCard({ req }: { req: MaintenanceRow }) {
  const { next, busy, advance } = useAdvance(req)

  return (
    <article className="relative rounded-lg border border-border bg-surface p-3 transition-colors duration-fast hover:border-border-strong">
      <div className="flex items-center justify-between gap-2">
        <PriorityIndicator level={req.priority} />
        {req.status === 'on_hold' && <StatusBadge status="on_hold" />}
      </div>
      <Link
        href={`/maintenance/${req.id}`}
        className="mt-2 block text-sm font-medium leading-5 text-text-primary after:absolute after:inset-0 after:content-[''] hover:underline underline-offset-4"
      >
        <span className="line-clamp-2">{req.title}</span>
      </Link>
      <p className="mt-1 text-[13px] leading-[18px] text-text-tertiary">
        <span className="font-mono">{req.ref_number}</span> · {req.roomLabel ?? 'Common area'} · {categoryLabel(req.category)}
      </p>
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="num text-[13px] text-text-tertiary" title={formatDate(req.created_at)}>{ageLabel(req.created_at)}</span>
        {next && (
          <Button
            variant="secondary"
            size="xs"
            className="relative z-[1]"
            leadingIcon={next.status === 'completed' ? <CheckCircle2 /> : <Play />}
            loading={busy}
            onClick={advance}
            aria-label={`${next.label} ${req.ref_number}`}
          >
            {next.label}
          </Button>
        )}
      </div>
    </article>
  )
}
