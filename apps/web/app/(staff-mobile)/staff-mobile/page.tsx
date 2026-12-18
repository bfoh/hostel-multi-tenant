import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import { ArrowRight, Wrench } from 'lucide-react'
import { getBookings } from '@/lib/data/bookings'
import { AMOUNT_ROLES } from '@/components/mobile-portal/amount-roles'
import { taskPriority, taskState, isTaskOverdue, roomLabel, dueLabel, splitRoomsByDay, roomsSummary } from '@/components/mobile-portal/task-utils'

const ARRIVAL_STATUSES = ['pending_payment', 'pending_confirmation', 'confirmed', 'checked_in', 'checked_out']
import { PriorityIndicator, StatusBadge } from '@/components/ui/badge'
import { ListRow } from '@/components/ui/list-row'
import { getTenantToday, getDailyReport } from '@/lib/reports/daily'
import { canSeeRevenue } from '@/lib/auth/revenue-access'
import { Button } from '@/components/ui/button'
import { Money } from '@/components/ui/money'
import { Stat, StatStrip } from '@/components/ui/stat'
import { formatDate, toISODate } from '@/lib/format'
import { MobileGroup, MobilePageTitle } from '@/components/owner-mobile/mobile-shell'

export const metadata: Metadata = { title: 'Staff Home' }
export const dynamic = 'force-dynamic'

export default async function StaffMobileHomePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const h          = await headers()
  const tenantId   = h.get('x-tenant-id')
  const tenantRole = h.get('x-tenant-role') ?? ''
  const nounSingular = h.get('x-tenant-business-type') === 'hotel' ? 'hotel' : 'hostel'
  if (!tenantId) redirect('/login')

  const admin = createAdminClient() as any

  const { data: staffProfile } = await admin
    .from('staff_profiles')
    .select('id, first_name, last_name, job_title')
    .eq('tenant_id', tenantId)
    .eq('user_id', user.id)
    .maybeSingle()

  const today = await getTenantToday(tenantId)
  const report = await getDailyReport(tenantId, today)

  const [{ count: myTaskCount }, { count: openMaintCount }] = await Promise.all([
    staffProfile
      ? admin
          .from('housekeeping_tasks')
          .select('id', { head: true, count: 'exact' })
          .eq('tenant_id', tenantId)
          .eq('assigned_to', staffProfile.id)
          .neq('status', 'done')
      : Promise.resolve({ count: 0 }),
    admin
      .from('maintenance_requests')
      .select('id', { head: true, count: 'exact' })
      .eq('tenant_id', tenantId)
      .in('status', ['open', 'in_progress']),
  ])

  const showMoney = canSeeRevenue(tenantRole)
  const isHousekeeperRole = tenantRole === 'housekeeper'

  // "Next up": read-only, mirroring the Tasks and Bookings tabs' own queries.
  // Housekeepers get their first rooms; everyone else today's arrivals.
  // Today's bookings are loaded for every role so "Arriving" means the same
  // thing here as on the Bookings tab ("Arriving today").
  const [{ data: nextTasksRaw }, todaysBookings] = await Promise.all([
    isHousekeeperRole && staffProfile
      ? admin
          .from('housekeeping_tasks')
          .select('id, status, priority, notes, due_by, rooms:rooms(room_number, block)')
          .eq('tenant_id', tenantId)
          .eq('assigned_to', staffProfile.id)
          .order('created_at', { ascending: false })
          .limit(50)
      : Promise.resolve({ data: [] }),
    getBookings({ from: today, to: today }),
  ])

  const RANK = { urgent: 0, high: 1, normal: 2, low: 3 } as const
  const nextTasks = ((nextTasksRaw ?? []) as any[])
    .map((t) => ({ ...t, due_date: t.due_by, rooms: Array.isArray(t.rooms) ? t.rooms[0] : t.rooms }))
    .filter((t) => { const st = taskState(t.status); return st === 'pending' || st === 'in_progress' })
    // Same order as the Tasks tab: urgent, overdue, priority, due date.
    .sort((a, b) =>
      Number(taskPriority(b.priority) === 'urgent') - Number(taskPriority(a.priority) === 'urgent')
      || Number(isTaskOverdue(b)) - Number(isTaskOverdue(a))
      || RANK[taskPriority(a.priority)] - RANK[taskPriority(b.priority)]
      || String(a.due_date ?? '9999').localeCompare(String(b.due_date ?? '9999')))
  // Same day split and wording as the Tasks tab (shared helper), so both
  // screens give the same counts.
  const hkSplit = splitRoomsByDay(((nextTasksRaw ?? []) as any[]).map((t) => ({ ...t, due_date: t.due_by })))
  const toArrive = ((todaysBookings ?? []) as any[]).filter((b) =>
    String(b.check_in_date ?? '').slice(0, 10) === today && ARRIVAL_STATUSES.includes(b.status))
  const showAmounts = AMOUNT_ROLES.includes(tenantRole)
  // One definition of arrivals everywhere (the daily report's, migration 163):
  // due in today and held, confirmed, checked in or already checked out.
  // "Not paid" = nothing paid yet on a booking that has a price.
  const toConfirm = toArrive.filter((b) => b.status === 'pending_confirmation').length
  const notPaid = toArrive.filter((b) => Number(b.final_amount ?? 0) > 0 && Number(b.paid_amount ?? 0) <= 0).length
  // "2 to confirm · 1 not paid": what still needs doing about today's arrivals.
  const arrivalHint = [
    toConfirm > 0 ? `${toConfirm} to confirm` : null,
    showAmounts && notPaid > 0 ? `${notPaid} not paid` : null,
  ].filter(Boolean).join(' · ') || 'Checking in today'

  const tasks       = myTaskCount ?? 0
  const openMaint   = openMaintCount ?? 0
  const arrivals    = toArrive.length
  const departures  = report?.departures_today ?? 0
  const isHousekeeper = tenantRole === 'housekeeper'
  const isFrontDesk   = tenantRole === 'receptionist'

  // One role-aware line about the shift, and the one place to go next.
  const shift = isHousekeeper
    ? {
        line: tasks > 0 || hkSplit.done.length > 0
          ? `${roomsSummary(hkSplit)}.`
          : 'No rooms assigned to you right now.',
        cta: { href: '/staff-mobile/tasks', label: tasks > 0 ? 'See my rooms' : 'Open my tasks' },
      }
    : isFrontDesk
      ? {
          line: arrivals + departures > 0
            ? `Today: ${arrivals} arriving · ${departures} leaving`
            : 'No arrivals or departures expected today.',
          cta: { href: '/staff-mobile/bookings', label: arrivals > 0 ? 'See today’s arrivals' : 'See bookings' },
        }
      : {
          line: openMaint > 0
            ? `${plural(openMaint, 'repair request')} still open across the ${nounSingular}.`
            : `No open repair requests across the ${nounSingular}.`,
          cta: { href: '/staff-mobile/tasks', label: 'See repairs' },
        }

  const role = (staffProfile?.job_title || tenantRole.replace(/_/g, ' ')) as string

  return (
    <div className="flex flex-col gap-6">
      <MobilePageTitle
        className="mb-0"
        title={staffProfile?.first_name ? `Hello, ${staffProfile.first_name}` : 'Welcome back'}
        description={
          <>
            {formatDate(today)}
            {role ? <span className="capitalize"> · {role}</span> : null}
          </>
        }
      />

      <section aria-labelledby="shift-title" className="rounded-lg border border-border bg-surface p-4">
        <h2 id="shift-title" className="text-[13px] font-semibold text-text-secondary">Your shift</h2>
        <p className="mt-1 text-[17px] font-medium leading-6 text-text-primary [text-wrap:pretty]">{shift.line}</p>
        <Button asChild variant="primary" className="mt-4 min-h-11" block trailingIcon={<ArrowRight />}>
          <Link href={shift.cta.href}>{shift.cta.label}</Link>
        </Button>
      </section>

      <section aria-labelledby="today-title" className="flex flex-col gap-2">
        <h2 id="today-title" className="text-[13px] font-semibold text-text-secondary">
          Today at the {nounSingular}
        </h2>
        {isHousekeeper ? (
          /* What a cleaner plans around: rooms turning over and repairs. */
          <>
            <StatStrip columns={2}>
              <Stat label="Leaving" value={departures} hint="Checking out today" href="/staff-mobile/bookings?show=today" />
              <Stat label="Arriving" value={arrivals} hint="Checking in today" href="/staff-mobile/bookings?show=today" />
            </StatStrip>
            <ul role="list" className="overflow-hidden rounded-lg border border-border bg-surface">
              <ListRow
                href="/staff-mobile/tasks"
                leading={<Wrench />}
                title="Open repairs"
                subtitle={openMaint === 1 ? '1 request not yet fixed' : `${openMaint} requests not yet fixed`}
              />
            </ul>
          </>
        ) : (
          <StatStrip columns={2}>
            <Stat
              label="Occupancy"
              value={report ? `${Math.round(report.occupancy_pct)}%` : '—'}
              hint="Rooms occupied"
              href="/staff-mobile/bookings?show=in_house"
            />
            <Stat
              label="Arriving"
              value={arrivals}
              hint={arrivalHint}
              href="/staff-mobile/bookings?show=today"
            />
            <Stat label="Leaving" value={departures} hint="Checking out today" href="/staff-mobile/bookings?show=today" />
            <Stat
              label="Open repairs"
              value={openMaint}
              hint="Not yet fixed"
              href="/staff-mobile/tasks"
            />
          </StatStrip>
        )}
      </section>

      {/* Next up: the first few things to do, so the shift starts without another tap */}
      {isHousekeeperRole && nextTasks.length > 0 && (
        <MobileGroup
          title="Next up"
          action={nextTasks.length > 3 ? <Link href="/staff-mobile/tasks" className="inline-flex min-h-11 items-center font-medium text-brand-text">See all {nextTasks.length}</Link> : undefined}
        >
          {nextTasks.slice(0, 3).map((t) => {
            const overdue = isTaskOverdue(t)
            return (
              <ListRow
                key={t.id}
                href="/staff-mobile/tasks"
                title={roomLabel(t.rooms)}
                subtitle={
                  <span className="inline-flex items-center gap-2">
                    <PriorityIndicator level={t.priority} />
                    {t.due_date && (
                      <span className={overdue ? 'font-medium text-danger' : undefined}>
                        {overdue ? 'Overdue' : dueLabel(t.due_date, false)}
                      </span>
                    )}
                  </span>
                }
                meta={taskState(t.status) !== 'pending' ? <StatusBadge status={taskState(t.status)} size="sm" /> : undefined}
              />
            )
          })}
        </MobileGroup>
      )}

      {!isHousekeeperRole && toArrive.length > 0 && (
        <MobileGroup
          title={arrivalHint !== 'Checking in today' ? `Arriving today · ${arrivalHint}` : 'Arriving today'}
          action={toArrive.length > 3 ? <Link href="/staff-mobile/bookings?show=today" className="inline-flex min-h-11 items-center font-medium text-brand-text">See all {toArrive.length}</Link> : undefined}
        >
          {toArrive.slice(0, 3).map((b) => {
            const occ  = Array.isArray(b.occupant) ? b.occupant[0] : b.occupant
            const room = Array.isArray(b.room) ? b.room[0] : b.room
            const name = occ ? [occ.first_name, occ.last_name].filter(Boolean).join(' ') || 'Guest' : 'Guest'
            const due  = Math.max(0, Number(b.final_amount ?? 0) - Number(b.paid_amount ?? 0))
            return (
              <ListRow
                key={b.id}
                href={`/bookings/${b.id}`}
                title={name}
                subtitle={room?.room_number ? `Room ${room.room_number}` : 'No room yet'}
                trailing={showAmounts && Number(b.final_amount ?? 0) > 0
                  ? (due > 0
                      ? <span className="whitespace-nowrap text-[13px] font-medium text-warning"><Money value={due} /> left to pay</span>
                      : <StatusBadge status="paid" size="sm" />)
                  : undefined}
                meta={!showAmounts ? <StatusBadge status={b.status} domain="booking" size="sm" label={b.status === 'pending_payment' ? 'Not paid' : undefined} /> : undefined}
              />
            )
          })}
        </MobileGroup>
      )}

      {showMoney && report && (
        <section aria-labelledby="revenue-title" className="flex flex-col gap-2">
          <h2 id="revenue-title" className="text-[13px] font-semibold text-text-secondary">
            Today&apos;s revenue
          </h2>
          <StatStrip columns={2}>
            <Stat label="Collected" value={<Money value={report.revenue_total} />} />
            <Stat
              label="Outstanding"
              value={<Money value={report.outstanding_balance} />}
              tone={report.outstanding_balance > 0 ? 'warning' : 'default'}
            />
          </StatStrip>
        </section>
      )}
    </div>
  )
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}
