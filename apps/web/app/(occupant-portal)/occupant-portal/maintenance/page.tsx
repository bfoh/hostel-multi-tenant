import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { CheckCircle2, CircleDot, Hammer, Plus, Wrench } from 'lucide-react'

import { createAdminClient } from '@/lib/supabase/admin'
import { getOccupantSession } from '@/lib/auth/occupant-session'
import { PriorityIndicator, StatusBadge } from '@/components/ui/badge'
import { EmptyState, Alert } from '@/components/ui/feedback'
import { filterChipClass } from '@/components/ui/filter-chip'
import { cn } from '@/lib/utils'
import { PortalPageHeader } from '@/components/occupant-portal/page-header'
import { categoryOf, roomLabel, reportedAgo, STATUS_BUCKETS, type StatusBucket } from './_lib/categories'
import { ChevronRight } from 'lucide-react'
import { pickCurrentStay, todayUtc } from '@/lib/occupant/current-stay'

export const metadata: Metadata = { title: 'Requests · My Portal' }

const FILTERS: { key: 'all' | StatusBucket; label: string }[] = [
  { key: 'all',         label: 'All' },
  { key: 'open',        label: 'Open' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'done',        label: 'Completed' },
]

const EMPTY_FILTER: Record<StatusBucket, { title: string; description: string; Icon: typeof Wrench }> = {
  open:        { title: 'Nothing waiting', description: 'Requests the team hasn’t started on yet show up here.', Icon: CircleDot },
  in_progress: { title: 'Nothing being fixed right now', description: 'When the team starts on one of your requests, it moves here.', Icon: Hammer },
  done:        { title: 'Nothing completed yet', description: 'Fixed and cancelled requests show up here, so you can look back at them.', Icon: CheckCircle2 },
}

/** "▮▮▯ Normal · Plumbing · 2d ago": urgency always shown, in the same
 *  words and icons as the report form and the staff app. */
function RequestMeta({ r, label, className }: { r: any; label: string; className?: string }) {
  return (
    <span className={`flex flex-wrap items-center gap-x-1.5 text-[13px] leading-[18px] text-text-tertiary ${className ?? ''}`}>
      <PriorityIndicator level={r.priority} className="text-[13px]" />
      <span aria-hidden="true">·</span>
      <span>{label}</span>
      <span aria-hidden="true">·</span>
      <span suppressHydrationWarning>{reportedAgo(r.created_at)}</span>
    </span>
  )
}

export default async function MaintenancePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  const session = await getOccupantSession()
  if (!session) redirect('/occupant-portal')

  const { occupantId, tenantId } = session
  const admin = createAdminClient()

  // Get active booking + room (confirmed or checked_in)
  const { data: stays } = await admin
    .from('bookings')
    .select('id, booking_ref, room_id, rooms(room_number, block), status, check_in_date')
    .eq('occupant_id', occupantId)
    .eq('tenant_id', tenantId)
    .in('status', ['checked_in', 'confirmed'])
  // The stay they are in now, not simply the newest booking.
  const booking = pickCurrentStay(stays, todayUtc())

  const room = booking ? (Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms) as any : null

  // Fetch maintenance requests scoped to this occupant.
  // After migration 057, requests carry occupant_id directly; we no longer
  // gate on active booking so residents keep visibility into past tickets
  // even after checkout. Creating new requests still requires an active
  // booking (enforced on POST /api/occupant/maintenance).
  const { data: requestsRaw } = await (admin as any)
    .from('maintenance_requests')
    .select('id, title, category, priority, status, description, created_at, resolved_at')
    .eq('tenant_id', tenantId)
    .eq('occupant_id', occupantId)
    .order('created_at', { ascending: false })
    .limit(50)

  const requests = (requestsRaw ?? []) as any[]

  // Filtering is presentation only: same query, narrowed here.
  const { status: rawFilter } = await searchParams
  const filter = (FILTERS.some(f => f.key === rawFilter) ? rawFilter : 'all') as 'all' | StatusBucket
  const inBucket = (r: any, b: StatusBucket) => (STATUS_BUCKETS[b] as readonly string[]).includes(r.status)
  const counts = {
    all: requests.length,
    open: requests.filter(r => inBucket(r, 'open')).length,
    in_progress: requests.filter(r => inBucket(r, 'in_progress')).length,
    done: requests.filter(r => inBucket(r, 'done')).length,
  }
  const shown = filter === 'all' ? requests : requests.filter(r => inBucket(r, filter))

  const reportButton = booking ? (
    <Link href="/occupant-portal/maintenance/new" className="prop-btn prop-btn-sm prop-ring">
      <Plus className="size-4" aria-hidden="true" />
      Report a problem
    </Link>
  ) : null

  return (
    <div>
      <PortalPageHeader
        title="Requests"
        description={roomLabel(room) ?? 'Repairs and problems in your room'}
        actions={requests.length > 0 ? reportButton : undefined}
      />

      {/* ── No booking, nothing on record ─────────────────────────── */}
      {!booking && requests.length === 0 && (
        <EmptyState
          className="rounded-lg border border-border bg-surface"
          icon={<Wrench aria-hidden="true" />}
          title="No requests yet"
          description="Once your stay is confirmed you can report anything in your room that needs fixing here."
        />
      )}

      {/* ── Active booking, no requests yet ───────────────────────── */}
      {booking && requests.length === 0 && (
        <EmptyState
          className="rounded-lg border border-border bg-surface"
          icon={<Wrench aria-hidden="true" />}
          title="Everything working?"
          description="If something in your room breaks or stops working, tell us here. You can add photos and chat with the team about the fix."
          action={reportButton}
        />
      )}

      {requests.length > 0 && (
        <div className="space-y-4">
          {!booking && (
            <Alert tone="info" title="Showing past requests">
              You need an active booking to report something new.
            </Alert>
          )}

          {/* Same pill chips as every other list; one row that scrolls
              sideways on narrow phones, with a fade at the edge. */}
          <nav
            aria-label="Filter requests by status"
            className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] [mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-24px),transparent)] min-[380px]:[mask-image:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
          >
            {/* Four chips fit whole from 380 px (no "All" count: it's the
                list itself); narrower phones scroll, with a fade at both edges. */}
            <ul role="list" className="flex w-max gap-1.5 pr-6 min-[380px]:pr-0 sm:gap-2">
              {FILTERS.map(f => {
                const on = filter === f.key
                const n = counts[f.key]
                return (
                  <li key={f.key}>
                    <Link
                      href={f.key === 'all' ? '/occupant-portal/maintenance' : `/occupant-portal/maintenance?status=${f.key}`}
                      aria-current={on ? 'page' : undefined}
                      className={cn(filterChipClass(on), 'prop-ring px-3 sm:px-3.5')}
                    >
                      {f.label}
                      {n > 0 && f.key !== 'all' && <span className={on ? 'num text-xs opacity-80' : 'num text-xs text-text-tertiary'}>{n}</span>}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>

          {shown.length === 0 ? (
            (() => {
              const e = EMPTY_FILTER[filter as StatusBucket]
              return (
                <EmptyState
                  size="sm"
                  className="rounded-lg border border-border bg-surface"
                  icon={<e.Icon aria-hidden="true" />}
                  title={e.title}
                  description={e.description}
                  action={
                    <Link href="/occupant-portal/maintenance" className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-prop-text underline-offset-4 hover:underline">
                      See all {counts.all} request{counts.all === 1 ? '' : 's'}
                    </Link>
                  }
                />
              )
            })()
          ) : (
            <section aria-labelledby="req-count" className="space-y-2">
              {filter === 'all' && (
                <h2 id="req-count" className="font-sans text-[13px] font-semibold text-text-secondary">
                  {counts.all} request{counts.all === 1 ? '' : 's'}
                </h2>
              )}
              <ul role="list" aria-labelledby={filter === 'all' ? 'req-count' : undefined} className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface">
                {shown.map((r: any) => {
                  const cat = categoryOf(r.category)
                  return (
                    <li key={r.id}>
                      <Link
                        href={`/occupant-portal/maintenance/${r.id}`}
                        className="flex min-h-16 items-start gap-3 px-4 py-3 transition-colors duration-fast hover:bg-surface-raised active:bg-surface-sunken focus-visible:outline-offset-[-2px]"
                      >
                        <cat.Icon className="mt-0.5 size-5 shrink-0 text-text-secondary" aria-hidden="true" strokeWidth={1.75} />
                        <span className="min-w-0 flex-1">
                          {/* One row anatomy everywhere: title and meta left, status then chevron right. */}
                          <span className="flex items-start justify-between gap-3">
                            <span className="line-clamp-2 min-w-0 text-[15px] font-medium leading-5 text-text-primary [text-wrap:pretty]">{r.title}</span>
                            <StatusBadge status={r.status} className="shrink-0" />
                          </span>
                          <RequestMeta r={r} label={cat.label} className="mt-1" />
                        </span>
                        <ChevronRight className="mt-0.5 size-4 shrink-0 text-text-placeholder" aria-hidden="true" />
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
