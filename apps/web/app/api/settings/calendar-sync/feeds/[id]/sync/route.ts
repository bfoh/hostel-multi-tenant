import { NextResponse, type NextRequest } from 'next/server'
import { ownerContext } from '@/lib/connect/owner-api'
import { syncFeed } from '@/lib/ical/sync'
import { FEED_COLUMNS } from '@/lib/ical/settings'

/** POST — fetch a linked calendar now (at most once a minute). */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await ownerContext()
  if (ctx instanceof NextResponse) return ctx
  const { id } = await params
  const { data: feed } = await ctx.supabase
    .from('room_calendar_feeds')
    .select('id, tenant_id, room_id, name, url, last_synced_at')
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .maybeSingle()
  if (!feed) return NextResponse.json({ error: 'Calendar not found' }, { status: 404 })
  if (feed.last_synced_at && Date.now() - Date.parse(feed.last_synced_at) < 60_000) {
    return NextResponse.json({ error: 'Synced less than a minute ago. Try again shortly.' }, { status: 429 })
  }
  const result = await syncFeed(feed)
  const { data: saved } = await ctx.supabase.from('room_calendar_feeds').select(FEED_COLUMNS).eq('id', id).eq('tenant_id', ctx.tenantId).single()
  return NextResponse.json({ feed: saved, ok: result.ok, error: result.error ?? null, conflicts: result.conflicts })
}
