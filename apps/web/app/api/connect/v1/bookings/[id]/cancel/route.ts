import type { NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { handleConnect } from '@/lib/connect/auth'
import { ConnectError, connectOk, issuesOf, readJson } from '@/lib/connect/respond'
import { loadRoomTypes } from '@/lib/connect/room-types'
import { toConnectBooking } from '@/lib/connect/bookings'
import { findConnectBooking } from '@/lib/connect/find-booking'
import { cancelBooking } from '@/lib/bookings/cancel-booking'
import { cancelBody } from '@/lib/connect/schemas'

export const runtime = 'nodejs'

/**
 * POST /api/connect/v1/bookings/{id or reference}/cancel
 * { reason } — the booking was cancelled in your system. Cancels it on
 * Beddilo the same way staff would (the guest and owner are told, the
 * booking.cancelled webhook is sent, and rooms go back on your calendar).
 * Cancelling an already-cancelled booking is fine.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handleConnect(req, async (ctx) => {
    const { id } = await params
    const parsed = cancelBody.safeParse(await readJson(req))
    if (!parsed.success) throw new ConnectError(422, 'invalid_body', 'Send { "reason": "…" }.', issuesOf(parsed.error))

    const booking = await findConnectBooking(ctx.tenantId, id)
    if (!['pending_payment', 'pending_confirmation', 'confirmed', 'cancelled'].includes(booking.status)) {
      throw new ConnectError(409, 'cannot_cancel', `A booking that is ${booking.status.replace('_', ' ')} can't be cancelled.`)
    }

    const admin = createAdminClient() as any
    if (booking.status !== 'cancelled') {
      try {
        await cancelBooking(admin, {
          tenantId: ctx.tenantId,
          bookingId: booking.id,
          reason: parsed.data.reason,
          source: 'connect',
        })
      } catch (err) {
        throw new ConnectError(409, 'cannot_cancel', err instanceof Error ? err.message : 'The booking could not be cancelled.')
      }
    }

    const fresh = await findConnectBooking(ctx.tenantId, booking.id)
    return {
      response: connectOk(toConnectBooking(fresh, await loadRoomTypes(ctx.tenantId))),
      summary: `Booking ${booking.booking_ref} cancelled: ${parsed.data.reason}`,
    }
  })
}
