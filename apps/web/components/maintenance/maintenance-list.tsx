'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Play } from 'lucide-react'

import { useBulkSelect, BulkActionBar } from '@/components/ui/bulk-select'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { PriorityIndicator, StatusBadge } from '@/components/ui/badge'
import { mrDisplayStatus } from '@/components/maintenance/status-word'
import { TableCard, Table, THead, TBody, TR, TH, TD, RowLink } from '@/components/ui/table'
import { toast } from '@/components/ui/toaster'
import { formatDate, toISODate } from '@/lib/format'
import { cn } from '@/lib/utils'

export interface MaintenanceRow {
  id:             string
  ref_number:     string
  title:          string
  description:    string | null
  priority:       string
  category:       string
  status:         string
  created_at:     string
  roomLabel:      string | null
  contractorName: string | null
}

/** "Today", "1 day", "12 days"; past two months, the date. */
export function ageLabel(createdAt: string, now: Date = new Date()): string {
  const from = toISODate(createdAt)
  if (!from) return '—'
  const days = Math.round((Date.parse(`${toISODate(now)}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
  if (days <= 0) return 'Today'
  if (days === 1) return '1 day'
  if (days < 60) return `${days} days`
  return formatDate(createdAt)
}

const CATEGORY_LABELS: Record<string, string> = { hvac: 'Air conditioning', pest_control: 'Pest control' }

export function categoryLabel(category: string | null | undefined): string {
  if (!category) return 'General'
  if (CATEGORY_LABELS[category]) return CATEGORY_LABELS[category]
  const t = category.replace(/[_-]+/g, ' ')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** Same next step as before: open → in progress → completed. */
export function nextStepFor(status: string): { status: string; label: string; done: string } | null {
  if (status === 'open') return { status: 'in_progress', label: 'Start', done: 'started' }
  if (status === 'in_progress') return { status: 'completed', label: 'Complete', done: 'completed' }
  return null
}

export function useAdvance(req: MaintenanceRow) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const next = nextStepFor(req.status)
  async function advance(e?: React.MouseEvent) {
    e?.preventDefault()
    e?.stopPropagation()
    if (!next) return
    setBusy(true)
    try {
      const res = await fetch(`/api/maintenance/${req.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: next.status }),
      })
      if (!res.ok) throw new Error('update failed')
      toast.success(`${req.ref_number} ${next.done}`)
      router.refresh()
    } catch {
      toast.error('Couldn’t update the work order', 'Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }
  return { next, busy, advance }
}

function NextStepButton({ req, className }: { req: MaintenanceRow; className?: string }) {
  const { next, busy, advance } = useAdvance(req)
  if (!next) return null
  return (
    <Button
      variant="ghost"
      size="sm"
      className={cn('text-text-primary', className)}
      leadingIcon={next.status === 'completed' ? <CheckCircle2 /> : <Play />}
      loading={busy}
      onClick={advance}
      aria-label={`${next.label} ${req.ref_number}`}
    >
      {next.label}
    </Button>
  )
}

export function MaintenanceList({
  requests,
  search,
  filters,
}: {
  requests: MaintenanceRow[]
  /** Search field; shares its row with Select on every width */
  search?: React.ReactNode
  /** Filter chips; their own row on phone, inline on desktop */
  filters?: React.ReactNode
}) {
  const bulk = useBulkSelect(requests.map((r) => r.id))

  return (
    <TableCard
      toolbar={
        <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:gap-3">
          {search && <div className="min-w-[10rem] flex-1 lg:max-w-xs lg:flex-none lg:basis-80">{search}</div>}
          {/* Icons hidden on phone so the search keeps room for its placeholder. */}
          <div className="ml-auto flex shrink-0 justify-end max-sm:[&_svg]:hidden lg:order-last">
            <BulkActionBar bulk={bulk} resource="maintenance_requests" itemNoun="request" />
          </div>
          {filters && <div className="w-full min-w-0 lg:w-auto lg:flex-1">{filters}</div>}
        </div>
      }
    >
      {/* Desktop and tablet: table */}
      <div className="hidden md:block">
        <Table caption="Work orders">
          <THead>
            <tr>
              {bulk.selectMode && (
                <TH className="w-10">
                  <Checkbox checked={bulk.allSelected} onCheckedChange={bulk.toggleAll} aria-label="Select all work orders" />
                </TH>
              )}
              <TH className="w-28">Priority</TH>
              <TH className="w-24">Ref</TH>
              <TH>Issue</TH>
              <TH className="w-40">Room</TH>
              <TH className="w-24">Age</TH>
              <TH className="w-32">Status</TH>
              <TH className="w-28"><span className="sr-only">Next step</span></TH>
            </tr>
          </THead>
          <TBody>
            {requests.map((req) => (
              <TR
                key={req.id}
                href={bulk.selectMode ? undefined : `/maintenance/${req.id}`}
                selected={bulk.selectMode && bulk.isSelected(req.id)}
                onClick={bulk.selectMode ? () => bulk.toggle(req.id) : undefined}
                className={cn(bulk.selectMode && 'cursor-pointer')}
              >
                {bulk.selectMode && (
                  <TD>
                    <Checkbox
                      checked={bulk.isSelected(req.id)}
                      onCheckedChange={() => bulk.toggle(req.id)}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`Select ${req.ref_number}`}
                    />
                  </TD>
                )}
                <TD><PriorityIndicator level={req.priority} /></TD>
                <TD>
                  {bulk.selectMode ? (
                    <span className="font-mono text-[13px] text-text-secondary">{req.ref_number}</span>
                  ) : (
                    <RowLink href={`/maintenance/${req.id}`} className="font-mono text-[13px] font-normal text-text-secondary">{req.ref_number}</RowLink>
                  )}
                </TD>
                <TD className="max-w-0">
                  <p className="line-clamp-2 font-medium text-text-primary">{req.title}</p>
                  <p className="truncate text-[13px] text-text-tertiary">
                    {categoryLabel(req.category)}
                    {req.contractorName ? ` · ${req.contractorName}` : ''}
                  </p>
                </TD>
                <TD muted className="whitespace-nowrap">{req.roomLabel ?? 'Common area'}</TD>
                <TD muted className="num whitespace-nowrap" title={formatDate(req.created_at)}>{ageLabel(req.created_at)}</TD>
                <TD><StatusBadge status={mrDisplayStatus(req.status)} /></TD>
                <TD actions>{!bulk.selectMode && <NextStepButton req={req} />}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </div>

      {/* Phone: rows */}
      <ul role="list" className="divide-y divide-border-muted md:hidden">
        {requests.map((req) => {
          const body = (
            <>
              {bulk.selectMode && (
                <Checkbox
                  checked={bulk.isSelected(req.id)}
                  onCheckedChange={() => bulk.toggle(req.id)}
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`Select ${req.ref_number}`}
                  className="mt-0.5"
                />
              )}
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0 text-[15px] font-medium leading-5 text-text-primary [overflow-wrap:anywhere]">{req.title}</span>
                  <StatusBadge status={mrDisplayStatus(req.status)} className="shrink-0" />
                </span>
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-[18px] text-text-tertiary">
                  <PriorityIndicator level={req.priority} />
                  <span className="font-mono">{req.ref_number}</span>
                  <span>{req.roomLabel ?? 'Common area'}</span>
                  <span>{ageLabel(req.created_at)}</span>
                </span>
              </span>
            </>
          )
          const cls = 'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-raised active:bg-surface-sunken'
          return (
            <li key={req.id}>
              {bulk.selectMode ? (
                <button type="button" onClick={() => bulk.toggle(req.id)} className={cn(cls, bulk.isSelected(req.id) && 'bg-brand-subtle/60')}>
                  {body}
                </button>
              ) : (
                <Link href={`/maintenance/${req.id}`} className={cls}>
                  {body}
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    </TableCard>
  )
}
