'use client'

import { useState } from 'react'
import { SprayCan } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { SectionHeader } from '@/components/ui/page-header'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { cn } from '@/lib/utils'
import { HkTaskRow, dueLabel, type HkTask } from './hk-task-row'
import { HK_GROUPS } from './hk-groups'

/** Each group shows this many first (phone list and desktop column), then "Show N more". */
const PHONE_LIMIT = 3
const BOARD_LIMIT = 4


/**
 * Open cleaning tasks. Desktop: a board with one column per status. Phone and
 * tablet: one list of big cards, grouped the same way, with a Mine/All switch.
 */
export function HkTaskBoard({
  tasks,
  myStaffId,
  defaultMine,
}: {
  tasks: HkTask[]
  myStaffId: string | null
  defaultMine: boolean
}) {
  const mineCount = myStaffId ? tasks.filter((t) => t.staff_profiles?.id === myStaffId).length : 0
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [scope, setScope] = useState<'mine' | 'all'>(defaultMine && myStaffId ? 'mine' : 'all')
  const shown = scope === 'mine' && myStaffId ? tasks.filter((t) => t.staff_profiles?.id === myStaffId) : tasks
  const groups = HK_GROUPS.map((g) => ({ ...g, tasks: sortForToday(shown.filter((t) => g.match(t.status))) }))

  const scopeControl = myStaffId ? (
    <SegmentedControl
      aria-label="Whose tasks"
      value={scope}
      onValueChange={(v) => setScope(v as 'mine' | 'all')}
      options={[
        { value: 'mine', label: 'Mine', count: mineCount },
        { value: 'all', label: 'All', count: tasks.length },
      ]}
    />
  ) : null

  return (
    <section aria-labelledby="hk-tasks-heading">
      <SectionHeader
        title={<span id="hk-tasks-heading">Cleaning tasks</span>}
        description={tasks.length === 1 ? '1 open task' : `${tasks.length} open tasks`}
        actions={<div className="hidden sm:block">{scopeControl}</div>}
      />
      {scopeControl && <div className="mb-3 sm:hidden [&>div]:w-full [&_button]:flex-1">{scopeControl}</div>}

      {tasks.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState
            icon={<SprayCan />}
            title="No open cleaning tasks"
            description="Tasks appear here after check-outs, before arrivals and when guests ask for a clean."
          />
        </div>
      ) : shown.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState
            icon={<SprayCan />}
            title="Nothing assigned to you"
            description="Your list is clear. Other open tasks are under All."
            action={
              <Button variant="secondary" onClick={() => setScope('all')}>
                Show all tasks
              </Button>
            }
          />
        </div>
      ) : (
        <>
          {/* Phone and tablet: one list, grouped */}
          <div className="flex flex-col gap-5 lg:hidden">
            {groups
              .filter((g) => g.tasks.length > 0)
              .map((g) => (
                <div key={g.key}>
                  <GroupHeading label={g.label} dot={g.dot} count={g.tasks.length} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(expanded[g.key] ? g.tasks : g.tasks.slice(0, PHONE_LIMIT)).map((t) => (
                      <HkTaskRow key={t.id} task={t} showStatus={false} strong />
                    ))}
                  </div>
                  {g.tasks.length > PHONE_LIMIT && (
                    <Button
                      variant="ghost"
                      className="mt-2 w-full"
                      aria-expanded={!!expanded[g.key]}
                      onClick={() => setExpanded((e) => ({ ...e, [g.key]: !e[g.key] }))}
                    >
                      {expanded[g.key] ? 'Show fewer' : `Show ${g.tasks.length - PHONE_LIMIT} more`}
                    </Button>
                  )}
                </div>
              ))}
          </div>

          {/* Desktop: board */}
          <div className="hidden gap-4 lg:grid lg:grid-cols-3">
            {groups.map((g) => (
              <div key={g.key} className="flex min-w-0 flex-col rounded-lg bg-surface-sunken p-2">
                <GroupHeading label={g.label} dot={g.dot} count={g.tasks.length} className="px-2 pt-1" />
                <div className="flex flex-col gap-2">
                  {g.tasks.length === 0 ? (
                    <p className="rounded-md border border-dashed border-border-strong px-3 py-6 text-center text-[13px] text-text-tertiary">
                      Nothing here
                    </p>
                  ) : (
                    (expanded[g.key] ? g.tasks : g.tasks.slice(0, BOARD_LIMIT)).map((t) => <HkTaskRow key={t.id} task={t} showStatus={false} strong />)
                  )}
                  {g.tasks.length > BOARD_LIMIT && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full"
                      aria-expanded={!!expanded[g.key]}
                      onClick={() => setExpanded((e) => ({ ...e, [g.key]: !e[g.key] }))}
                    >
                      {expanded[g.key] ? 'Show fewer' : `Show ${g.tasks.length - BOARD_LIMIT} more`}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

const RANK: Record<string, number> = { urgent: 0, high: 1, medium: 2, normal: 2, low: 3 }

/** Overdue first, then by priority; otherwise keep the server's order (due date). */
function sortForToday(list: HkTask[]): HkTask[] {
  return list
    .map((t, i) => ({ t, i, overdue: dueLabel(t.due_by)?.overdue ? 0 : 1, rank: RANK[t.priority] ?? 2 }))
    .sort((a, b) => a.overdue - b.overdue || a.rank - b.rank || a.i - b.i)
    .map((x) => x.t)
}

function GroupHeading({ label, dot, count, className }: { label: string; dot: string; count: number; className?: string }) {
  return (
    <h3 className={cn('mb-2 flex items-center gap-2 text-sm font-semibold text-text-primary', className)}>
      <span className={cn('size-2 rounded-full', dot)} aria-hidden="true" />
      {label}
      <span className="num font-normal text-text-tertiary">{count}</span>
    </h3>
  )
}
