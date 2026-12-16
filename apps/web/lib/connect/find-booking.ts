import { createAdminClient } from '@/lib/supabase/admin'
import { ConnectError } from '@/lib/connect/respond'
import { CONNECT_BOOKING_COLUMNS } from '@/lib/connect/bookings'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** A booking of this property by Beddilo id or booking reference, or 404. */
export async function findConnectBooking(tenantId: string, idOrRef: string): Promise<any> {
  const ref = decodeURIComponent(idOrRef).trim()
  if (!ref || ref.length > 100) throw new ConnectError(404, 'booking_not_found', 'No such booking on this property.')
  const { data, error } = await (createAdminClient() as any)
    .from('bookings')
    .select(CONNECT_BOOKING_COLUMNS)
    .eq('tenant_id', tenantId)
    .eq(UUID.test(ref) ? 'id' : 'booking_ref', ref)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) throw new ConnectError(404, 'booking_not_found', 'No such booking on this property.')
  return data
}
