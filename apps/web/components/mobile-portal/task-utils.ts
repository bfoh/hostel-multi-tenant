import { formatDate, toISODate } from '@/lib/format'

/** Server-safe helpers for housekeeping tasks (used by TaskCard and the tasks page). */

/** One priority scale: Low / Normal / High / Urgent ("medium" reads as Normal). */
export function taskPriority(p: string | null | undefined): 'urgent' | 'high' | 'normal' | 'low' {
  const v = (p ?? '').toLowerCase()
  if (v === 'urgent' || v === 'high' || v === 'low') return v
  return 'normal'
}

const PRIORITY_RANK = { urgent: 0, high: 1, normal: 2, low: 3 } as const

/** Sort rank for a priority: urgent 0, high 1, medium/normal 2, low 3 (never sorted as text). */
export function priorityRank(p: string | null | undefined): number {
  return PRIORITY_RANK[taskPriority(p)]
}

/** Comparator: most urgent first. Array.sort is stable, so ties keep their order. */
export function byPriority(a: { priority?: string | null }, b: { priority?: string | null }): number {
  return priorityRank(a.priority) - priorityRank(b.priority)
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

/**
 * One day split for a housekeeper's rooms, used by Home and Tasks so both
 * screens give the same numbers. "Today" includes overdue and undated rooms;
 * done rooms are counted separately. Dates compare as Accra calendar days.
 */
export function splitRoomsByDay<T extends { status: string; due_date: string | null }>(tasks: T[], now: Date = new Date()) {
  const todayIso    = toISODate(now)
  const tomorrowIso = toISODate(new Date(now.getTime() + 86400000))
  const dayOf = (t: T) => (t.due_date ? toISODate(t.due_date) : null)
  const open  = tasks.filter((t) => taskState(t.status) !== 'done')
  const today    = open.filter((t) => { const d = dayOf(t); return !d || d <= todayIso })
  const tomorrow = open.filter((t) => dayOf(t) === tomorrowIso)
  const later    = open.filter((t) => { const d = dayOf(t); return !!d && d > tomorrowIso })
  const overdue  = open.filter((t) => isTaskOverdue(t))
  // Done today: finished rooms that were due today or earlier (or undated).
  const done     = tasks.filter((t) => { if (taskState(t.status) !== 'done') return false; const d = dayOf(t); return !d || d <= todayIso })
  return { today, tomorrow, later, overdue, done }
}

/** "11 rooms today · 1 overdue · 3 done", the same line on Home and Tasks. */
export function roomsSummary(split: ReturnType<typeof splitRoomsByDay>): string {
  const n = split.today.length
  return [
    n === 1 ? '1 room today' : `${n} rooms today`,
    split.overdue.length > 0 ? `${split.overdue.length} overdue` : null,
    split.done.length > 0 ? `${split.done.length} done` : null,
    split.tomorrow.length > 0 ? `${split.tomorrow.length} tomorrow` : null,
  ].filter(Boolean).join(' · ')
}
