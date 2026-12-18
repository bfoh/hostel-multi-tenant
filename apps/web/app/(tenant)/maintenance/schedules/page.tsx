import type { Metadata } from 'next'
import Link from 'next/link'
import { Plus, CalendarClock } from 'lucide-react'
import { getPmSchedules, getPmStats, FREQUENCY_LABELS } from '@/lib/data/pm-schedules'
import { PageHeader } from '@/components/ui/page-header'
import { LinkTabs } from '@/components/ui/tabs'
import { StatStrip, Stat } from '@/components/ui/stat'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { PriorityIndicator, StatusBadge } from '@/components/ui/badge'
import { TableCard, Table, THead, TBody, TR, TH, TD, RowLink } from '@/components/ui/table'
import { formatDate, toISODate } from '@/lib/format'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Preventive schedules' }

const TABS = [
  { value: 'active',   label: 'Active' },
  { value: 'paused',   label: 'Paused' },
  { value: 'archived', label: 'Archived' },
  { value: 'all',      label: 'All' },
] as const

const CATEGORY: Record<string, string> = {
  hvac: 'Air conditioning', pest_control: 'Pest control',
}
const categoryLabel = (c: string) => CATEGORY[c] ?? (c.charAt(0).toUpperCase() + c.slice(1).replace(/_/g, ' '))

function dueText(date: string, active: boolean): { text: string; tone: 'danger' | 'warning' | 'default' } {
  if (!active) return { text: formatDate(date), tone: 'default' }
  const days = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${toISODate(new Date())}T00:00:00Z`)) / 86_400_000)
  if (days < 0) return { text: days === -1 ? 'Overdue by 1 day' : `Overdue by ${-days} days`, tone: 'danger' }
  if (days === 0) return { text: 'Due today', tone: 'warning' }
  if (days === 1) return { text: 'Tomorrow', tone: 'default' }
  return { text: formatDate(date, 'weekday'), tone: 'default' }
}

export default async function PmSchedulesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  const { status = 'active' } = await searchParams
  const [schedules, stats] = await Promise.all([
    getPmSchedules({ status }),
    getPmStats(),
  ])

  const tabHref = (s: string) => (s === 'active' ? '/maintenance/schedules' : `/maintenance/schedules?status=${s}`)
  const repeat = (s: { interval_value: number; frequency: keyof typeof FREQUENCY_LABELS }) =>
    s.interval_value > 1 ? `Every ${s.interval_value} · ${FREQUENCY_LABELS[s.frequency].toLowerCase()}` : FREQUENCY_LABELS[s.frequency]

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Maintenance', href: '/maintenance' }, { label: 'Preventive schedules' }]}
        title="Preventive schedules"
        description="Jobs that repeat, like servicing the pump. Each one creates a work order when it falls due."
        actions={
          <Button asChild leadingIcon={<Plus />}>
            <Link href="/maintenance/schedules/new">New schedule</Link>
          </Button>
        }
        className="mb-0"
      />

      <StatStrip columns={3} className="hidden sm:block">
        <Stat label="Overdue" value={stats.overdue} hint="active schedules past due" tone={stats.overdue > 0 ? 'danger' : 'default'} />
        <Stat label="Due today" value={stats.dueToday} hint="work orders to create" tone={stats.dueToday > 0 ? 'warning' : 'default'} />
        <Stat label="Active" value={stats.active} hint={`of ${stats.total} schedules`} />
      </StatStrip>

      <LinkTabs
        aria-label="Filter by status"
        active={tabHref(status)}
        items={TABS.map((t) => ({ href: tabHref(t.value), label: t.label, count: t.value === 'active' ? stats.active : t.value === 'all' ? stats.total : undefined }))}
      />

      {schedules.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          {status === 'active' || status === 'all' ? (
            <EmptyState
              icon={<CalendarClock />}
              title="No schedules yet"
              description="Set up the jobs that repeat (pump service, filter cleaning, fire checks) and work orders appear on time."
              action={<Button asChild leadingIcon={<Plus />}><Link href="/maintenance/schedules/new">New schedule</Link></Button>}
            />
          ) : (
            <EmptyState
              icon={<CalendarClock />}
              title={`No ${status} schedules`}
              action={<Button asChild variant="secondary"><Link href="/maintenance/schedules">Show active schedules</Link></Button>}
            />
          )}
        </div>
      ) : (
        <TableCard>
          <div className="hidden md:block">
            <Table caption="Preventive schedules">
              <THead>
                <tr>
                  <TH>Job</TH>
                  <TH className="w-48">Repeats</TH>
                  <TH className="w-44">Next due</TH>
                  <TH className="w-28">Priority</TH>
                  <TH className="w-28">Status</TH>
                </tr>
              </THead>
              <TBody>
                {schedules.map((s) => {
                  const due = dueText(s.next_due_date, s.status === 'active')
                  return (
                    <TR key={s.id} href={`/maintenance/schedules/${s.id}`}>
                      <TD className="max-w-0">
                        <RowLink href={`/maintenance/schedules/${s.id}`} className="block truncate">{s.title}</RowLink>
                        <p className="truncate text-[13px] text-text-tertiary">
                          {categoryLabel(s.category)}{s.room ? ` · Room ${s.room.room_number}` : ''}
                        </p>
                      </TD>
                      <TD muted>{repeat(s)}</TD>
                      <TD className={cn('whitespace-nowrap', due.tone === 'danger' && 'font-medium text-danger', due.tone === 'warning' && 'font-medium text-warning')} title={formatDate(s.next_due_date)}>
                        {due.text}
                      </TD>
                      <TD><PriorityIndicator level={s.default_priority} /></TD>
                      <TD><StatusBadge status={s.status} /></TD>
                    </TR>
                  )
                })}
              </TBody>
            </Table>
          </div>
          <ul role="list" className="divide-y divide-border-muted md:hidden">
            {schedules.map((s) => {
              const due = dueText(s.next_due_date, s.status === 'active')
              return (
                <li key={s.id}>
                  <Link href={`/maintenance/schedules/${s.id}`} className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-surface-raised active:bg-surface-sunken">
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex items-center justify-between gap-3">
                        <span className="truncate text-[15px] font-medium leading-5 text-text-primary">{s.title}</span>
                        {s.status !== 'active' && <StatusBadge status={s.status} className="shrink-0" />}
                      </span>
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-[18px] text-text-tertiary">
                        <span className={cn(due.tone === 'danger' && 'font-medium text-danger', due.tone === 'warning' && 'font-medium text-warning')}>{due.text}</span>
                        <span>{repeat(s)}</span>
                        <PriorityIndicator level={s.default_priority} />
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </TableCard>
      )}
    </div>
  )
}
