import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { ownerContext } from '@/lib/connect/owner-api'
import { checkCalendarUrl, normaliseCalendarUrl } from '@/lib/ical/fetch'
import { syncFeed } from '@/lib/ical/sync'
import { FEED_COLUMNS, MAX_FEEDS_PER_ROOM } from '@/lib/ical/settings'

const schema = z.object({
  room_id: z.string().uuid(),
  name: z.string().trim().min(1, 'Say which site this calendar is from').max(60),
  url: z.string().trim().min(1, 'Paste the calendar link').max(2000),
}).strict()

/**
 * POST — link another site's calendar to a room. It's fetched straight
 * away; a link that doesn't give a calendar isn't saved, so mistakes show
 * now rather than as silent "no bookings".
 */
export async function POST(req: NextRequest) {
  const ctx = await ownerContext()
  if (ctx instanceof NextResponse) return ctx
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 422 })

  const problem = checkCalendarUrl(parsed.data.url)
  if (problem) return NextResponse.json({ error: problem }, { status: 422 })
  const url = normaliseCalendarUrl(parsed.data.url)

  const { data: room } = await ctx.supabase.from('rooms').select('id').eq('tenant_id', ctx.tenantId).eq('id', parsed.data.room_id).maybeSingle()
  if (!room) return NextResponse.json({ error: 'Room not found' }, { status: 404 })

  const { count } = await ctx.supabase
    .from('room_calendar_feeds')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', ctx.tenantId)
    .eq('room_id', room.id)
  if ((count ?? 0) >= MAX_FEEDS_PER_ROOM) {
    return NextResponse.json({ error: `A room can import ${MAX_FEEDS_PER_ROOM} calendars. Remove one first.` }, { status: 409 })
  }

  const { data: feed, error } = await ctx.supabase
    .from('room_calendar_feeds')
    .insert({ tenant_id: ctx.tenantId, room_id: room.id, name: parsed.data.name, url, created_by: ctx.userId })
    .select('id, tenant_id, room_id, name, url')
    .single()
  if (error) {
    const dup = error.code === '23505'
    return NextResponse.json({ error: dup ? 'This calendar is already linked to this room.' : error.message }, { status: dup ? 409 : 500 })
  }

  const result = await syncFeed(feed)
  if (!result.ok) {
    await ctx.supabase.from('room_calendar_feeds').delete().eq('id', feed.id).eq('tenant_id', ctx.tenantId)
    return NextResponse.json({ error: result.error ?? 'Couldn’t read this calendar.' }, { status: 422 })
  }

  const { data: saved } = await ctx.supabase.from('room_calendar_feeds').select(FEED_COLUMNS).eq('id', feed.id).eq('tenant_id', ctx.tenantId).single()
  return NextResponse.json({ feed: saved, conflicts: result.conflicts }, { status: 201 })
}
