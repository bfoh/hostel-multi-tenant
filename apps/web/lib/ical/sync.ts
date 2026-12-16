import { createAdminClient } from '@/lib/supabase/admin'
import { sendEmail, adminAlertHtml } from '@/lib/email'
import { sendAdminBookingAlert } from '@/lib/sms'
import { getTenantAdminContacts } from '@/lib/notifications/admin-recipients'
import { todayISO } from '@/lib/pricing/rate-overrides'
import { fetchCalendar } from '@/lib/ical/fetch'
import { ICalError, parseICal } from '@/lib/ical/parse'

/**
 * Fetches other sites' calendars and records the dates they say each room
 * is taken (migration 157). Runs from the webhook-deliveries cron every
 * minute for links that are due (every 15 minutes, backing off on errors),
 * and when an owner adds a link or presses "Sync now". Cross-tenant by
 * design: each link carries its own tenant.
 */

export interface FeedRow {
  id: string
  tenant_id: string
  room_id: string
  name: string
  url: string
}

export interface SyncResult {
  ok: boolean
  events: number
  error?: string
  conflicts: number
}

interface Conflict {
  booking_id: string
  booking_ref: string
  check_in_date: string
  check_out_date: string
  block_starts: string
  block_ends: string
}

export async function syncFeed(feed: FeedRow): Promise<SyncResult> {
  const admin = createAdminClient() as any
  let events
  try {
    events = parseICal(await fetchCalendar(feed.url), todayISO())
  } catch (err) {
    const message = err instanceof ICalError ? err.message : 'Couldn’t read this calendar. Beddilo will try again.'
    if (!(err instanceof ICalError)) console.error('[ical] sync failed', feed.id, err)
    await admin.rpc('ical_record_failure', { p_feed_id: feed.id, p_error: message })
    return { ok: false, events: 0, error: message, conflicts: 0 }
  }

  const { data, error } = await admin.rpc('ical_record_sync', { p_feed_id: feed.id, p_events: events })
  if (error) {
    console.error('[ical] record failed', feed.id, error.message)
    await admin.rpc('ical_record_failure', { p_feed_id: feed.id, p_error: 'Couldn’t save this calendar. Beddilo will try again.' })
    return { ok: false, events: 0, error: 'Couldn’t save this calendar.', conflicts: 0 }
  }

  const conflicts = (data ?? []) as Conflict[]
  if (conflicts.length > 0) await alertConflicts(feed, conflicts).catch((err) => console.error('[ical] conflict alert failed', err))
  return { ok: true, events: events.length, conflicts: conflicts.length }
}

/** Syncs up to `limit` due links in parallel (each fetch is capped at 10 s). */
export async function syncDueFeeds(limit = 5): Promise<{ synced: number; failed: number }> {
  const { data, error } = await (createAdminClient() as any).rpc('ical_claim_due_feeds', { p_limit: limit })
  if (error || !data?.length) return { synced: 0, failed: 0 }
  const results = await Promise.all((data as FeedRow[]).map((f) => syncFeed(f)))
  return { synced: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length }
}

/** Tells the owner a booking from another site overlaps a Beddilo booking. */
async function alertConflicts(feed: FeedRow, conflicts: Conflict[]) {
  const admin = createAdminClient() as any
  const [{ data: tenant }, { data: room }, admins] = await Promise.all([
    admin.from('tenants').select('name, primary_color, logo_url').eq('id', feed.tenant_id).maybeSingle(),
    admin.from('rooms').select('room_number').eq('id', feed.room_id).eq('tenant_id', feed.tenant_id).maybeSingle(),
    getTenantAdminContacts(admin, feed.tenant_id),
  ])
  const hostel = tenant?.name ?? 'Beddilo'
  const roomLabel = room?.room_number ? `Room ${room.room_number}` : 'A room'
  const tasks: Promise<unknown>[] = []

  for (const c of conflicts.slice(0, 5)) {
    const line = `Possible double booking: ${roomLabel} is booked on ${feed.name} ${c.block_starts} to ${c.block_ends}, and on Beddilo (${c.booking_ref}) ${c.check_in_date} to ${c.check_out_date}. Move one guest.`
    if (admins.smsEnabled) for (const phone of admins.phones) tasks.push(sendAdminBookingAlert({ phone, hostelName: hostel, eventLine: line, tenantId: feed.tenant_id }))
    if (admins.emailEnabled) {
      for (const email of admins.emails) {
        tasks.push(sendEmail({
          to: email,
          senderName: hostel,
          subject: `Possible double booking — ${roomLabel}, ${c.booking_ref}`,
          html: adminAlertHtml({
            hostelName: hostel,
            primaryColor: tenant?.primary_color ?? '#173B42',
            logoUrl: tenant?.logo_url ?? null,
            title: 'Possible double booking',
            lines: [
              { label: 'Room', value: roomLabel },
              { label: `On ${feed.name}`, value: `${c.block_starts} to ${c.block_ends}` },
              { label: 'On Beddilo', value: `${c.booking_ref}, ${c.check_in_date} to ${c.check_out_date}` },
              { label: 'What to do', value: 'Check both bookings and move one guest to another room, or cancel one.' },
            ],
          }),
        }))
      }
    }
  }
  await Promise.allSettled(tasks)
}
