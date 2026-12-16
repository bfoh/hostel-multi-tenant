import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { CalendarSyncClient, type SyncRoom } from '@/components/settings/calendar-sync-client'
import { exportUrl, FEED_COLUMNS } from '@/lib/ical/settings'

export const metadata: Metadata = { title: 'Calendar sync' }

/**
 * Settings → Calendar sync: keep each room in step with Airbnb,
 * Booking.com and other sites through their iCal links (migration 157).
 */
export default async function CalendarSyncPage() {
  const role = (await headers()).get('x-tenant-role')
  if (role !== 'owner' && role !== 'manager') {
    return (
      <div className="max-w-3xl">
        <h1 className="text-2xl font-bold text-text-primary">Calendar sync</h1>
        <p className="mt-2 text-sm text-text-secondary">Only owners and managers can link other sites&apos; calendars.</p>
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
    <div>
      <h1 className="text-2xl font-bold text-text-primary">Calendar sync</h1>
      <p className="mt-0.5 text-sm text-text-secondary">
        Listed on Airbnb, Booking.com or another site too? Link each room&apos;s calendars both ways, so a room booked on one site can&apos;t be booked on another.
      </p>
    </div>
  )

  if (connect.data?.inventory_source === 'external') {
    return (
      <div className="space-y-6 max-w-3xl">
        {header}
        <p className="rounded-xl border border-border bg-surface-raised px-4 py-3 text-sm text-text-secondary">
          {connect.data.system_name || 'Your own booking system'} decides which rooms are free on Beddilo (see{' '}
          <Link href="/settings/integrations" className="font-medium text-brand hover:underline">Integrations</Link>
          ), so connect the other sites to it instead.
        </p>
      </div>
    )
  }

  if (feeds.error || exportsRes.error) {
    return (
      <div className="space-y-6 max-w-3xl">
        {header}
        <p className="rounded-xl border border-border bg-surface-raised px-4 py-3 text-sm text-text-secondary">Calendar sync is being set up. Try again shortly.</p>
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
    <div className="space-y-6 max-w-3xl">
      {header}
      <CalendarSyncClient rooms={list} />
    </div>
  )
}
