/**
 * Maintenance uses one word for the end state: "Completed". Older rows may
 * say "resolved"; show them as completed. Display only; nothing is saved.
 * Server-safe (no 'use client').
 */
export function mrDisplayStatus(status: string): string {
  return status === 'resolved' ? 'completed' : status
}
