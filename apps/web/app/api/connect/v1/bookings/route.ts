import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { handleConnect } from '@/lib/connect/auth'
import { ConnectError, connectOk, issuesOf } from '@/lib/connect/respond'
import { loadRoomTypes } from '@/lib/connect/room-types'
import { CONNECT_BOOKING_COLUMNS, ONLINE_SOURCES, toConnectBooking } from '@/lib/connect/bookings'

export const runtime = 'nodejs'

const query = z.object({
  /** Only bookings changed after this time (ISO 8601), oldest first: poll with the last updated_at you saw. */
  updated_since: z.string().datetime({ offset: true }).optional(),
  /** pending: not yet acknowledged by your system. */
  acknowledged: z.enum(['true', 'false']).optional(),
  status: z.enum(['pending_payment', 'pending_confirmation', 'confirmed', 'checked_in', 'checked_out', 'cancelled', 'no_show']).optional(),
  /** online (default): made on Beddilo (website, widget, assistant). all: every booking. */
  source: z.enum(['online', 'all']).optional().default('online'),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
})

/**
 * GET /api/connect/v1/bookings
 * ?updated_since=&acknowledged=false&status=&source=online|all&limit=
 * Oldest change first. Use with webhooks, or alone by polling.
 */
export async function GET(req: NextRequest) {
  return handleConnect(req, async (ctx) => {
    const sp = Object.fromEntries(req.nextUrl.searchParams.entries())
    const q = query.safeParse(sp)
    if (!q.success) throw new ConnectError(400, 'invalid_query', 'Check the query.', issuesOf(q.error))

    let builder = (createAdminClient() as any)
      .from('bookings')
      .select(CONNECT_BOOKING_COLUMNS)
      .eq('tenant_id', ctx.tenantId)
      .order('updated_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(q.data.limit)
    if (q.data.updated_since) builder = builder.gt('updated_at', q.data.updated_since)
    if (q.data.status) builder = builder.eq('status', q.data.status)
    if (q.data.source === 'online') builder = builder.in('source', ONLINE_SOURCES as unknown as string[])
    if (q.data.acknowledged === 'true') builder = builder.eq('connect_status', 'acknowledged')
    if (q.data.acknowledged === 'false') builder = builder.or('connect_status.is.null,connect_status.eq.pending')

    const [types, { data, error }] = await Promise.all([loadRoomTypes(ctx.tenantId), builder])
    if (error) throw new Error(error.message)
    const bookings = ((data ?? []) as any[]).map((r) => toConnectBooking(r, types))
    return {
      response: connectOk({
        bookings,
        next_updated_since: bookings.length === q.data.limit ? bookings[bookings.length - 1].updated_at : null,
      }),
    }
  })
}
