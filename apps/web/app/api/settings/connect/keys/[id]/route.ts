import { NextResponse, type NextRequest } from 'next/server'
import { ownerContext } from '@/lib/connect/owner-api'

/** DELETE — revoke a key. Calls with it stop working at once; the row stays for the log. */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await ownerContext()
  if (ctx instanceof NextResponse) return ctx
  const { id } = await params
  const { data, error } = await ctx.supabase
    .from('connect_api_keys')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .is('revoked_at', null)
    .select('id, revoked_at')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data?.length) return NextResponse.json({ error: 'Key not found or already revoked' }, { status: 404 })
  return NextResponse.json({ key: data[0] })
}
