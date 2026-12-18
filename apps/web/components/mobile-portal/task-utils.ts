import { formatDate, toISODate } from '@/lib/format'

/** Server-safe helpers for housekeeping tasks (used by TaskCard and the tasks page). */

/** One priority scale: Low / Normal / High / Urgent ("medium" reads as Normal). */
export function taskPriority(p: string | null | undefined): 'urgent' | 'high' | 'normal' | 'low' {
  const v = (p ?? '').toLowerCase()
  if (v === 'urgent' || v === 'high' || v === 'low') return v
  return 'normal'
}

/** Display state of a task; "completed" is the same as done. */
export function taskState(status: string): 'pending' | 'in_progress' | 'inspecting' | 'done' | 'skipped' {
  const s = status.toLowerCase()
  if (s === 'done' || s === 'completed') return 'done'
  if (s === 'in_progress' || s === 'inspecting' || s === 'skipped') return s
  return 'pending'
}

export function isTaskOverdue(task: { status: string; due_date: string | null }) {
  const state = taskState(task.status)
  if (!task.due_date || state === 'done' || state === 'skipped') return false
  return task.due_date.slice(0, 10) < toISODate(new Date())
}

export function roomLabel(room: { room_number: string; block: string | null } | null) {
  if (!room) return 'Housekeeping task'
  const n = room.room_number ?? ''
  // "A-101" already carries its block; only add it when it doesn't.
  return room.block && !n.startsWith(room.block) ? `Room ${n} · Block ${room.block}` : `Room ${n}`
}


/**
 * Due line in the shared date form: "Due today", "Due tomorrow",
 * "Due 20 Dec 2026", or "Overdue · 17 Dec 2026".
 */
export function dueLabel(due: string | null | undefined, overdue: boolean): string | null {
  if (!due) return null
  if (overdue) return `Overdue · ${formatDate(due)}`
  const d = toISODate(due)
  if (d === toISODate(new Date())) return 'Due today'
  if (d === toISODate(new Date(Date.now() + 86400000))) return 'Due tomorrow'
  return `Due ${formatDate(due)}`
}
