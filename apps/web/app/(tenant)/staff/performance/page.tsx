import type { Metadata } from 'next'
import Link from 'next/link'
import { BarChart3 } from 'lucide-react'
import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Avatar } from '@/components/ui/avatar'
import { StatStrip, Stat } from '@/components/ui/stat'
import { AutoSubmitSelect } from '@/components/staff/auto-submit-select'
import { TableCard, Table, THead, TBody, TR, TH, TD, RowLink } from '@/components/ui/table'
import { EmptyState } from '@/components/ui/feedback'
import { StaffNav } from '@/components/staff/staff-nav'
import { humanize, roleLine, recentMonths } from '@/components/staff/format'

export const metadata: Metadata = { title: 'Staff performance' }

function workingDaysInMonth(year: number, month: number): number {
  // Count Mon–Fri days (Sat/Sun excluded)
  let count = 0
  const days = new Date(year, month + 1, 0).getDate()
  for (let d = 1; d <= days; d++) {
    const dow = new Date(year, month, d).getDay()
    if (dow !== 0 && dow !== 6) count++
  }
  return count
}

interface StaffPerf {
  id: string
  name: string
  role: string
  department: string | null
  daysPresent: number
  hoursWorked: number
  avgHours: number
  attendanceRate: number
  leaveDays: number
  lateArrivals: number
  punctualityRate: number
}

export default async function StaffPerformancePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>
}) {
  const { month: monthParam } = await searchParams
  const currentMonth = monthParam ?? new Date().toISOString().slice(0, 7)
  const [yearStr, monthStr] = currentMonth.split('-')
  const year  = parseInt(yearStr)
  const month = parseInt(monthStr) - 1  // 0-indexed

  const startDate = new Date(year, month, 1).toISOString().split('T')[0]
  const endDate   = new Date(year, month + 1, 0).toISOString().split('T')[0]
  const workingDays = workingDaysInMonth(year, month)

  const headersList = await headers()
  const tenantId    = headersList.get('x-tenant-id') ?? ''
  const supabase    = createAdminClient()

  const [{ data: staff }, { data: attendance }, { data: leaves }] = await Promise.all([
    supabase
      .from('staff_profiles')
      .select('id, first_name, last_name, role, department')
      .eq('tenant_id', tenantId)
      .eq('is_active', true)
      .order('first_name'),
    supabase
      .from('attendance_records')
      .select('staff_id, date, clock_in, clock_out, status')
      .eq('tenant_id', tenantId)
      .gte('date', startDate)
      .lte('date', endDate),
    supabase
      .from('leave_requests')
      .select('staff_id, start_date, end_date')
      .eq('tenant_id', tenantId)
      .eq('status', 'approved')
      .gte('start_date', startDate)
      .lte('end_date', endDate),
  ])

  // Standard start time for punctuality (9:00 AM)
  const EXPECTED_START_HOUR = 9

  const perfs: StaffPerf[] = ((staff ?? []) as any[]).map(s => {
    const records = ((attendance ?? []) as any[]).filter(a => a.staff_id === s.id)
    const daysPresent = records.filter(r => r.status === 'present').length

    let totalMinutes = 0
    let lateArrivals = 0

    for (const r of records) {
      if (r.clock_in && r.clock_out) {
        const diff = (new Date(r.clock_out).getTime() - new Date(r.clock_in).getTime()) / 60000
        totalMinutes += diff
      }
      if (r.clock_in) {
        const hour = new Date(r.clock_in).getHours()
        if (hour > EXPECTED_START_HOUR) lateArrivals++
      }
    }

    const hoursWorked      = totalMinutes / 60
    const avgHours         = daysPresent > 0 ? hoursWorked / daysPresent : 0
    const attendanceRate   = workingDays > 0 ? Math.round((daysPresent / workingDays) * 100) : 0
    const punctualityRate  = daysPresent > 0 ? Math.round(((daysPresent - lateArrivals) / daysPresent) * 100) : 100

    // Count approved leave days overlapping this month
    let leaveDays = 0
    for (const l of (leaves ?? []).filter(lv => lv.staff_id === s.id)) {
      const ls = new Date(Math.max(new Date(l.start_date).getTime(), new Date(startDate).getTime()))
      const le = new Date(Math.min(new Date(l.end_date).getTime(), new Date(endDate).getTime()))
      let cur = new Date(ls)
      while (cur <= le) {
        const dow = cur.getDay()
        if (dow !== 0 && dow !== 6) leaveDays++
        cur.setDate(cur.getDate() + 1)
      }
    }

    return {
      id:             s.id,
      name:           `${s.first_name} ${s.last_name}`,
      role:           s.role ?? 'Staff',
      department:     s.department ?? null,
      daysPresent,
      hoursWorked,
      avgHours,
      attendanceRate,
      leaveDays,
      lateArrivals,
      punctualityRate,
    }
  })

  // Sort by attendance rate desc
  perfs.sort((a, b) => b.attendanceRate - a.attendanceRate)

  // Team summary
  const teamAvgAttendance  = perfs.length > 0 ? Math.round(perfs.reduce((s, p) => s + p.attendanceRate, 0) / perfs.length) : 0
  const teamAvgPunctuality = perfs.length > 0 ? Math.round(perfs.reduce((s, p) => s + p.punctualityRate, 0) / perfs.length) : 0
  const totalHours         = perfs.reduce((s, p) => s + p.hoursWorked, 0)

  const monthLabel = new Date(Date.UTC(year, month, 15)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'Africa/Accra' })

  return (
    <div>
      <PageHeader
        title="Performance"
        description={`Attendance and punctuality for ${monthLabel}.`}
        actions={
          <form method="get" className="flex items-center gap-2">
            <label htmlFor="perf-month" className="sr-only">Month</label>
            <AutoSubmitSelect id="perf-month" name="month" defaultValue={currentMonth} className="w-48">
              {recentMonths(currentMonth).map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
            </AutoSubmitSelect>
            {/* Applies on change; this stays for keyboard and no-JS users. (A <noscript> button caused a hydration error.) */}
            <span className="sr-only focus-within:not-sr-only"><Button type="submit" variant="secondary">Show</Button></span>
          </form>
        }
        toolbar={<StaffNav />}
      />

      <StatStrip columns={4} className="mb-6">
        <Stat label="Team attendance" value={`${teamAvgAttendance}%`} hint={`of ${workingDays} working days`} />
        <Stat label="On time" value={`${teamAvgPunctuality}%`} hint="Arrived by 9:00" />
        <Stat label="Hours logged" value={`${totalHours.toFixed(0)} h`} />
        <Stat label="Working days" value={workingDays} hint="Monday to Friday" />
      </StatStrip>

      <TableCard
        footer={perfs.length > 0 ? (
          <p className="text-[13px] text-text-tertiary">
            Attendance is days present out of {workingDays} working days. On time counts arrivals by 9:00.
          </p>
        ) : undefined}
      >
        {perfs.length === 0 ? (
          <EmptyState
            icon={<BarChart3 />}
            title="Nothing to show yet"
            description="Add staff and record their attendance to see how the team is doing."
            action={<Button asChild variant="secondary"><Link href="/staff/attendance">Go to attendance</Link></Button>}
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table caption={`Staff performance, ${monthLabel}`}>
                <THead>
                  <TR>
                    <TH>Staff member</TH>
                    <TH align="right">Days present</TH>
                    <TH align="right">Hours</TH>
                    <TH align="right" className="hidden lg:table-cell">Leave days</TH>
                    <TH className="w-44">Attendance</TH>
                    <TH className="w-44">On time</TH>
                  </TR>
                </THead>
                <TBody>
                  {perfs.map(p => (
                    <TR key={p.id} href={`/staff/${p.id}`}>
                      <TD>
                        <div className="flex items-center gap-3">
                          <Avatar name={p.name} size="md" />
                          <div className="min-w-0">
                            <RowLink href={`/staff/${p.id}`}>{p.name}</RowLink>
                            <p className="text-xs text-text-tertiary">{roleLine(humanize(p.role), p.department)}</p>
                          </div>
                        </div>
                      </TD>
                      <TD align="right">{p.daysPresent}<span className="text-text-tertiary"> / {workingDays}</span></TD>
                      <TD align="right">
                        {p.hoursWorked.toFixed(1)} h
                        {p.daysPresent > 0 && <span className="block text-xs text-text-tertiary">{p.avgHours.toFixed(1)} h a day</span>}
                      </TD>
                      <TD align="right" className="hidden lg:table-cell">{p.leaveDays}</TD>
                      <TD><RateBar value={p.attendanceRate} label={`${p.name}, attendance`} /></TD>
                      <TD><RateBar value={p.punctualityRate} label={`${p.name}, on time`} /></TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </div>
            <ul role="list" className="divide-y divide-border-muted md:hidden">
              {perfs.map(p => (
                <li key={p.id}>
                  <Link href={`/staff/${p.id}`} className="block px-4 py-3">
                    <span className="flex items-center justify-between gap-3">
                      <span className="truncate text-[15px] font-medium text-text-primary">{p.name}</span>
                      <span className="num shrink-0 text-[13px] text-text-tertiary">{p.daysPresent}/{workingDays} days · {p.hoursWorked.toFixed(0)} h</span>
                    </span>
                    <span className="mt-2 grid grid-cols-2 gap-3">
                      <span>
                        <span className="block text-[13px] text-text-secondary">Attendance</span>
                        <RateBar value={p.attendanceRate} label={`${p.name}, attendance`} />
                      </span>
                      <span>
                        <span className="block text-[13px] text-text-secondary">On time</span>
                        <RateBar value={p.punctualityRate} label={`${p.name}, on time`} />
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </TableCard>
    </div>
  )
}

/**
 * One neutral bar plus the percentage. No red or green: a 0% or 100% here
 * is often just a short month or missing clock-ins, not a verdict.
 */
function RateBar({ value, label }: { value: number; label: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <span className="flex items-center gap-2">
      <span
        role="progressbar"
        aria-label={label}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-sunken"
      >
        <span className="block h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
      </span>
      <span className="num w-10 shrink-0 text-right text-[13px] font-medium text-text-primary" aria-hidden="true">{pct}%</span>
    </span>
  )
}
