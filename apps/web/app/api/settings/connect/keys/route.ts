import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { ownerContext } from '@/lib/connect/owner-api'
import { generateApiKey } from '@/lib/connect/keys'

const schema = z.object({ name: z.string().trim().min(1, 'Name the key').max(60) }).strict()

/** POST — a new Connect API key. The key is returned once; only its hash is kept. */
export async function POST(req: NextRequest) {
  const ctx = await ownerContext()
  if (ctx instanceof NextResponse) return ctx
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 422 })

  const { count } = await ctx.supabase
    .from('connect_api_keys')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', ctx.tenantId)
    .is('revoked_at', null)
  if ((count ?? 0) >= 5) {
    return NextResponse.json({ error: 'A property can have 5 active keys. Revoke one you no longer use first.' }, { status: 409 })
  }

  const { key, prefix, hash } = generateApiKey()
  const { data, error } = await ctx.supabase
    .from('connect_api_keys')
    .insert({ tenant_id: ctx.tenantId, name: parsed.data.name, key_prefix: prefix, key_hash: hash, created_by: ctx.userId })
    .select('id, name, key_prefix, created_at, last_used_at, revoked_at')
    .single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ key: data, secret: key }, { status: 201, headers: { 'Cache-Control': 'no-store' } })
}
