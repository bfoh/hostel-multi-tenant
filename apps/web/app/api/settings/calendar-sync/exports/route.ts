import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { ownerContext } from '@/lib/connect/owner-api'
import { exportUrl, newExportToken } from '@/lib/ical/settings'

const schema = z.object({ room_id: z.string().uuid() }).strict()

/**
 * POST — make a room's export link, or a new one in place of the old (the
 * old link stops working, e.g. if it was shared by mistake).
 */
export async function POST(req: NextRequest) {
  const ctx = await ownerContext()
  if (ctx instanceof NextResponse) return ctx
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid input' }, { status: 422 })

  const { data: room } = await ctx.supabase.from('rooms').select('id').eq('tenant_id', ctx.tenantId).eq('id', parsed.data.room_id).maybeSingle()
  if (!room) return NextResponse.json({ error: 'Room not found' }, { status: 404 })

  const token = newExportToken()
  const { error } = await ctx.supabase
    .from('room_ical_exports')
    .upsert({ room_id: room.id, tenant_id: ctx.tenantId, token, created_at: new Date().toISOString() }, { onConflict: 'room_id' })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ room_id: room.id, url: exportUrl(token) }, { headers: { 'Cache-Control': 'no-store' } })
}
