import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CalendarDays, Pencil, Plane } from 'lucide-react'

import { getStaffById } from '@/lib/data/staff'
import { formatDate, formatDateRange, formatTime } from '@/lib/format'
import { computeMonthlyPayroll } from '@/lib/payroll/ghana-tax'
import { InviteStaffButton } from '@/components/staff/invite-staff-button'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Avatar } from '@/components/ui/avatar'
import { StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { DescriptionList, type DescriptionItem } from '@/components/ui/description-list'
import { LinkTabs } from '@/components/ui/tabs'
import { TableCard, Table, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { EmptyState, Alert } from '@/components/ui/feedback'
import { employmentLabel, humanize, roleLine } from '@/components/staff/format'

export const metadata: Metadata = { title: 'Staff profile' }

export default async function StaffProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ tab?: string }>
}) {
  const { id } = await params
  const { tab = 'profile' } = await searchParams
  const staff = await getStaffById(id)

  if (!staff) notFound()

  const payroll = computeMonthlyPayroll(
    staff.basic_salary ?? 0,
    0,
    staff.is_ssnit_exempt ?? false,
  )

  const fullName = [staff.first_name, staff.other_names, staff.last_name].filter(Boolean).join(' ')
  const hasAccount = !!(staff as any).user_id
  const role = roleLine(staff.job_title, staff.department)

  const TABS = [
    { id: 'profile',    label: 'Profile' },
    { id: 'attendance', label: 'Attendance' },
    { id: 'leave',      label: 'Leave' },
    { id: 'payroll',    label: 'Pay' },
  ]

  type Field = { label: string; value: React.ReactNode | null | undefined }
  const sections: { title: string; fields: Field[] }[] = [
    {
      title: 'Contact',
      fields: [
        { label: 'Email', value: staff.email },
        { label: 'Phone', value: staff.phone },
        { label: 'Address', value: [staff.address, staff.city, staff.region].filter(Boolean).join(', ') || null },
      ],
    },
    {
      title: 'Employment',
      fields: [
        { label: 'Job title', value: staff.job_title },
        { label: 'Department', value: humanize(staff.department) || null },
        { label: 'Type', value: staff.employment_type ? employmentLabel(staff.employment_type) : null },
        { label: 'Start date', value: staff.start_date ? formatDate(staff.start_date) : null },
        { label: 'Employee ID', value: staff.employee_id },
        { label: 'Basic salary', value: staff.basic_salary ? <><Money value={staff.basic_salary} /> a month</> : null },
      ],
    },
    {
      title: 'Personal',
      fields: [
        { label: 'Gender', value: humanize(staff.gender) || null },
        { label: 'Date of birth', value: staff.date_of_birth ? formatDate(staff.date_of_birth) : null },
        { label: 'Ghana Card', value: staff.ghana_card_number },
        { label: 'TIN', value: staff.tin_number },
        { label: 'SSNIT number', value: staff.ssnit_number },
      ],
    },
    {
      title: 'How they’re paid',
      fields: [
        { label: 'Bank', value: staff.bank_name },
        { label: 'Account number', value: staff.bank_account_number },
        { label: 'Account name', value: staff.bank_account_name },
        { label: 'MoMo number', value: staff.momo_number },
        { label: 'MoMo network', value: staff.momo_network ? staff.momo_network.toUpperCase() : null },
      ],
    },
    {
      title: 'Emergency contact',
      fields: [
        { label: 'Name', value: staff.emergency_name },
        { label: 'Phone', value: staff.emergency_phone },
        { label: 'Relationship', value: humanize(staff.emergency_relation) || null },
      ],
    },
  ]
  const filled = (f: Field) => f.value !== null && f.value !== undefined && f.value !== ''
  const missing = sections.flatMap((sec) => sec.fields.filter((f) => !filled(f)).map((f) => (sec.title === 'Emergency contact' ? `emergency ${f.label.toLowerCase()}` : f.label)))

  const attendance = (Array.isArray(staff.attendance_records) ? [...staff.attendance_records] : [])
    .sort((a, b) => b.date.localeCompare(a.date))
  const leave = (Array.isArray(staff.leave_requests) ? [...staff.leave_requests] : [])
    .sort((a, b) => b.created_at.localeCompare(a.created_at))

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Staff', href: '/staff' }, { label: fullName }]}
        title={
          <span className="flex items-center gap-3">
            <Avatar name={fullName} src={staff.photo_url ?? undefined} size="lg" />
            <span className="min-w-0">{fullName}</span>
          </span>
        }
        meta={<StatusBadge status={staff.is_active ? 'active' : 'inactive'} />}
        description={[role || 'Staff member', staff.start_date ? `joined ${formatDate(staff.start_date)}` : null, hasAccount ? 'has portal access' : null].filter(Boolean).join(' · ')}
        actions={
          <>
            <InviteStaffButton staffId={id} hasEmail={!!staff.email} hasAccount={hasAccount} />
            <Button asChild leadingIcon={<Pencil />}>
              <Link href={`/staff/${id}/edit`}>Edit</Link>
            </Button>
          </>
        }
        toolbar={
          <LinkTabs
            aria-label="Profile sections"
            active={`/staff/${id}?tab=${tab}`}
            items={TABS.map((t) => ({
              href: `/staff/${id}?tab=${t.id}`,
              label: t.label,
              count: t.id === 'leave' ? leave.filter((l) => l.status === 'pending').length || undefined : undefined,
            }))}
          />
        }
      />

      {tab === 'profile' && (
        <div className="flex flex-col gap-4">
          {missing.length > 0 && (
            <Alert
              tone="neutral"
              title={`${missing.length} detail${missing.length === 1 ? '' : 's'} missing`}
              action={<Button asChild variant="secondary" size="sm"><Link href={`/staff/${id}/edit`}>Complete profile</Link></Button>}
            >
              {missing.slice(0, 6).join(', ')}{missing.length > 6 ? ` and ${missing.length - 6} more` : ''}. Payroll and payslips need the tax, SSNIT and payment details.
            </Alert>
          )}
          <div className="grid gap-4 lg:grid-cols-2">
            {sections.map((sec) => {
              const items: DescriptionItem[] = sec.fields.filter(filled).map((f) => ({ label: f.label, value: f.value }))
              return (
                <Card key={sec.title}>
                  <CardHeader><CardTitle as="h2">{sec.title}</CardTitle></CardHeader>
                  <CardContent>
                    {items.length > 0 ? (
                      <DescriptionList items={items} />
                    ) : (
                      <p className="text-sm text-text-tertiary">Nothing added yet.</p>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {tab === 'attendance' && (
        <TableCard>
          {attendance.length === 0 ? (
            <EmptyState icon={<CalendarDays />} title="No attendance yet" description={`Clock-ins for ${staff.first_name} appear here.`} />
          ) : (
            <>
              <div className="hidden md:block">
                <Table caption="Attendance">
                  <THead>
                    <TR><TH>Date</TH><TH>Clock in</TH><TH>Clock out</TH><TH align="right">Hours</TH></TR>
                  </THead>
                  <TBody>
                    {attendance.map((rec) => {
                      const hours = rec.clock_in && rec.clock_out
                        ? ((new Date(rec.clock_out).getTime() - new Date(rec.clock_in).getTime()) / 3600000).toFixed(1)
                        : null
                      return (
                        <TR key={rec.id}>
                          <TD className="font-medium">{formatDate(rec.date, 'weekday')}</TD>
                          <TD muted>{rec.clock_in ? formatTime(rec.clock_in) : '—'}</TD>
                          <TD muted>{rec.clock_out ? formatTime(rec.clock_out) : <StatusBadge status="active" label="On duty" />}</TD>
                          <TD align="right">{hours ? `${hours} h` : '—'}</TD>
                        </TR>
                      )
                    })}
                  </TBody>
                </Table>
              </div>
              <ul role="list" className="divide-y divide-border-muted md:hidden">
                {attendance.map((rec) => (
                  <li key={rec.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div>
                      <p className="text-[15px] font-medium text-text-primary">{formatDate(rec.date, 'weekday')}</p>
                      <p className="text-[13px] text-text-tertiary">
                        {rec.clock_in ? formatTime(rec.clock_in) : '—'} to {rec.clock_out ? formatTime(rec.clock_out) : 'now'}
                      </p>
                    </div>
                    {!rec.clock_out && <StatusBadge status="active" label="On duty" size="sm" />}
                  </li>
                ))}
              </ul>
            </>
          )}
        </TableCard>
      )}

      {tab === 'leave' && (
        <TableCard>
          {leave.length === 0 ? (
            <EmptyState icon={<Plane />} title="No leave requests" description={`Leave ${staff.first_name} asks for appears here.`} />
          ) : (
            <>
              <div className="hidden md:block">
                <Table caption="Leave requests">
                  <THead>
                    <TR><TH>Type</TH><TH>Dates</TH><TH align="right">Days</TH><TH>Status</TH></TR>
                  </THead>
                  <TBody>
                    {leave.map((lr) => (
                      <TR key={lr.id}>
                        <TD className="font-medium">{humanize(lr.leave_type)}</TD>
                        <TD muted>{formatDateRange(lr.start_date, lr.end_date)}</TD>
                        <TD align="right">{lr.days ?? '—'}</TD>
                        <TD><StatusBadge status={lr.status} /></TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </div>
              <ul role="list" className="divide-y divide-border-muted md:hidden">
                {leave.map((lr) => (
                  <li key={lr.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-[15px] font-medium text-text-primary">{humanize(lr.leave_type)}</p>
                      <p className="text-[13px] text-text-tertiary">{formatDateRange(lr.start_date, lr.end_date)}{lr.days ? ` · ${lr.days} days` : ''}</p>
                    </div>
                    <StatusBadge status={lr.status} size="sm" />
                  </li>
                ))}
              </ul>
            </>
          )}
        </TableCard>
      )}

      {tab === 'payroll' && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <Card>
            <CardHeader><CardTitle as="h2">Monthly pay, estimated</CardTitle></CardHeader>
            <CardContent>
              {staff.basic_salary ? (
                <dl className="text-sm">
                  <PayRow label="Basic salary" value={<Money value={payroll.basicSalary} />} />
                  <PayRow label="Employee SSNIT (5.5%)" value={<Money value={-payroll.ssnitEmployee} />} />
                  <PayRow label="Taxable income" value={<Money value={payroll.taxableIncome} />} muted />
                  <PayRow label="PAYE (GRA 2024 bands)" value={<Money value={-payroll.payeTax} />} />
                  <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-border pt-3">
                    <dt className="font-semibold text-text-primary">Take-home pay</dt>
                    <dd className="text-base font-semibold"><Money value={payroll.netSalary} /></dd>
                  </div>
                </dl>
              ) : (
                <p className="text-sm text-text-secondary">
                  No basic salary set. <Link href={`/staff/${id}/edit`} className="font-medium text-brand-text underline-offset-4 hover:underline">Add one</Link> to see the pay breakdown.
                </p>
              )}
              {staff.is_ssnit_exempt && (
                <Alert tone="warning" className="mt-4">Marked SSNIT exempt, so no SSNIT is deducted.</Alert>
              )}
            </CardContent>
          </Card>
          <Card className="p-5">
            <p className="text-[13px] text-text-secondary">Employer SSNIT (13%)</p>
            <p className="mt-1 text-xl font-semibold"><Money value={payroll.ssnitEmployer} /></p>
            <p className="mt-1 text-[13px] text-text-tertiary">Paid by you on top of the salary each month.</p>
          </Card>
        </div>
      )}
    </div>
  )
}

function PayRow({ label, value, muted }: { label: string; value: React.ReactNode; muted?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className={muted ? 'text-text-tertiary' : 'text-text-secondary'}>{label}</dt>
      <dd className={muted ? 'text-text-tertiary' : 'text-text-primary'}>{value}</dd>
    </div>
  )
}
