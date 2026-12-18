'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, MoreHorizontal, Play, RotateCcw, SkipForward, UserRound } from 'lucide-react'

import { Button, IconButton } from '@/components/ui/button'
import { PriorityIndicator, StatusBadge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { toast } from '@/components/ui/toaster'
import { formatDate, toISODate } from '@/lib/format'
import { cn } from '@/lib/utils'

export interface HkTask {
  id: string
  status: string
  priority: string
  due_by: string | null
  notes: string | null
  source: string
  rooms: { id: string; room_number: string; block: string | null } | null
  staff_profiles: { id: string; first_name: string; last_name: string } | null
}

type Step = { status: string; label: string; done: string; icon: React.ReactNode }

const START: Step = { status: 'in_progress', label: 'Start cleaning', done: 'cleaning started', icon: <Play /> }
const DONE: Step = { status: 'done', label: 'Mark done', done: 'marked done', icon: <CheckCircle2 /> }
const PASS: Step = { status: 'done', label: 'Pass inspection', done: 'passed inspection', icon: <CheckCircle2 /> }
const BACK: Step = { status: 'pending', label: 'Move back to Needs cleaning', done: 'moved back to Needs cleaning', icon: <RotateCcw /> }
const SKIP: Step = { status: 'skipped', label: 'Skip this task', done: 'skipped', icon: <SkipForward /> }

/** One big button for the likely next step; the other statuses the old row
 *  offered (pending, in progress, done, skipped) sit in the menu. */
function stepsFor(status: string): { primary: Step; others: Step[] } {
  if (status === 'pending') return { primary: START, others: [DONE, SKIP] }
  if (status === 'in_progress') return { primary: DONE, others: [BACK, SKIP] }
  // Waiting for inspection: same "done" status, named for what the checker does.
  return { primary: PASS, others: [START, BACK, SKIP] }
}

/** `due_by` is a calendar date. Compare calendar days in Accra time so a task
 *  due today reads "Due today", not "overdue". Timestamps are tolerated too. */
export function dueLabel(
  dueBy: string | null,
  now: Date = new Date(),
): { text: string; overdue: boolean; today: boolean } | null {
  if (!dueBy) return null
  const due = /^\d{4}-\d{2}-\d{2}$/.test(dueBy) ? dueBy : toISODate(dueBy)
  if (!due) return null
  const days = Math.round((Date.parse(`${due}T00:00:00Z`) - Date.parse(`${toISODate(now)}T00:00:00Z`)) / 86_400_000)
  if (days < 0) return { text: days === -1 ? 'Overdue by 1 day' : `Overdue by ${-days} days`, overdue: true, today: false }
  if (days === 0) return { text: 'Due today', overdue: false, today: true }
  if (days === 1) return { text: 'Due tomorrow', overdue: false, today: false }
  return { text: `Due ${formatDate(due, 'weekday')}`, overdue: false, today: false }
}

const SOURCE_LABEL: Record<string, string> = {
  checkout: 'After check-out',
  arrival: 'Before arrival',
  request: 'Guest request',
  routine: 'Routine',
}

/**
 * A housekeeping task as a card: room number first and large, then priority,
 * due date, why it exists and who has it; one big next-step button.
 * `showStatus` is off on the desktop board, where the column says it.
 */
export function HkTaskRow({
  task,
  showStatus = true,
  strong = false,
  className,
}: {
  task: HkTask
  showStatus?: boolean
  /** Make every next step a filled button (phone list, where it is the main action) */
  strong?: boolean
  className?: string
}) {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)

  const room = task.rooms
  const roomName = room ? `Room ${room.room_number}` : 'Task'
  const assignee = task.staff_profiles
  const due = dueLabel(task.due_by)
  const { primary, others } = stepsFor(task.status)
  const source = SOURCE_LABEL[task.source]

  async function updateStatus(step: Step) {
    setBusy(step.status)
    try {
      const res = await fetch(`/api/housekeeping/tasks/${task.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: step.status }),
      })
      if (!res.ok) throw new Error('update failed')
      toast.success(`${roomName} ${step.done}`)
      router.refresh()
    } catch {
      toast.error('Couldn’t update the task', 'Check your connection and try again.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <article aria-label={roomName} className={cn('flex flex-col gap-3 rounded-lg border border-border bg-surface p-4', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xl font-semibold leading-7 tracking-[-0.015em] text-text-primary">{room?.room_number ?? 'No room'}</p>
          <p className="text-[13px] leading-[18px] text-text-tertiary">
            {[room?.block ? `Block ${room.block}` : null, source].filter(Boolean).join(' · ') || 'Cleaning task'}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          {showStatus && <StatusBadge status={task.status} domain="housekeeping" />}
          <PriorityIndicator level={task.priority} />
        </div>
      </div>

      {task.notes && <p className="text-sm leading-5 text-text-primary">{task.notes}</p>}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-[18px]">
        {due && (
          <span className={cn('font-medium', due.overdue ? 'text-danger' : due.today ? 'text-text-primary' : 'text-text-secondary')}>
            {due.text}
          </span>
        )}
        <span className="inline-flex items-center gap-1 text-text-tertiary">
          <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
          {assignee ? `${assignee.first_name} ${assignee.last_name}` : 'Unassigned'}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <Button
          className="flex-1"
          size="lg"
          variant={strong || primary.status === 'done' ? 'primary' : 'secondary'}
          leadingIcon={primary.icon}
          loading={busy === primary.status}
          disabled={!!busy && busy !== primary.status}
          onClick={() => updateStatus(primary)}
        >
          {primary.label}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconButton label={`More actions for ${roomName}`} icon={<MoreHorizontal />} variant="secondary" size="lg" disabled={!!busy} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {others.map((o) => (
              <DropdownMenuItem key={o.status} icon={o.icon} onSelect={() => updateStatus(o)}>
                {o.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </article>
  )
}
