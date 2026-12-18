import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import { BedDouble } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { createTenantAdminClient } from '@/lib/supabase/tenant-admin'
import { RoomHkGrid } from '@/components/housekeeping/room-hk-grid'
import { countHkGroups } from '@/components/housekeeping/hk-groups'
import { HkTaskBoard } from '@/components/housekeeping/hk-task-board'
import type { HkTask } from '@/components/housekeeping/hk-task-row'
import { applySearchTerms, DEFAULT_LIST_PAGE_SIZE, normalisePage } from '@/lib/data/listing'
import { ListPagination } from '@/components/ui/list-pagination'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { LinkTabs } from '@/components/ui/tabs'
import { SearchInput } from '@/components/ui/filter-bar'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { StatStrip, Stat } from '@/components/ui/stat'

export const metadata: Metadata = { title: 'Housekeeping' }

type HKStatus = 'clean' | 'dirty' | 'inspecting' | 'out_of_order'

const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: 'all',          label: 'All rooms' },
  { value: 'dirty',        label: 'Dirty' },
  { value: 'inspecting',   label: 'Inspecting' },
  { value: 'clean',        label: 'Clean' },
  { value: 'out_of_order', label: 'Out of order' },
]

async function getRooms(filter: string, search: string, requestedPage: number, tenantId: string) {
  if (!tenantId) return { rows: [], total: 0, page: 1, pageSize: DEFAULT_LIST_PAGE_SIZE }
  const supabase = createTenantAdminClient(tenantId)

  let query = supabase
    .from('rooms')
    .select(`
      id, room_number, block, floor, status, housekeeping_status,
      last_cleaned_at, last_inspected_at,
      category:room_categories(name)
    `, { count: 'exact' })
    .order('room_number')

  if (filter !== 'all') {
    query = query.eq('housekeeping_status', filter as HKStatus)
  }

  query = applySearchTerms(query, ['room_number', 'block'], search)
  const page = normalisePage(requestedPage)
  const offset = (page - 1) * DEFAULT_LIST_PAGE_SIZE
  const { data, count } = await query.range(offset, offset + DEFAULT_LIST_PAGE_SIZE - 1)
  return { rows: data ?? [], total: count ?? 0, page, pageSize: DEFAULT_LIST_PAGE_SIZE }
}

async function getPendingTasks(tenantId: string) {
  if (!tenantId) return []
  const supabase = createTenantAdminClient(tenantId)
  const { data } = await supabase
    .from('housekeeping_tasks')
    .select(`
      id, status, priority, due_by, notes, source, created_at,
      rooms(id, room_number, block),
      staff_profiles(id, first_name, last_name)
    `)
    .not('status', 'in', '("done","skipped")')
    .order('due_by', { ascending: true, nullsFirst: false })
    .order('priority')
    .limit(30)
  return data ?? []
}

/** The signed-in person's staff profile, only to offer a "Mine" filter. */
async function getMyStaffId(tenantId: string): Promise<string | null> {
  if (!tenantId) return null
  const auth = await createClient()
  const { data: { user } } = await auth.auth.getUser()
  if (!user) return null
  const { data } = await createTenantAdminClient(tenantId)
    .from('staff_profiles')
    .select('id')
    .eq('user_id', user.id)
    .maybeSingle()
  return (data as { id: string } | null)?.id ?? null
}

export default async function HousekeepingPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string }>
}) {
  const { status = 'all', q = '', page: pageParam } = await searchParams

  const headersList = await headers()
  const tenantId    = headersList.get('x-tenant-id') ?? ''
  const role        = headersList.get('x-tenant-role') ?? ''

  const [roomResult, tasks, myStaffId] = await Promise.all([
    getRooms(status, q, Number.parseInt(pageParam ?? '1', 10), tenantId),
    getPendingTasks(tenantId),
    getMyStaffId(tenantId).catch(() => null),
  ])
  const { rows: rooms, total: roomTotal, page, pageSize } = roomResult

  // Counts for summary bar (always fetch all for counts)
  const supabase = createTenantAdminClient(tenantId)
  const { data: allRooms } = await supabase
    .from('rooms')
    .select('housekeeping_status')

  const counts = {
    dirty:        allRooms?.filter((r) => r.housekeeping_status === 'dirty').length        ?? 0,
    inspecting:   allRooms?.filter((r) => r.housekeeping_status === 'inspecting').length   ?? 0,
    clean:        allRooms?.filter((r) => r.housekeeping_status === 'clean').length        ?? 0,
    out_of_order: allRooms?.filter((r) => r.housekeeping_status === 'out_of_order').length ?? 0,
  }
  const totalRooms = allRooms?.length ?? 0
  const taskCounts = countHkGroups(tasks as { status: string }[])

  const tabHref = (value: string) => {
    const p = new URLSearchParams()
    if (value !== 'all') p.set('status', value)
    if (q) p.set('q', q)
    const s = p.toString()
    return s ? `/housekeeping?${s}` : '/housekeeping'
  }
  const activeStatus = STATUS_FILTERS.some((f) => f.value === status) ? status : 'all'

  return (
    <div className="space-y-8">
      <PageHeader
        title="Housekeeping"
        description="What needs cleaning now, and which rooms are ready for guests."
      />

      {/* Task tiles use the board's own groups, so names and counts match its columns. */}
      <StatStrip columns={4}>
        <Stat label="To clean" value={taskCounts.todo} hint="open tasks" tone={taskCounts.todo > 0 ? 'danger' : 'default'} href="#hk-tasks-heading" />
        <Stat label="In progress" value={taskCounts.doing} hint="being cleaned now" href="#hk-tasks-heading" />
        <Stat label="Inspecting" value={taskCounts.check} hint="cleaned, to be checked" href="#hk-tasks-heading" />
        <Stat
          label="Rooms ready"
          value={counts.clean}
          hint={counts.out_of_order > 0 ? `of ${totalRooms} · ${counts.out_of_order} out of order` : `of ${totalRooms} rooms`}
          tone="success"
          href={tabHref('clean')}
        />
      </StatStrip>

      <HkTaskBoard tasks={tasks as unknown as HkTask[]} myStaffId={myStaffId} defaultMine={role === 'housekeeper'} />

      <section aria-labelledby="hk-rooms-heading" className="space-y-4">
        <SectionHeader
          className="mb-0"
          title={<span id="hk-rooms-heading">Rooms</span>}
          description="Change a room’s cleaning status as you go."
        />
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <LinkTabs
            aria-label="Filter rooms by cleaning status"
            active={tabHref(activeStatus)}
            items={STATUS_FILTERS.map((f) => ({
              href: tabHref(f.value),
              label: f.label,
              count: f.value === 'all' ? undefined : counts[f.value as keyof typeof counts],
            }))}
          />
          <form method="get" role="search" className="flex w-full gap-2 md:w-72">
            {status !== 'all' && <input type="hidden" name="status" value={status} />}
            <SearchInput name="q" defaultValue={q} placeholder="Search room or block" className="flex-1" />
            <Button type="submit" variant="secondary" className="md:hidden">Search</Button>
          </form>
        </div>

        {rooms.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface">
            {status !== 'all' || q ? (
              <EmptyState
                icon={<BedDouble />}
                title="No rooms match"
                description={q ? `Nothing matches “${q}”${status !== 'all' ? ' with this status' : ''}.` : 'No rooms have this cleaning status right now.'}
                action={<Button asChild variant="secondary"><Link href="/housekeeping">Clear filters</Link></Button>}
              />
            ) : (
              <EmptyState
                icon={<BedDouble />}
                title="No rooms yet"
                description="Add rooms to start tracking cleaning."
                action={<Button asChild><Link href="/rooms/new">Add room</Link></Button>}
              />
            )}
          </div>
        ) : (
          <>
            <RoomHkGrid rooms={rooms as any} />
            <ListPagination pathname="/housekeeping" page={page} pageSize={pageSize} total={roomTotal} params={{ status: status === 'all' ? undefined : status, q }} />
          </>
        )}
      </section>
    </div>
  )
}
