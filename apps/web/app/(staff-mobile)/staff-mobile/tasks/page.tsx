import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ChevronDown, Sparkles, Wrench } from 'lucide-react'
import { EmptyState } from '@/components/ui/feedback'
import { MobilePageTitle } from '@/components/owner-mobile/mobile-shell'
import { TaskCard } from '@/components/staff-portal/task-card'
import { taskState, taskPriority, isTaskOverdue } from '@/components/mobile-portal/task-utils'
import { MaintenanceCard } from '@/components/staff-portal/maintenance-card'
import { toISODate } from '@/lib/format'

export const metadata: Metadata = { title: 'Tasks · Staff' }
export const dynamic = 'force-dynamic'

const REPAIR_PREVIEW = 3

export default async function StaffMobileTasksPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const h        = await headers()
  const tenantId = h.get('x-tenant-id')
  if (!tenantId) redirect('/login')

  const admin = createAdminClient() as any

  const { data: staffProfile } = await admin
    .from('staff_profiles')
    .select('id')
    .eq('tenant_id', tenantId)
    .eq('user_id', user.id)
    .maybeSingle()

  const [{ data: hkRaw }, { data: openMaintRaw }] = await Promise.all([
    staffProfile
      ? admin
          .from('housekeeping_tasks')
          .select('id, status, priority, notes, due_by, rooms:rooms(room_number, block)')
          .eq('tenant_id', tenantId)
          .eq('assigned_to', staffProfile.id)
          // hk_task_priority is ordered urgent, high, normal, low: ascending puts urgent first.
          .order('priority', { ascending: true })
          .order('created_at', { ascending: false })
          .limit(50)
      : Promise.resolve({ data: [] }),
    admin
      .from('maintenance_requests')
      .select('id, title, category, priority, status, description, created_at, rooms:rooms(room_number)')
      .eq('tenant_id', tenantId)
      .in('status', ['open', 'in_progress'])
      .order('priority', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(50),
  ])

  const hkTasks = ((hkRaw ?? []) as any[]).map((t) => ({
    ...t,
    due_date: t.due_by,
    rooms: Array.isArray(t.rooms) ? t.rooms[0] : t.rooms,
  }))
  // Display order only (same rows): urgent first, then overdue, then
  // priority, then due date. Priority is ranked here, not as text.
  const RANK = { urgent: 0, high: 1, normal: 2, low: 3 } as const
  const byUrgency = (a: any, b: any) =>
    Number(taskPriority(b.priority) === 'urgent') - Number(taskPriority(a.priority) === 'urgent')
    || Number(isTaskOverdue(b)) - Number(isTaskOverdue(a))
    || RANK[taskPriority(a.priority)] - RANK[taskPriority(b.priority)]
    || String(a.due_date ?? '9999').localeCompare(String(b.due_date ?? '9999'))
  const hkPending = hkTasks.filter((t) => taskState(t.status) !== 'done').sort(byUrgency)
  const hkDone    = hkTasks.filter((t) => taskState(t.status) === 'done')
  const overdueCount = hkPending.filter((t) => isTaskOverdue(t)).length

  // Split by due day: today (with anything overdue or undated), tomorrow, later.
  const todayIso    = toISODate(new Date())
  const tomorrowIso = toISODate(new Date(Date.now() + 86400000))
  const dueDay = (t: any) => (t.due_date ? toISODate(t.due_date) : null)
  const hkGroups = [
    { key: 'today',    label: 'Today',    rows: hkPending.filter((t) => { const d = dueDay(t); return !d || d <= todayIso }) },
    { key: 'tomorrow', label: 'Tomorrow', rows: hkPending.filter((t) => dueDay(t) === tomorrowIso) },
    { key: 'later',    label: 'Later',    rows: hkPending.filter((t) => { const d = dueDay(t); return !!d && d > tomorrowIso }) },
  ].filter((g) => g.rows.length > 0)
  const todayCount = hkGroups.find((g) => g.key === 'today')?.rows.length ?? 0
  const tomorrowCount = hkGroups.find((g) => g.key === 'tomorrow')?.rows.length ?? 0

  // Front desk and other non-cleaning roles only see the repairs list,
  // unless someone has assigned them a room anyway.
  const role = h.get('x-tenant-role') ?? ''
  const showHousekeeping = hkTasks.length > 0 || role === 'housekeeper' || role === 'manager' || role === 'owner'

  const openMaint = ((openMaintRaw ?? []) as any[])
    .map((r) => ({ ...r, rooms: Array.isArray(r.rooms) ? r.rooms[0] : r.rooms }))
    // Urgent first, then newest (the query sorts priority as text).
    .sort((a, b) =>
      RANK[taskPriority(a.priority)] - RANK[taskPriority(b.priority)]
      || String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')))

  // The repairs count lives on its own section heading, so it isn't repeated here.
  const summary = showHousekeeping
    ? [
        todayCount === 1 ? '1 room today' : `${todayCount} rooms today`,
        overdueCount > 0 ? `${overdueCount} overdue` : null,
        tomorrowCount > 0 ? `${tomorrowCount} tomorrow` : null,
      ].filter(Boolean).join(' · ')
    : 'Repairs reported by guests and staff, most urgent first.'
  // One heading per group of rooms: "My rooms today · 8", not two stacked labels.
  const groupTitle = (key: string, label: string) =>
    hkGroups.length === 1 ? 'My rooms' : key === 'today' ? 'My rooms today' : label

  return (
    <div className="flex flex-col gap-6">
      <MobilePageTitle className="mb-0" title={showHousekeeping ? 'Tasks' : 'Repairs'} description={summary} />

      {showHousekeeping && (
        <section aria-labelledby="hk-title" className="flex flex-col gap-2">
          {hkPending.length === 0 ? (
            <>
            <h2 id="hk-title" className="text-[13px] font-semibold text-text-secondary">My rooms</h2>
            <div className="rounded-lg border border-border bg-surface">
              <EmptyState
                size="sm"
                icon={<Sparkles />}
                title={hkDone.length > 0 ? 'All your rooms are done' : 'Nothing assigned to you'}
                description={hkDone.length > 0 ? 'New rooms will appear here when they’re assigned.' : 'Rooms assigned to you for cleaning will show here.'}
              />
            </div>
            </>
          ) : (
            <div className="flex flex-col gap-4">
              {hkGroups.map((g, i) => (
                <div key={g.key} className="flex flex-col gap-2">
                  <h2 id={i === 0 ? 'hk-title' : undefined} className="text-[13px] font-semibold text-text-secondary">
                    {groupTitle(g.key, g.label)} <span className="num font-normal text-text-tertiary">· {g.rows.length}</span>
                  </h2>
                  {g.rows.map((task) => <TaskCard key={task.id} task={task} />)}
                </div>
              ))}
            </div>
          )}

          {hkDone.length > 0 && (
            <details className="group rounded-lg border border-border bg-surface">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-[15px] font-medium text-text-primary [&::-webkit-details-marker]:hidden">
                Done ({hkDone.length})
                <ChevronDown aria-hidden="true" className="size-5 text-text-tertiary transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" />
              </summary>
              <div className="flex flex-col gap-2 border-t border-border-muted p-2">
                {hkDone.map((task) => <TaskCard key={task.id} task={task} />)}
              </div>
            </details>
          )}
        </section>
      )}

      <section aria-labelledby="maint-title" className="flex flex-col gap-2">
        <h2 id="maint-title" className="text-[13px] font-semibold text-text-secondary">
          Open repairs <span className="num font-normal text-text-tertiary">· {openMaint.length}</span>
        </h2>
        {openMaint.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface">
            <EmptyState
              size="sm"
              icon={<Wrench />}
              title="No open repairs"
              description="Requests from guests and staff appear here until they’re fixed."
            />
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {/* Cleaners see the 3 most urgent repairs; the rest fold away so rooms stay the focus. */}
            {(showHousekeeping ? openMaint.slice(0, REPAIR_PREVIEW) : openMaint).map((req) => <MaintenanceCard key={req.id} req={req} />)}
            {showHousekeeping && openMaint.length > REPAIR_PREVIEW && (
              <details className="group">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-4 text-[15px] font-medium text-brand-text hover:bg-surface-raised [&::-webkit-details-marker]:hidden group-open:hidden">
                  See all {openMaint.length} repairs
                  <ChevronDown aria-hidden="true" className="size-4" />
                </summary>
                <div className="flex flex-col gap-2">
                  {openMaint.slice(REPAIR_PREVIEW).map((req) => <MaintenanceCard key={req.id} req={req} />)}
                </div>
              </details>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
