/**
 * Maintenance uses one word for the end state: "Completed". Older rows may
 * say "resolved"; show them as completed. Display only; nothing is saved.
 * Server-safe (no 'use client').
 */
export function mrDisplayStatus(status: string): string {
  return status === 'resolved' ? 'completed' : status
}

/** Statuses that count as Completed (the Completed tab and count). */
export const MR_COMPLETED_STATUSES = ['completed', 'resolved'] as const

/** Finished one way or another: completed (or older "resolved") or cancelled. */
export function mrIsDone(status: string): boolean {
  return status === 'completed' || status === 'resolved' || status === 'cancelled'
}

export interface MrCounts {
  /** Status "open": the Maintenance page's Open tab. */
  open:        number
  in_progress: number
  on_hold:     number
  /** Completed, including older "resolved" rows. */
  completed:   number
  urgent:      number
  /** Not done yet: open, in progress or on hold. */
  unfinished:  number
}

/**
 * One counting rule for every maintenance count (Maintenance page tabs,
 * Today page), so the same word shows the same number everywhere.
 */
export function countMaintenance(rows: ReadonlyArray<{ status: string; priority?: string | null }>): MrCounts {
  const c: MrCounts = { open: 0, in_progress: 0, on_hold: 0, completed: 0, urgent: 0, unfinished: 0 }
  for (const r of rows) {
    const s = mrDisplayStatus(r.status)
    if (s === 'open') c.open += 1
    else if (s === 'in_progress') c.in_progress += 1
    else if (s === 'on_hold') c.on_hold += 1
    else if (s === 'completed') c.completed += 1
    if (!mrIsDone(r.status)) c.unfinished += 1
    if (r.priority === 'urgent') c.urgent += 1
  }
  return c
}
