import type { NextRequest } from 'next/server'
import { handleConnect } from '@/lib/connect/auth'
import { connectOk } from '@/lib/connect/respond'
import { loadRoomTypes } from '@/lib/connect/room-types'
import { toConnectBooking } from '@/lib/connect/bookings'
import { findConnectBooking } from '@/lib/connect/find-booking'

export const runtime = 'nodejs'

/** GET /api/connect/v1/bookings/{id or reference} */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handleConnect(req, async (ctx) => {
    const { id } = await params
    const [row, types] = await Promise.all([findConnectBooking(ctx.tenantId, id), loadRoomTypes(ctx.tenantId)])
    return { response: connectOk(toConnectBooking(row, types)) }
  })
}
