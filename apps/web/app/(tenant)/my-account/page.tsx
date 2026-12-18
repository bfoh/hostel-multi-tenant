import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { KeyRound, LogOut } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/ui/page-header'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { DescriptionList } from '@/components/ui/description-list'
import { StatusBadge } from '@/components/ui/badge'
import { formatDate } from '@/lib/format'

export const metadata: Metadata = { title: 'My account' }

function humanize(v: string | null | undefined) {
  if (!v) return null
  const s = v.replace(/_/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export default async function MyAccountPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const h          = await headers()
  const tenantId   = h.get('x-tenant-id')
  const tenantName = h.get('x-tenant-name') ?? 'My Hostel'
  if (!tenantId) redirect('/login')

  const { data: staff } = await supabase
    .from('staff_profiles')
    .select('id, first_name, last_name, job_title, department, phone, employment_type, start_date, employee_id')
    .eq('tenant_id', tenantId)
    .eq('user_id', user.id)
    .single()

  // Recent attendance
  const { data: attendanceRaw } = await supabase
    .from('staff_attendance')
    .select('date, clock_in, clock_out, status')
    .eq('tenant_id', tenantId)
    .eq('staff_id', staff?.id ?? '')
    .order('date', { ascending: false })
    .limit(5)

  const attendance = attendanceRaw ?? []
  const fullName = staff ? `${staff.first_name} ${staff.last_name}` : (user.email ?? 'My account')

  // Role and department are often the same word ("Owner · Owner"): show it once.
  const role = humanize(staff?.job_title)
  const dept = humanize(staff?.department)
  const roleLine = [role, dept && dept.toLowerCase() !== role?.toLowerCase() ? dept : null].filter(Boolean).join(' · ')

  const employment = staff
    ? [
        { label: 'Employee ID', value: staff.employee_id ? <span className="num">{staff.employee_id}</span> : null },
        { label: 'Department', value: dept },
        { label: 'Employment', value: humanize(staff.employment_type) },
        { label: 'Phone', value: staff.phone ? <span className="num">{staff.phone}</span> : null },
        { label: 'Started', value: staff.start_date ? formatDate(staff.start_date) : null },
      ].filter((r) => r.value)
    : []

  // clock_in/out are "HH:MM:SS" times; show HH:MM
  const hhmm = (t: string | null) => (t ? t.slice(0, 5) : '—')

  return (
    <div className="w-full max-w-form">
      <PageHeader title="My account" description={`Your details at ${tenantName}.`} />

      <div className="flex flex-col gap-6">
        <Card>
          <CardContent className="flex items-center gap-4">
            <Avatar name={fullName} size="xl" className="bg-brand-subtle text-brand" />
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold text-text-primary">{fullName}</p>
              {roleLine && <p className="truncate text-sm text-text-secondary">{roleLine}</p>}
              <p className="truncate text-[13px] text-text-secondary">{user.email}</p>
            </div>
          </CardContent>
        </Card>

        {employment.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle as="h2">Employment</CardTitle>
            </CardHeader>
            <CardContent>
              <DescriptionList items={employment} />
            </CardContent>
          </Card>
        )}

        {attendance.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle as="h2">Recent attendance</CardTitle>
              <CardDescription>Your last {attendance.length} working days.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="divide-y divide-border-muted">
                {attendance.map((a: any) => (
                  <li key={a.date} className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-text-primary">{formatDate(a.date, 'weekday')}</p>
                      {(a.clock_in || a.clock_out) && (
                        <p className="num text-[13px] text-text-secondary">
                          {hhmm(a.clock_in)} – {hhmm(a.clock_out)}
                        </p>
                      )}
                    </div>
                    <StatusBadge status={a.status} domain="attendance" />
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle as="h2">Sign-in</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <DescriptionList items={[{ label: 'Email', value: user.email }]} />
            <div className="flex flex-col gap-2 border-t border-border-muted pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button asChild variant="secondary" leadingIcon={<KeyRound />}>
                <Link href="/auth/set-password?next=/my-account">Change password</Link>
              </Button>
              <form action="/api/auth/signout" method="POST">
                <Button type="submit" variant="ghost" leadingIcon={<LogOut />} className="w-full sm:w-auto">
                  Log out
                </Button>
              </form>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
