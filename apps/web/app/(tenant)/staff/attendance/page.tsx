import type { Metadata } from 'next'
import Link from 'next/link'
import { Clock } from 'lucide-react'

import { getAttendanceRecords, getStaff } from '@/lib/data/staff'
import { formatDate, formatTime } from '@/lib/format'
import { ClockActions } from '@/components/staff/clock-actions'
import { AutoSubmitSelect } from '@/components/staff/auto-submit-select'
import { recentMonths } from '@/components/staff/format'
import { StaffNav } from '@/components/staff/staff-nav'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Avatar } from '@/components/ui/avatar'
import { StatusBadge } from '@/components/ui/badge'
import { StatStrip, Stat } from '@/components/ui/stat'
import { Field } from '@/components/ui/field'
import { TableCard, Table, THead, TBody, TR, TH, TD, RowLink } from '@/components/ui/table'
import { EmptyState } from '@/components/ui/feedback'

export const metadata: Metadata = { title: 'Attendance' }

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; staff_id?: string }>
}) {
  const { month, staff_id } = await searchParams

  // Default to current month
  const currentMonth = month ?? new Date().toISOString().slice(0, 7)

  const [records, allStaff] = await Promise.all([
    getAttendanceRecords({ month: currentMonth, staffId: staff_id }),
    getStaff(),
  ])

  const totalPresent = records.length
  const totalHours = records.reduce((sum, r) => {
    if (!r.clock_in || !r.clock_out) return sum
    return sum + (new Date(r.clock_out).getTime() - new Date(r.clock_in).getTime()) / 3600000
  }, 0)

  const onDuty = records.filter(r => r.clock_in && !r.clock_out).length
  const monthLabel = new Date(`${currentMonth}-01T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'Africa/Accra' })
  const hoursFor = (r: { clock_in: string | null; clock_out: string | null }) =>
    r.clock_in && r.clock_out ? ((new Date(r.clock_out).getTime() - new Date(r.clock_in).getTime()) / 3600000).toFixed(1) : null

  return (
    <div>
      <PageHeader
        title="Attendance"
        description="Who clocked in and out, and for how long."
        actions={<ClockActions staff={allStaff} />}
        toolbar={<StaffNav />}
      />

      <form method="get" className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <Field label="Month" className="sm:w-52">
          <AutoSubmitSelect name="month" defaultValue={currentMonth}>
            {recentMonths(currentMonth).map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
          </AutoSubmitSelect>
        </Field>
        <Field label="Staff member" className="sm:w-56">
          <AutoSubmitSelect name="staff_id" defaultValue={staff_id ?? ''}>
            <option value="">Everyone</option>
            {allStaff.map(s => (
              <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
            ))}
          </AutoSubmitSelect>
        </Field>
        {/* Applies on change; this stays for keyboard and no-JS users. (A <noscript> button caused a hydration error.) */}
            <span className="sr-only focus-within:not-sr-only"><Button type="submit" variant="secondary">Show</Button></span>
      </form>

      <StatStrip columns={4} className="mb-6">
        <Stat label="Shifts worked" value={totalPresent} hint={monthLabel} />
        <Stat label="On duty now" value={onDuty} />
        <Stat label="Clocked out" value={records.filter(r => r.clock_out).length} />
        <Stat label="Hours recorded" value={`${totalHours.toFixed(1)} h`} />
      </StatStrip>

      <TableCard>
        {records.length === 0 ? (
          <EmptyState
            icon={<Clock />}
            title={`No attendance for ${monthLabel}`}
            description="Use Clock in when someone starts their shift. Their hours appear here."
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table caption="Attendance">
                <THead>
                  <TR>
                    <TH>Staff</TH>
                    <TH>Date</TH>
                    <TH>Clock in</TH>
                    <TH>Clock out</TH>
                    <TH align="right">Hours</TH>
                    <TH className="hidden lg:table-cell">Notes</TH>
                  </TR>
                </THead>
                <TBody>
                  {records.map(rec => {
                    const s = Array.isArray(rec.staff) ? rec.staff[0] : rec.staff
                    const name = s ? `${s.first_name} ${s.last_name}` : 'Unknown'
                    const hours = hoursFor(rec)
                    return (
                      <TR key={rec.id} href={`/staff/${rec.staff_id}?tab=attendance`}>
                        <TD>
                          <div className="flex items-center gap-3">
                            <Avatar name={name} src={s?.photo_url ?? undefined} size="md" />
                            <div className="min-w-0">
                              <RowLink href={`/staff/${rec.staff_id}?tab=attendance`}>{name}</RowLink>
                              {s?.job_title && <p className="text-xs text-text-tertiary">{s.job_title}</p>}
                            </div>
                          </div>
                        </TD>
                        <TD className="whitespace-nowrap">{formatDate(rec.date, 'weekday')}</TD>
                        <TD muted>{rec.clock_in ? formatTime(rec.clock_in) : '—'}</TD>
                        <TD muted>{rec.clock_out ? formatTime(rec.clock_out) : <StatusBadge status="active" label="On duty" />}</TD>
                        <TD align="right">{hours ? `${hours} h` : '—'}</TD>
                        <TD muted className="hidden lg:table-cell">{rec.notes ?? '—'}</TD>
                      </TR>
                    )
                  })}
                </TBody>
              </Table>
            </div>
            <ul role="list" className="divide-y divide-border-muted md:hidden">
              {records.map(rec => {
                const s = Array.isArray(rec.staff) ? rec.staff[0] : rec.staff
                const name = s ? `${s.first_name} ${s.last_name}` : 'Unknown'
                const hours = hoursFor(rec)
                return (
                  <li key={rec.id}>
                    <Link href={`/staff/${rec.staff_id}?tab=attendance`} className="flex items-center gap-3 px-4 py-3">
                      <Avatar name={name} src={s?.photo_url ?? undefined} size="lg" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium text-text-primary">{name}</span>
                        <span className="block truncate text-[13px] text-text-tertiary">
                          {formatDate(rec.date, 'weekday')} · {rec.clock_in ? formatTime(rec.clock_in) : '—'} to {rec.clock_out ? formatTime(rec.clock_out) : 'now'}
                        </span>
                      </span>
                      {rec.clock_out ? (
                        <span className="num shrink-0 text-sm text-text-secondary">{hours ? `${hours} h` : '—'}</span>
                      ) : (
                        <StatusBadge status="active" label="On duty" size="sm" />
                      )}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </TableCard>
    </div>
  )
}
