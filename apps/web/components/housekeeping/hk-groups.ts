/**
 * The three task groups, shared by the board's columns and the page's tiles
 * so their names and counts always agree. Server-safe (no 'use client').
 */
export const HK_GROUPS: { key: 'todo' | 'doing' | 'check'; label: string; dot: string; match: (s: string) => boolean }[] = [
  { key: 'todo', label: 'Needs cleaning', dot: 'bg-danger-solid', match: (s) => s === 'pending' },
  { key: 'doing', label: 'In progress', dot: 'bg-info-solid', match: (s) => s === 'in_progress' },
  { key: 'check', label: 'Inspecting', dot: 'bg-warning-solid', match: (s) => s !== 'pending' && s !== 'in_progress' },
]

export function countHkGroups(tasks: { status: string }[]): Record<'todo' | 'doing' | 'check', number> {
  const out = { todo: 0, doing: 0, check: 0 }
  for (const t of tasks) {
    const g = HK_GROUPS.find((x) => x.match(t.status))
    if (g) out[g.key] += 1
  }
  return out
}
