'use client'

import { useId, useState } from 'react'
import {
  ChevronDown, Droplets, Zap, Wind, Building2, SprayCan, Armchair, Refrigerator, Bug, ShieldCheck, Wrench,
} from 'lucide-react'
import { StatusBadge } from '@/components/ui/badge'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { toast } from '@/components/ui/toaster'
import { formatRelative } from '@/lib/format'
import { PriorityIndicator } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface Request {
  id:          string
  title:       string
  category:    string
  priority:    string
  status:      string
  description: string | null
  created_at:  string
  rooms:       { room_number: string } | null
}

const STATUS_OPTIONS = [
  { value: 'open',        label: 'Open'        },
  { value: 'in_progress', label: 'In progress' },
  { value: 'completed',   label: 'Completed'   },
]

const CATEGORY_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  plumbing:     Droplets,
  electrical:   Zap,
  hvac:         Wind,
  structural:   Building2,
  cleaning:     SprayCan,
  furniture:    Armchair,
  appliance:    Refrigerator,
  pest_control: Bug,
  security:     ShieldCheck,
}

function categoryLabel(c: string) {
  if (c === 'hvac') return 'Air conditioning'
  const s = c.replace(/_/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/**
 * One maintenance request. Tap to expand the description and change the
 * status. `color` is accepted for older callers and ignored.
 */
export function MaintenanceCard({ req }: { req: Request; color?: string }) {
  const [status,   setStatus]  = useState(req.status)
  const [updating, setUpdating] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const panelId = useId()

  const room = req.rooms
  const Icon = CATEGORY_ICON[req.category] ?? Wrench

  async function changeStatus(newStatus: string) {
    if (newStatus === status) return
    setUpdating(true)
    try {
      await fetch(`/api/maintenance/${req.id}`, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ status: newStatus }),
      })
      setStatus(newStatus)
    } catch {
      toast.error('Couldn’t update the request', 'Check your connection and try again.')
    } finally {
      setUpdating(false)
    }
  }

  // Never a future time, even if the clock that stamped it runs ahead.
  const reported = new Date(Math.min(new Date(req.created_at).getTime(), Date.now()))
  const roomNo = room?.room_number ? String(room.room_number) : null
  // "A-103" reads on its own; a bare number needs "Room".
  const roomText = roomNo ? (/^\d+$/.test(roomNo) ? `Room ${roomNo}` : roomNo) : null
  // The one relative-time formatter, shared with the guest pages.
  const meta = [categoryLabel(req.category), formatRelative(reported)].join(' · ')

  return (
    <article className="overflow-hidden rounded-lg border border-border bg-surface">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
        aria-controls={panelId}
        className="flex min-h-16 w-full items-start gap-3 px-4 py-3.5 text-left transition-colors duration-fast hover:bg-surface-raised active:bg-surface-sunken focus-visible:outline-offset-[-2px]"
      >
        {/* Category icon stays neutral; the priority bars carry urgency */}
        <span aria-hidden="true" className="mt-0.5 flex shrink-0 items-center text-text-tertiary [&_svg]:size-5">
          <Icon />
        </span>
        <span className="min-w-0 flex-1">
          {/* Title gets the full width (two lines at most); room first, as staff look rooms up. */}
          <span className="line-clamp-2 text-[15px] font-medium leading-5 text-text-primary [text-wrap:pretty]">
            {roomText && <span className="num text-text-secondary">{roomText} · </span>}
            {req.title}
          </span>
          {/* Details row, as on the guest list: "▮▮▮ Urgent · Plumbing · 1d ago", then the status chip.
              The details never wrap; the chip drops to the next line only on very narrow screens. */}
          <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <span className="flex min-w-0 max-w-full items-center gap-1.5 overflow-hidden whitespace-nowrap text-[13px] leading-[18px] text-text-tertiary">
              <PriorityIndicator level={req.priority} className="text-[13px]" />
              <span aria-hidden="true">·</span>
              <span className="truncate" suppressHydrationWarning>{meta}</span>
            </span>
            <StatusBadge status={status} size="sm" className="ml-auto shrink-0" />
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            'mt-0.5 size-5 shrink-0 text-text-placeholder transition-transform duration-200 motion-reduce:transition-none',
            expanded && 'rotate-180',
          )}
        />
      </button>

      {expanded && (
        <div id={panelId} className="flex flex-col gap-3 border-t border-border-muted px-4 py-4">
          {req.description && (
            <p className="text-sm leading-5 text-text-secondary">{req.description}</p>
          )}
          <div className="flex flex-col gap-2">
            <p className="text-[13px] font-medium text-text-secondary">Status</p>
            <SegmentedControl
              aria-label="Request status"
              value={status}
              onValueChange={changeStatus}
              options={STATUS_OPTIONS.map((o) => ({ ...o, disabled: updating && o.value !== status }))}
            />
            {updating && <p className="text-[13px] text-text-tertiary" role="status">Saving…</p>}
          </div>
        </div>
      )}
    </article>
  )
}
