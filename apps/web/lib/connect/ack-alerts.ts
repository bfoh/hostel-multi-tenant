import { createAdminClient } from '@/lib/supabase/admin'
import { sendEmail, adminAlertHtml } from '@/lib/email'
import { sendAdminBookingAlert } from '@/lib/sms'
import { getTenantAdminContacts } from '@/lib/notifications/admin-recipients'
import { getConnectSettings } from '@/lib/connect/settings'

/**
 * Bookings made on Beddilo for a property whose own system manages its
 * rooms wait for that system to acknowledge them (POST …/acknowledge).
 * When one hasn't been after the property's ack_timeout_minutes, the owner
 * is told once by SMS and email, so a booking never sits only on Beddilo
 * while the room is sold again elsewhere. Runs from the webhook-deliveries
 * cron (every minute); cross-tenant by design.
 */
export async function alertUnacknowledgedBookings(): Promise<{ alerted: number }> {
  const admin = createAdminClient() as any
  const { data: waiting, error } = await admin
    .from('bookings')
    .select('id, tenant_id, booking_ref, created_at, check_in_date, check_out_date, occupants(first_name, last_name), room_categories(name), tenants(name, primary_color, logo_url)')
    .eq('connect_status', 'pending')
    .is('connect_alerted_at', null)
    .in('status', ['pending_confirmation', 'confirmed'])
    .lt('created_at', new Date(Date.now() - 2 * 60_000).toISOString())
    .order('created_at')
    .limit(50)
  if (error || !waiting?.length) return { alerted: 0 }

  const settings = new Map<string, Awaited<ReturnType<typeof getConnectSettings>>>()
  let alerted = 0
  for (const b of waiting as any[]) {
    if (!settings.has(b.tenant_id)) settings.set(b.tenant_id, await getConnectSettings(b.tenant_id, admin))
    const s = settings.get(b.tenant_id)!
    if (Date.now() - Date.parse(b.created_at) < s.ack_timeout_minutes * 60_000) continue

    // Claim it first so overlapping runs alert once.
    const { data: claimed } = await admin
      .from('bookings')
      .update({ connect_alerted_at: new Date().toISOString() })
      .eq('id', b.id)
      .eq('tenant_id', b.tenant_id)
      .is('connect_alerted_at', null)
      .select('id')
    if (!claimed?.length) continue
    alerted++

    const one = (v: any) => (Array.isArray(v) ? v[0] : v)
    const guest = one(b.occupants)
    const tenant = one(b.tenants)
    const roomType = one(b.room_categories)?.name ?? 'Room'
    const guestName = guest ? `${guest.first_name} ${guest.last_name}`.trim() : 'Guest'
    const system = s.system_name || 'your booking system'
    const eventLine = `Not yet in ${system}: ${guestName}, ${roomType}, ${b.check_in_date} (${b.booking_ref}). Add it there so the room isn't sold twice.`

    try {
      const admins = await getTenantAdminContacts(admin, b.tenant_id)
      const tasks: Promise<unknown>[] = []
      if (admins.smsEnabled) {
        for (const phone of admins.phones) tasks.push(sendAdminBookingAlert({ phone, hostelName: tenant?.name ?? 'Beddilo', eventLine, tenantId: b.tenant_id }))
      }
      if (admins.emailEnabled) {
        for (const email of admins.emails) {
          tasks.push(sendEmail({
            to: email,
            senderName: tenant?.name ?? 'Beddilo',
            subject: `Check this booking reached ${system} — ${b.booking_ref}`,
            html: adminAlertHtml({
              hostelName: tenant?.name ?? 'Beddilo',
              primaryColor: tenant?.primary_color ?? '#173B42',
              logoUrl: tenant?.logo_url ?? null,
              title: `This booking hasn't reached ${system}`,
              lines: [
                { label: 'Guest', value: guestName },
                { label: 'Room type', value: roomType },
                { label: 'Dates', value: `${b.check_in_date} to ${b.check_out_date}` },
                { label: 'Booking', value: b.booking_ref },
                { label: 'What to do', value: `Add it in ${system}, or check the connection in Settings → Integrations.` },
              ],
            }),
          }))
        }
      }
      await Promise.allSettled(tasks)
    } catch (err) {
      console.error('[connect] ack alert failed', b.id, err)
    }
  }
  return { alerted }
}

/** The request log keeps 30 days. */
export async function pruneConnectRequests(): Promise<void> {
  await (createAdminClient() as any)
    .from('connect_requests')
    .delete()
    .lt('created_at', new Date(Date.now() - 30 * 86_400_000).toISOString())
}
