import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { ownerContext } from '@/lib/connect/owner-api'

const schema = z
  .object({
    inventory_source: z.enum(['beddilo', 'external']).optional(),
    system_name: z.string().trim().max(80).nullable().optional(),
    ack_timeout_minutes: z.number().int().min(2).max(1440).optional(),
  })
  .strict()

/** PATCH — Settings → Integrations: who manages rooms, the system's name, the alert delay. */
export async function PATCH(req: NextRequest) {
  const ctx = await ownerContext()
  if (ctx instanceof NextResponse) return ctx
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 422 })

  const values = { ...parsed.data, system_name: parsed.data.system_name === '' ? null : parsed.data.system_name }
  const { data, error } = await ctx.supabase
    .from('connect_settings')
    .upsert({ tenant_id: ctx.tenantId, ...values }, { onConflict: 'tenant_id' })
    .select('inventory_source, system_name, ack_timeout_minutes')
    .single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ settings: data })
}
