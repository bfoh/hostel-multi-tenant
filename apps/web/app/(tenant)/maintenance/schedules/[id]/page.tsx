import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPmScheduleById } from '@/lib/data/pm-schedules'
import { everyLabel } from '@/components/maintenance/pm-period'
import { RunNowButton } from '@/components/maintenance/run-now-button'
import { PmScheduleForm } from '@/components/maintenance/pm-schedule-form'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/badge'
import { mrDisplayStatus } from '@/components/maintenance/status-word'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { formatDate, toISODate } from '@/lib/format'

export const metadata: Metadata = { title: 'Preventive schedule' }

export default async function PmScheduleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createTenantAdminClientFromHeaders()

  const [schedule, { data: rooms }, { data: contractors }, { data: workOrders }] = await Promise.all([
    getPmScheduleById(id),
    supabase.from('rooms').select('id, room_number, block').order('room_number'),
    supabase.from('contractors').select('id, name').eq('is_active', true).order('name'),
    supabase.from('maintenance_requests')
      .select('id, ref_number, title, status, created_at')
      .eq('pm_schedule_id' as any, id)
      .order('created_at', { ascending: false })
      .limit(10),
  ])

  if (!schedule) notFound()

  const today = toISODate(new Date())
  const isOverdue = schedule.status === 'active' && schedule.next_due_date < today
  const isToday = schedule.status === 'active' && schedule.next_due_date === today

  const initial = {
    id:                    schedule.id,
    title:                 schedule.title,
    description:           schedule.description,
    category:              schedule.category,
    room_id:               schedule.room_id,
    location_note:         schedule.location_note,
    frequency:             schedule.frequency,
    interval_value:        schedule.interval_value,
    start_date:            schedule.start_date,
    next_due_date:         schedule.next_due_date,
    last_run_date:         schedule.last_run_date,
    default_priority:      schedule.default_priority,
    default_contractor_id: schedule.default_contractor_id,
    estimated_cost_ghs:    schedule.estimated_cost_ghs,
    status:                schedule.status,
    notes:                 schedule.notes,
  }

  const repeats = everyLabel(schedule.frequency, schedule.interval_value)

  return (
    <div>
      <PageHeader
        breadcrumbs={[
          { label: 'Maintenance', href: '/maintenance' },
          { label: 'Preventive schedules', href: '/maintenance/schedules' },
          { label: schedule.title },
        ]}
        title={schedule.title}
        meta={<StatusBadge status={schedule.status} size="md" />}
        description={
          <>
            {repeats} · next{' '}
            <span className={isOverdue ? 'font-medium text-danger' : isToday ? 'font-medium text-warning' : 'font-medium text-text-primary'}>
              {formatDate(schedule.next_due_date)}{isOverdue ? ' (overdue)' : isToday ? ' (today)' : ''}
            </span>
          </>
        }
        actions={schedule.status === 'active' ? <RunNowButton scheduleId={id} /> : undefined}
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <PmScheduleForm rooms={rooms ?? []} contractors={contractors ?? []} initial={initial} />
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]" aria-label="History">
          <Card>
            <CardHeader>
              <CardTitle as="h2">Work orders created</CardTitle>
              <CardDescription>
                {schedule.last_run_date ? `Last run ${formatDate(schedule.last_run_date)}` : 'Not run yet'}
              </CardDescription>
            </CardHeader>
            <CardContent flush className="pb-2">
              {!workOrders || workOrders.length === 0 ? (
                <p className="px-4 pb-3 text-[13px] text-text-tertiary sm:px-5">
                  None yet. The first appears on the next due date, or use Run now.
                </p>
              ) : (
                <ul role="list" className="divide-y divide-border-muted">
                  {workOrders.map(wo => (
                    <li key={wo.id}>
                      <Link href={`/maintenance/${wo.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-surface-raised sm:px-5">
                        <span className="min-w-0">
                          <span className="line-clamp-2 block text-sm font-medium text-text-primary">{wo.title.replace('[PM] ', '')}</span>
                          <span className="block text-[13px] text-text-tertiary">
                            <span className="font-mono">{wo.ref_number}</span> · {formatDate(wo.created_at)}
                          </span>
                        </span>
                        <StatusBadge status={mrDisplayStatus(wo.status)} className="shrink-0" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  )
}
