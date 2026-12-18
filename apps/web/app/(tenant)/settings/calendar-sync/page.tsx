import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { CalendarSyncClient, type SyncRoom } from '@/components/settings/calendar-sync-client'
import { exportUrl, FEED_COLUMNS } from '@/lib/ical/settings'
import { PageHeader } from '@/components/ui/page-header'
import { Alert } from '@/components/ui/feedback'

export const metadata: Metadata = { title: 'Calendar sync' }

/**
 * Settings → Calendar sync: keep each room in step with Airbnb,
 * Booking.com and other sites through their iCal links (migration 157).
 */
export default async function CalendarSyncPage() {
  const role = (await headers()).get('x-tenant-role')
  if (role !== 'owner' && role !== 'manager') {
    return (
      <div>
        <PageHeader title="Calendar sync" description="Keep each room's calendar in step with Airbnb, Booking.com and other sites." />
        <Alert tone="neutral">Only owners and managers can link other sites&apos; calendars.</Alert>
      </div>
    )
  }

  const supabase = (await createTenantAdminClientFromHeaders()) as any
  const [rooms, feeds, exportsRes, connect] = await Promise.all([
    supabase.from('rooms').select('id, room_number, block, status, room_categories(name, sort_order)').order('room_number'),
    supabase.from('room_calendar_feeds').select(FEED_COLUMNS).order('created_at'),
    supabase.from('room_ical_exports').select('room_id, token'),
    supabase.from('connect_settings').select('inventory_source, system_name').maybeSingle(),
  ])

  const header = (
    <PageHeader
      className="mb-0"
      title="Calendar sync"
      description="Listed on Airbnb, Booking.com or another site too? Link each room's calendars both ways, so a room booked on one site can't be booked on another."
    />
  )

  if (connect.data?.inventory_source === 'external') {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <Alert tone="info" title="Your own system manages availability">
          {connect.data.system_name || 'Your own booking system'} decides which rooms are free on Beddilo (see{' '}
          <Link href="/settings/integrations" className="font-medium text-brand-text underline underline-offset-4">Integrations</Link>
          ), so connect the other sites to it instead.
        </Alert>
      </div>
    )
  }

  if (feeds.error || exportsRes.error) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <Alert tone="warning">Calendar sync is being set up. Try again shortly.</Alert>
      </div>
    )
  }

  const tokens = new Map<string, string>(((exportsRes.data ?? []) as Array<{ room_id: string; token: string }>).map((e) => [e.room_id, e.token]))
  const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v)
  const list: SyncRoom[] = ((rooms.data ?? []) as any[])
    .map((r) => {
      const cat = one<{ name: string; sort_order: number | null }>(r.room_categories)
      return {
        id: r.id as string,
        label: `Room ${r.room_number}${r.block ? ` · Block ${r.block}` : ''}`,
        roomType: cat?.name ?? 'Other rooms',
        sort: cat?.sort_order ?? 999,
        onHold: r.status === 'maintenance' || r.status === 'blocked',
        exportUrl: tokens.has(r.id) ? exportUrl(tokens.get(r.id)!) : null,
        feeds: ((feeds.data ?? []) as any[]).filter((f) => f.room_id === r.id),
      }
    })
    .sort((a, b) => a.sort - b.sort || a.roomType.localeCompare(b.roomType) || a.label.localeCompare(b.label, undefined, { numeric: true }))

  return (
    <div className="flex flex-col gap-6">
      {header}
      <CalendarSyncClient rooms={list} />
    </div>
  )
}
