import type { Metadata } from 'next'
import Link from 'next/link'
import { Plus, HardHat, CalendarClock, Gauge, List, Columns3 } from 'lucide-react'

import { getMaintenanceRequestsPage, getMaintenanceStats } from '@/lib/data/maintenance'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { MaintenanceList, type MaintenanceRow } from '@/components/maintenance/maintenance-list'
import { MaintenanceKanban } from '@/components/maintenance/maintenance-kanban'
import { MaintenanceMoreMenu } from '@/components/maintenance/maintenance-more-menu'
import { ListPagination } from '@/components/ui/list-pagination'
import { PageHeader } from '@/components/ui/page-header'
import { LinkTabs } from '@/components/ui/tabs'
import { LinkSegmentedControl } from '@/components/ui/segmented-control'
import { SearchInput } from '@/components/ui/filter-bar'
import { filterChipClass } from '@/components/ui/filter-chip'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'

export const metadata: Metadata = { title: 'Maintenance' }

const STATUSES = [
  { value: 'all',         label: 'All' },
  { value: 'open',        label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'on_hold',     label: 'On hold' },
  { value: 'completed',   label: 'Completed' },
]

const PRIORITIES = [
  { value: 'all',    label: 'Any' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'high',   label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low',    label: 'Low' },
]

export default async function MaintenancePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; priority?: string; view?: string; q?: string; page?: string }>
}) {
  const { status, priority, view, q = '', page: pageParam } = await searchParams
  const activeStatus   = status   ?? 'all'
  const activePriority = priority ?? 'all'
  const activeView     = view === 'kanban' ? 'kanban' : 'list'

  /** Link that keeps the other filters (and the search) and changes one. */
  function href(patch: { status?: string; priority?: string; view?: 'list' | 'kanban' }) {
    const s = patch.status ?? activeStatus
    const p = patch.priority ?? activePriority
    const v = patch.view ?? activeView
    const params = new URLSearchParams()
    if (s !== 'all') params.set('status', s)
    if (p !== 'all') params.set('priority', p)
    if (v !== 'list') params.set('view', v)
    if (q) params.set('q', q)
    const qs = params.toString()
    return qs ? `/maintenance?${qs}` : '/maintenance'
  }

  const [result, stats, statusRows] = await Promise.all([
    getMaintenanceRequestsPage({
      status: activeStatus,
      priority: activePriority,
      search: q,
      page: Number.parseInt(pageParam ?? '1', 10),
    }),
    getMaintenanceStats(),
    // Read-only tab counts the stats helper doesn't give (All, On hold).
    createTenantAdminClientFromHeaders()
      .then((sb) => sb.from('maintenance_requests').select('status'))
      .then(({ data }) => (data ?? []) as { status: string }[])
      .catch(() => [] as { status: string }[]),
  ])
  const { rows: requests, total, page, pageSize } = result
  const counts: Record<string, number | undefined> = {
    all: statusRows.length || undefined,
    open: stats.open,
    in_progress: stats.in_progress,
    on_hold: statusRows.filter((r) => r.status === 'on_hold').length,
    completed: stats.completed,
  }
  const filtered = activeStatus !== 'all' || activePriority !== 'all' || !!q
  const rows = requests.map(toMaintenanceRow)

  const search = (
    <form method="get" role="search" className="w-full">
      {activeStatus !== 'all' && <input type="hidden" name="status" value={activeStatus} />}
      {activePriority !== 'all' && <input type="hidden" name="priority" value={activePriority} />}
      {activeView !== 'list' && <input type="hidden" name="view" value={activeView} />}
      <SearchInput name="q" defaultValue={q} placeholder="Search work orders" aria-label="Search by ref, issue or reporter" />
    </form>
  )

  // The kit's chip row (as in FilterBar): one line that scrolls with a fade on phone.
  const priorityChips = (
    <nav aria-label="Filter by priority" className="scroll-fade-x no-scrollbar -mx-3 flex items-center gap-2 overflow-x-auto px-3 sm:-mx-4 sm:px-4 lg:mx-0 lg:px-0 lg:[mask-image:none]">
      {PRIORITIES.map((p) => (
        <Link
          key={p.value}
          href={href({ priority: p.value })}
          aria-current={activePriority === p.value ? 'page' : undefined}
          className={filterChipClass(activePriority === p.value)}
        >
          {p.value === 'all' ? <><span className="md:hidden">Any</span><span className="max-md:hidden">Any priority</span></> : p.label}
          {p.value === 'urgent' && stats.urgent > 0 && (
            <span className={activePriority === 'urgent' ? 'num text-xs text-brand-fg/80' : 'num text-xs text-danger'}>{stats.urgent}</span>
          )}
        </Link>
      ))}
    </nav>
  )

  const viewSwitch = (
    <LinkSegmentedControl
      aria-label="View"
      items={[
        { href: href({ view: 'list' }), label: <><List aria-hidden="true" />List</>, active: activeView === 'list' },
        { href: href({ view: 'kanban' }), label: <><Columns3 aria-hidden="true" />Board</>, active: activeView === 'kanban' },
      ]}
    />
  )

  return (
    <div>
      <PageHeader
        title="Maintenance"
        description={`${total} work order${total === 1 ? '' : 's'}${filtered ? ' match these filters' : ''}`}
        actions={
          <>
            <Button asChild variant="secondary" leadingIcon={<CalendarClock />}>
              <Link href="/maintenance/schedules">Schedules</Link>
            </Button>
            <Button asChild variant="secondary" leadingIcon={<Gauge />}>
              <Link href="/maintenance/meters">Meter readings</Link>
            </Button>
            <Button asChild leadingIcon={<Plus />}>
              <Link href="/maintenance/new">New request</Link>
            </Button>
          </>
        }
        mobileActions={
          <div className="flex w-full items-center gap-2">
            <Button asChild leadingIcon={<Plus />} className="flex-1">
              <Link href="/maintenance/new">New request</Link>
            </Button>
            <MaintenanceMoreMenu />
          </div>
        }
        toolbar={
          <div className="flex items-end justify-between gap-4">
            <LinkTabs
              aria-label="Filter by status"
              className="min-w-0 flex-1"
              active={href({ status: activeStatus })}
              items={STATUSES.map((s) => ({ href: href({ status: s.value }), label: s.label, count: counts[s.value] }))}
            />
            <div className="hidden shrink-0 pb-1.5 md:block">{viewSwitch}</div>
          </div>
        }
      />

      {requests.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          {filtered ? (
            <EmptyState
              icon={<HardHat />}
              title="No work orders match"
              description={q ? `Nothing matches “${q}” with these filters.` : 'Try another status or priority.'}
              action={<Button asChild variant="secondary"><Link href={activeView === 'kanban' ? '/maintenance?view=kanban' : '/maintenance'}>Clear filters</Link></Button>}
            />
          ) : (
            <EmptyState
              icon={<HardHat />}
              title="No work orders yet"
              description="Log repairs here to track who is fixing what, and what it costs."
              action={<Button asChild leadingIcon={<Plus />}><Link href="/maintenance/new">New request</Link></Button>}
            />
          )}
        </div>
      ) : activeView === 'kanban' ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-2 rounded-lg border border-border bg-surface px-3 py-2.5 sm:px-4 lg:flex-row lg:items-center lg:gap-3">
            <div className="lg:w-80 lg:shrink-0">{search}</div>
            {priorityChips}
          </div>
          <MaintenanceKanban requests={rows} />
          <ListPagination pathname="/maintenance" page={page} pageSize={pageSize} total={total} params={{ status: activeStatus === 'all' ? undefined : activeStatus, priority: activePriority === 'all' ? undefined : activePriority, view: 'kanban', q }} />
        </div>
      ) : (
        <div className="space-y-4">
          <MaintenanceList requests={rows} search={search} filters={priorityChips} />
          <ListPagination pathname="/maintenance" page={page} pageSize={pageSize} total={total} params={{ status: activeStatus === 'all' ? undefined : activeStatus, priority: activePriority === 'all' ? undefined : activePriority, q }} />
        </div>
      )}
    </div>
  )
}

function toMaintenanceRow(req: any): MaintenanceRow {
  const room = Array.isArray(req.room) ? req.room[0] : req.room
  const contractor = Array.isArray(req.contractor) ? req.contractor[0] : req.contractor
  return {
    id:             req.id,
    ref_number:     req.ref_number,
    title:          req.title,
    description:    req.description ?? null,
    priority:       req.priority,
    category:       req.category,
    status:         req.status,
    created_at:     req.created_at,
    roomLabel:      room ? `Room ${room.room_number}${room.block && !String(room.room_number).startsWith(room.block) ? `, Block ${room.block}` : ''}` : null,
    contractorName: contractor?.name ?? null,
  }
}
