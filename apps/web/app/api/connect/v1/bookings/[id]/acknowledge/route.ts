import type { NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { handleConnect } from '@/lib/connect/auth'
import { ConnectError, connectOk, issuesOf, readJson } from '@/lib/connect/respond'
import { loadRoomTypes } from '@/lib/connect/room-types'
import { CONNECT_BOOKING_COLUMNS, toConnectBooking } from '@/lib/connect/bookings'
import { findConnectBooking } from '@/lib/connect/find-booking'
import { acknowledgeBody } from '@/lib/connect/schemas'

export const runtime = 'nodejs'

/**
 * POST /api/connect/v1/bookings/{id or reference}/acknowledge
 * { external_ref } — your system has the booking, under this reference.
 * Repeating it with the same reference is fine; Beddilo stops waiting and
 * won't alert the owner about it.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handleConnect(req, async (ctx) => {
    const { id } = await params
    const parsed = acknowledgeBody.safeParse(await readJson(req))
    if (!parsed.success) throw new ConnectError(422, 'invalid_body', 'Send { "external_ref": "…" }.', issuesOf(parsed.error))

    const booking = await findConnectBooking(ctx.tenantId, id)
    if (booking.external_ref && booking.external_ref !== parsed.data.external_ref) {
      throw new ConnectError(409, 'already_acknowledged', `This booking was already acknowledged as "${booking.external_ref}".`)
    }

    const { data, error } = await (createAdminClient() as any)
      .from('bookings')
      .update({
        external_ref: parsed.data.external_ref,
        connect_status: 'acknowledged',
        connect_acknowledged_at: booking.connect_acknowledged_at ?? new Date().toISOString(),
      })
      .eq('id', booking.id)
      .eq('tenant_id', ctx.tenantId)
      .select(CONNECT_BOOKING_COLUMNS)
      .single()
    if (error) throw new Error(error.message)

    return {
      response: connectOk(toConnectBooking(data, await loadRoomTypes(ctx.tenantId))),
      summary: `Booking ${booking.booking_ref} acknowledged as ${parsed.data.external_ref}`,
    }
  })
}
