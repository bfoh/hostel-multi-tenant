import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import { Plus, CalendarCheck, CalendarRange, Upload, Inbox, MoreHorizontal, RefreshCw, SearchX } from 'lucide-react'

import { getBookingsPage } from '@/lib/data/bookings'
import { BookingsBulkList, BookingsDateFilter } from '@/components/bookings/bookings-bulk-list'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { getServerTenantId } from '@/lib/auth/tenant'
import { PageHeader } from '@/components/ui/page-header'
import { Button, IconButton } from '@/components/ui/button'
import { LinkTabs } from '@/components/ui/tabs'
import { FilterBar, SearchInput } from '@/components/ui/filter-bar'
import { EmptyState } from '@/components/ui/feedback'
import { CountBadge } from '@/components/ui/badge'
import { ListPagination } from '@/components/ui/list-pagination'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu'
import { toISODate } from '@/lib/format'

const MANAGE_ROLES = ['owner', 'manager'] as const

export const metadata: Metadata = { title: 'Bookings' }

const STATUSES = [
  { value: 'all', label: 'All' },
  { value: 'pending_payment', label: 'Awaiting payment' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'checked_in', label: 'Checked in' },
  { value: 'checked_out', label: 'Checked out' },
  { value: 'cancelled', label: 'Cancelled' },
]

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; search?: string; from?: string; to?: string; page?: string }>
}) {
  const { status, search, from, to, page: pageParam } = await searchParams
  const requestedPage = Number.parseInt(pageParam ?? '1', 10)
  const { bookings, total, page, pageSize } = await getBookingsPage({
    status,
    search,
    from,
    to,
    page: Number.isFinite(requestedPage) ? requestedPage : 1,
  })

  const activeStatus = status ?? 'all'

  // Status tab links need to preserve whatever search/date filter is active,
  // and vice versa (the filter form carries the active status as a hidden
  // field) — so switching one axis never silently drops the other.
  const buildHref = (overrides: Record<string, string | undefined>) => {
    const merged: Record<string, string | undefined> = { status, search, from, to, page: pageParam, ...overrides }
    const params = new URLSearchParams()
    for (const [k, v] of Object.entries(merged)) {
      if (v) params.set(k, v)
    }
    const qs = params.toString()
    return qs ? `/bookings?${qs}` : '/bookings'
  }

  // Trial expired without subscribing: bookings stay viewable but not
  // creatable/editable — see middleware.ts's minimal-dashboard allow-list,
  // which also 402s any mutating API call as defense-in-depth.
  const tenantStatus = (await headers()).get('x-tenant-status')
  const readOnly = tenantStatus === 'trial_expired'

  // Self check-in pending count + caller role for management gating.
  let pendingSelfCheckins = 0
  let canManage = false
  let canUpdate = false
  const tenantId = await getServerTenantId()
  if (tenantId) {
    const admin = createAdminClient()
    const { count } = await admin
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .not('self_checkin_submitted_at', 'is', null)
      .is('self_checkin_confirmed_at', null)
    pendingSelfCheckins = count ?? 0

    // Resolve role from DB (header can be stale) — except a super-admin
    // impersonation session, which has no real tenant_members row for its
    // own user_id by design, so the header (set only after middleware
    // verifies platform_admins membership) is the only source of truth there.
    const isImpersonating = (await headers()).get('x-admin-impersonating') === 'true'
    if (isImpersonating) {
      const role = (await headers()).get('x-tenant-role')
      canManage = !!role && (MANAGE_ROLES as readonly string[]).includes(role)
      canUpdate = canManage || role === 'receptionist'
    } else {
      const authClient = await createClient()
      const {
        data: { user },
      } = await authClient.auth.getUser()
      if (user) {
        const { data: member } = await admin
          .from('tenant_members')
          .select('role, is_active')
          .eq('user_id', user.id)
          .eq('tenant_id', tenantId)
          .maybeSingle()
        const role = (member as any)?.is_active ? (member as any).role : null
        canManage = !!role && (MANAGE_ROLES as readonly string[]).includes(role)
        canUpdate = canManage || role === 'receptionist'
      }
    }
  }
  if (readOnly) canManage = false
  if (readOnly) canUpdate = false

  // Normalise bookings for client component
  const rows = bookings.map((b) => {
    const occupant = Array.isArray(b.occupant) ? b.occupant[0] : b.occupant
    const room = Array.isArray(b.room) ? b.room[0] : b.room
    const category = room?.category
      ? Array.isArray(room.category)
        ? room.category[0]
        : room.category
      : null
    return {
      id: b.id,
      booking_ref: b.booking_ref,
      status: b.status,
      payment_status: b.payment_status,
      check_in_date: b.check_in_date,
      check_out_date: b.check_out_date,
      final_amount: b.final_amount,
      paid_amount: b.paid_amount,
      group_id: b.group_id,
      occupant: occupant
        ? {
            first_name: occupant.first_name,
            last_name: occupant.last_name,
            phone: occupant.phone,
          }
        : null,
      room: room
        ? {
            room_number: room.room_number,
            category: category ? { name: category.name } : null,
          }
        : null,
    }
  })

  const hasFilters = Boolean(search || from || to)
  const statusLabel = STATUSES.find((s) => s.value === activeStatus)?.label
  const pageParams = { status, search, from, to }

  // Quick ranges for the check-in filter (Accra dates, computed per request).
  const today = new Date()
  const addDays = (n: number) => toISODate(new Date(today.getTime() + n * 86_400_000))
  const monthStart = toISODate(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)))
  const monthEnd = toISODate(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0)))
  const presets = [
    { label: 'Today', from: addDays(0), to: addDays(0) },
    { label: 'Next 7 days', from: addDays(0), to: addDays(7) },
    { label: 'Next 30 days', from: addDays(0), to: addDays(30) },
    { label: 'This month', from: monthStart, to: monthEnd },
    { label: 'Last 30 days', from: addDays(-30), to: addDays(0) },
  ]

  const moreMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label="More booking pages" icon={<MoreHorizontal />} variant="secondary" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem asChild>
          <Link href="/bookings/self-checkins">
            <Inbox />
            <span className="flex-1">Self check-ins</span>
            {pendingSelfCheckins > 0 && <CountBadge count={pendingSelfCheckins} />}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/bookings/calendar">
            <CalendarRange />
            <span className="flex-1">Calendar</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/bookings/renewals">
            <RefreshCw />
            <span className="flex-1">Renewals</span>
          </Link>
        </DropdownMenuItem>
        {!readOnly && (
          <DropdownMenuItem asChild>
            <Link href="/bookings/bulk-import">
              <Upload />
              <span className="flex-1">Import bookings</span>
            </Link>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const newBooking = !readOnly && (
    <Button asChild leadingIcon={<Plus />}>
      <Link href="/bookings/new">New booking</Link>
    </Button>
  )

  return (
    <div>
      <PageHeader
        title="Bookings"
        description={
          <>
            <span className="num">{total}</span> booking{total !== 1 ? 's' : ''}
            {activeStatus !== 'all' && statusLabel ? ` · ${statusLabel.toLowerCase()}` : ''}
            {search ? ` · matching “${search}”` : ''}
            {readOnly ? ' · read-only while your trial is expired' : ''}
          </>
        }
        actions={
          <>
            <Button asChild variant="secondary" leadingIcon={<Inbox />}>
              <Link href="/bookings/self-checkins">
                Self check-ins
                {pendingSelfCheckins > 0 && <CountBadge count={pendingSelfCheckins} className="ml-0.5" />}
              </Link>
            </Button>
            <Button asChild variant="secondary" leadingIcon={<CalendarRange />}>
              <Link href="/bookings/calendar">Calendar</Link>
            </Button>
            {moreMenu}
            {newBooking}
          </>
        }
        mobileActions={
          <>
            {newBooking}
            {moreMenu}
          </>
        }
        toolbar={
          <LinkTabs
            aria-label="Booking status"
            active={buildHref({ status: activeStatus === 'all' ? undefined : activeStatus, page: undefined })}
            items={STATUSES.map((s) => ({
              href: buildHref({ status: s.value === 'all' ? undefined : s.value, page: undefined }),
              label: s.label,
              count: s.value === activeStatus ? total : undefined,
            }))}
          />
        }
      />

      {/* Search + check-in date range (GET form: same params as before) */}
      <form action="/bookings" method="get" role="search" aria-label="Filter bookings">
        {activeStatus !== 'all' && <input type="hidden" name="status" value={activeStatus} />}
        <FilterBar
          search={
            <SearchInput
              name="search"
              defaultValue={search ?? ''}
              placeholder="Search name, phone, ref or room"
              aria-label="Search bookings"
            />
          }
          filters={
            <>
              <BookingsDateFilter from={from} to={to} presets={presets} />
              <Button type="submit" variant="secondary" className="hidden shrink-0 md:inline-flex">
                Apply
              </Button>
              {hasFilters && (
                <Button asChild variant="ghost" className="shrink-0">
                  <Link href={activeStatus !== 'all' ? `/bookings?status=${activeStatus}` : '/bookings'}>Clear filters</Link>
                </Button>
              )}
            </>
          }
        />
      </form>

      {bookings.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          {hasFilters || activeStatus !== 'all' ? (
            <EmptyState
              icon={<SearchX />}
              title="No bookings match these filters"
              description="Try another name, ref or date range, or clear the filters to see every booking."
              action={
                <Button asChild variant="secondary">
                  <Link href="/bookings">Clear filters</Link>
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={<CalendarCheck />}
              title="No bookings yet"
              description="Bookings you create, import or receive online will appear here."
              action={newBooking || undefined}
              secondaryAction={
                !readOnly ? (
                  <Button asChild variant="ghost" leadingIcon={<Upload />}>
                    <Link href="/bookings/bulk-import">Import bookings</Link>
                  </Button>
                ) : undefined
              }
            />
          )}
        </div>
      ) : (
        <>
          <BookingsBulkList bookings={rows} canManage={canManage} canUpdate={canUpdate} />
          <div className="mt-4">
            <ListPagination pathname="/bookings" page={page} pageSize={pageSize} total={total} params={pageParams} />
          </div>
        </>
      )}
    </div>
  )
}
