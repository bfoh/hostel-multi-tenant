import { NextResponse, type NextRequest } from 'next/server'
import { ownerContext } from '@/lib/connect/owner-api'

/** DELETE — stop importing a calendar; its blocked dates are removed with it. */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await ownerContext()
  if (ctx instanceof NextResponse) return ctx
  const { id } = await params
  const { data, error } = await ctx.supabase.from('room_calendar_feeds').delete().eq('id', id).eq('tenant_id', ctx.tenantId).select('id')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data?.length) return NextResponse.json({ error: 'Calendar not found' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
