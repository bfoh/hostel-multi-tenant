import type { Metadata } from 'next'
import Link from 'next/link'
import { Plane } from 'lucide-react'

import { getLeaveRequests, getStaff } from '@/lib/data/staff'
import { formatDateRange } from '@/lib/format'
import { LeaveActions } from '@/components/staff/leave-actions'
import { StaffNav } from '@/components/staff/staff-nav'
import { humanize } from '@/components/staff/format'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Avatar } from '@/components/ui/avatar'
import { StatusBadge } from '@/components/ui/badge'
import { TableCard, Table, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { EmptyState } from '@/components/ui/feedback'
import { filterChipClass } from '@/components/ui/filter-chip'

export const metadata: Metadata = { title: 'Leave requests' }

const LEAVE_STATUSES = [
  { value: 'all',       label: 'All' },
  { value: 'pending',   label: 'Pending' },
  { value: 'approved',  label: 'Approved' },
  { value: 'rejected',  label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
]

export default async function LeavePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  const { status } = await searchParams
  const activeStatus = status ?? 'all'

  const [requests, allStaff] = await Promise.all([
    getLeaveRequests({ status: activeStatus }),
    getStaff(),
  ])

  const pendingCount = requests.filter(r => r.status === 'pending').length

  return (
    <div>
      <PageHeader
        title="Leave"
        description={pendingCount > 0 ? `${pendingCount} request${pendingCount === 1 ? '' : 's'} waiting for your decision.` : 'Time off your team has asked for.'}
        actions={<LeaveActions staff={allStaff} />}
        toolbar={<StaffNav />}
      />

      <nav aria-label="Filter by status" className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {LEAVE_STATUSES.map(s => (
          <Link
            key={s.value}
            href={s.value === 'all' ? '/staff/leave' : `/staff/leave?status=${s.value}`}
            aria-current={activeStatus === s.value ? 'page' : undefined}
            className={filterChipClass(activeStatus === s.value)}
          >
            {s.label}
          </Link>
        ))}
      </nav>

      <TableCard>
        {requests.length === 0 ? (
          <EmptyState
            icon={<Plane />}
            title={activeStatus === 'all' ? 'No leave requests yet' : `No ${activeStatus} requests`}
            description={activeStatus === 'all' ? 'Requests from your team, or ones you add for them, appear here.' : 'Try another status to see other requests.'}
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table caption="Leave requests">
                <THead>
                  <TR>
                    <TH>Staff</TH>
                    <TH>Type</TH>
                    <TH>Dates</TH>
                    <TH align="right">Days</TH>
                    <TH>Status</TH>
                    <TH><span className="sr-only">Decision</span></TH>
                  </TR>
                </THead>
                <TBody>
                  {requests.map(req => {
                    const s = Array.isArray(req.staff) ? req.staff[0] : req.staff
                    const name = s ? `${s.first_name} ${s.last_name}` : 'Unknown'
                    return (
                      <TR key={req.id}>
                        <TD>
                          <Link href={`/staff/${req.staff_id}?tab=leave`} className="flex items-center gap-3">
                            <Avatar name={name} src={s?.photo_url ?? undefined} size="md" />
                            <span className="min-w-0">
                              <span className="block font-medium text-text-primary hover:underline underline-offset-4">{name}</span>
                              {s?.job_title && <span className="block text-xs text-text-tertiary">{s.job_title}</span>}
                            </span>
                          </Link>
                        </TD>
                        <TD>{humanize(req.leave_type)}</TD>
                        <TD muted className="whitespace-nowrap">{formatDateRange(req.start_date, req.end_date)}</TD>
                        <TD align="right">{req.days ?? '—'}</TD>
                        <TD><StatusBadge status={req.status} /></TD>
                        <TD actions>{req.status === 'pending' && <LeaveApprovalButtons leaveId={req.id} />}</TD>
                      </TR>
                    )
                  })}
                </TBody>
              </Table>
            </div>
            <ul role="list" className="divide-y divide-border-muted md:hidden">
              {requests.map(req => {
                const s = Array.isArray(req.staff) ? req.staff[0] : req.staff
                const name = s ? `${s.first_name} ${s.last_name}` : 'Unknown'
                return (
                  <li key={req.id} className="px-4 py-3">
                    <Link href={`/staff/${req.staff_id}?tab=leave`} className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-medium text-text-primary">{name}</span>
                        <span className="block truncate text-[13px] text-text-tertiary">
                          {humanize(req.leave_type)} · {formatDateRange(req.start_date, req.end_date)}{req.days ? ` · ${req.days} days` : ''}
                        </span>
                      </span>
                      <StatusBadge status={req.status} size="sm" />
                    </Link>
                    {req.status === 'pending' && <div className="mt-3"><LeaveApprovalButtons leaveId={req.id} block /></div>}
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

function LeaveApprovalButtons({ leaveId, block }: { leaveId: string; block?: boolean }) {
  return (
    <div className={block ? 'grid grid-cols-2 gap-2' : 'flex justify-end gap-2'}>
      <ApproveButton leaveId={leaveId} action="rejected" block={block} />
      <ApproveButton leaveId={leaveId} action="approved" block={block} />
    </div>
  )
}

// Small inline client-friendly form buttons
function ApproveButton({ leaveId, action, block }: { leaveId: string; action: 'approved' | 'rejected'; block?: boolean }) {
  return (
    <form action={async () => {
      'use server'
      // Server action for quick approve/reject
      const { createClient } = await import('@/lib/supabase/server')
      const { headers } = await import('next/headers')
      const { revalidatePath } = await import('next/cache')

      const headersList = await headers()
      const tenantId = headersList.get('x-tenant-id')
      if (!tenantId) return

      const supabase = await createClient()
      await supabase
        .from('leave_requests')
        .update({ status: action, reviewed_at: new Date().toISOString() })
        .eq('id', leaveId)
        .eq('tenant_id', tenantId)

      revalidatePath('/staff/leave')
    }}>
      <Button type="submit" size="sm" block={block} variant={action === 'approved' ? 'primary' : 'secondary'}>
        {action === 'approved' ? 'Approve' : 'Decline'}
      </Button>
    </form>
  )
}
