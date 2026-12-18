'use client'

import { useState } from 'react'
import { Check, Play, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/badge'
import { taskState, isTaskOverdue, roomLabel, dueLabel } from '@/components/mobile-portal/task-utils'
import { PriorityIndicator } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { saveJson } from '@/lib/client/save-json'

interface Task {
  id:       string
  status:   string
  priority: string
  notes:    string | null
  due_date: string | null
  rooms:    { room_number: string; block: string | null } | null
}

/**
 * One housekeeping task, compact: the room and its one next step on the
 * first line (pending → "Start", outlined · in progress → "Mark done",
 * filled · done → a quiet tick), then status, priority and due date, then
 * the note. The button stays 44 px tall and about 120 px wide.
 * `color` is accepted for older callers and ignored.
 */
export function TaskCard({ task }: { task: Task; color?: string }) {
  const [status,   setStatus]  = useState(task.status)
  const [updating, setUpdating] = useState(false)

  async function markDone() {
    setUpdating(true)
    try {
      if (await saveJson(`/api/housekeeping/tasks/${task.id}`, { status: 'done' }, { what: 'the task' })) {
        setStatus('done')
      }
    } finally {
      setUpdating(false)
    }
  }

  async function markInProgress() {
    setUpdating(true)
    try {
      if (await saveJson(`/api/housekeeping/tasks/${task.id}`, { status: 'in_progress' }, { what: 'the task' })) {
        setStatus('in_progress')
      }
    } finally {
      setUpdating(false)
    }
  }

  const state    = taskState(status)
  const isDone   = state === 'done'
  const title    = roomLabel(task.rooms)
  const overdue  = isTaskOverdue({ status, due_date: task.due_date })
  const due      = dueLabel(task.due_date, overdue)
  const showAction = state === 'pending' || state === 'in_progress'

  return (
    <article
      aria-label={title}
      className={cn(
        'rounded-lg border bg-surface px-4 py-3',
        overdue ? 'border-danger-border' : 'border-border',
        isDone && 'bg-surface-raised',
      )}
    >
      {/* Room and its one next step on the first line */}
      <div className="flex min-h-11 items-center gap-3">
        <h3 className={cn('min-w-0 flex-1 text-[15px] font-medium leading-5 text-text-primary', isDone && 'text-text-secondary')}>
          {title}
        </h3>
        {showAction && (
          <Button
            variant={state === 'pending' ? 'secondary' : 'primary'}
            className="h-11 w-[124px] shrink-0 px-3 md:h-11"
            loading={updating}
            onClick={state === 'pending' ? markInProgress : markDone}
            leadingIcon={state === 'pending' ? <Play /> : <Check />}
            aria-label={state === 'pending' ? `Start cleaning ${title}` : `Mark ${title} done`}
          >
            {state === 'pending' ? 'Start' : 'Mark done'}
          </Button>
        )}
        {isDone && (
          <span className="inline-flex shrink-0 items-center gap-1.5 pr-1 text-[13px] font-medium text-success">
            <Check className="size-4" aria-hidden="true" /> Done
          </span>
        )}
      </div>

      {/* Urgency and due date. A status chip only when it says something the
          button doesn't: "Start" already means not started. */}
      {!isDone && (
        <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] leading-[18px]">
          {state !== 'pending' && <StatusBadge status={state} size="sm" />}
          <PriorityIndicator level={task.priority} />
          {due && (
            <span className={cn('inline-flex items-center gap-1', overdue ? 'font-medium text-danger' : 'text-text-tertiary')}>
              <Clock className="size-3.5" aria-hidden="true" />
              {due}
            </span>
          )}
        </p>
      )}

      {task.notes && (
        <p className={cn('mt-1.5 text-[13px] leading-[18px] text-text-secondary [text-wrap:pretty]', isDone && 'text-text-tertiary')}>
          {task.notes}
        </p>
      )}

      {state === 'inspecting' && (
        <p className="mt-1.5 text-[13px] leading-[18px] text-text-tertiary">Waiting for a supervisor to inspect.</p>
      )}
    </article>
  )
}
