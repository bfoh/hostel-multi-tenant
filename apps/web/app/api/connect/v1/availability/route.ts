import type { NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { handleConnect } from '@/lib/connect/auth'
import { ConnectError, connectOk, issuesOf, readJson } from '@/lib/connect/respond'
import { loadRoomTypes, requireRoomType } from '@/lib/connect/room-types'
import { availabilityBody, calendarQuery } from '@/lib/connect/schemas'
import { addDays, daysBetween } from '@/lib/connect/calendar'
import { loadCalendar } from '@/lib/connect/settings'

export const runtime = 'nodejs'

/**
 * GET /api/connect/v1/availability?from=&to=[&room_type=]
 * The calendar Beddilo holds, to check what you sent. `to` is included.
 */
export async function GET(req: NextRequest) {
  return handleConnect(req, async (ctx) => {
    const sp = req.nextUrl.searchParams
    const q = calendarQuery.safeParse({ from: sp.get('from'), to: sp.get('to'), room_type: sp.get('room_type') ?? undefined })
    if (!q.success) throw new ConnectError(400, 'invalid_query', 'Check from, to and room_type.', issuesOf(q.error))

    const types = await loadRoomTypes(ctx.tenantId)
    const only = q.data.room_type ? [requireRoomType(types, q.data.room_type, 'room_type')] : types
    const calendar = await loadCalendar(ctx.tenantId, q.data.from, addDays(q.data.to, 1), undefined, only.map((t) => t.id))
    return {
      response: connectOk(
        only.map((t) => ({
          room_type: { id: t.id, code: t.code, name: t.name },
          days: Array.from(calendar.get(t.id)?.values() ?? []),
        })),
      ),
    }
  })
}

/**
 * PUT /api/connect/v1/availability
 * { updates: [{ room_type, from, to, units_available?, price?, closed?, min_stay? }] }
 * Each update changes only the fields it sends, for every night from `from`
 * to `to` (both included). A night sent for the first time without
 * units_available starts with 0 rooms free.
 */
export async function PUT(req: NextRequest) {
  return handleConnect(req, async (ctx) => {
    const parsed = availabilityBody.safeParse(await readJson(req))
    if (!parsed.success) throw new ConnectError(422, 'invalid_body', 'Check the updates.', issuesOf(parsed.error))

    const types = await loadRoomTypes(ctx.tenantId)
    const updates = parsed.data.updates.map((u, i) => {
      const type = requireRoomType(types, u.room_type, `updates.${i}.room_type`)
      const { room_type: _ref, ...fields } = u
      return { category_id: type.id, ...fields }
    })

    const { data, error } = await (createAdminClient() as any).rpc('connect_apply_calendar', {
      p_tenant_id: ctx.tenantId,
      p_updates: updates,
    })
    if (error) throw new Error(error.message)

    const nights = parsed.data.updates.reduce((n, u) => n + daysBetween(u.from, u.to) + 1, 0)
    return {
      response: connectOk({ updated_nights: data ?? nights }),
      summary: `Calendar: ${parsed.data.updates.length} update${parsed.data.updates.length === 1 ? '' : 's'}, ${nights} room-night${nights === 1 ? '' : 's'}`,
    }
  })
}
