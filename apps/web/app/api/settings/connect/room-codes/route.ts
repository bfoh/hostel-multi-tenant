import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { ownerContext } from '@/lib/connect/owner-api'

const schema = z
  .object({
    codes: z
      .array(
        z.object({
          category_id: z.string().uuid(),
          code: z.string().trim().max(64).regex(/^[A-Za-z0-9._:-]*$/, 'Codes use letters, digits, . _ : or -').nullable(),
        }).strict(),
      )
      .min(1)
      .max(200),
  })
  .strict()

/** PUT — the codes your own system uses for each room type (blank clears one). */
export async function PUT(req: NextRequest) {
  const ctx = await ownerContext()
  if (ctx instanceof NextResponse) return ctx
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 422 })

  const codes = parsed.data.codes.map((c) => ({ ...c, code: c.code ? c.code : null }))
  const seen = new Set<string>()
  for (const c of codes) {
    if (!c.code) continue
    const k = c.code.toLowerCase()
    if (seen.has(k)) return NextResponse.json({ error: `The code "${c.code}" is used twice. Each room type needs its own.` }, { status: 422 })
    seen.add(k)
  }

  // Clear first, so swapping two codes doesn't trip the unique index.
  const ids = codes.map((c) => c.category_id)
  const clear = await ctx.supabase.from('room_categories').update({ external_code: null }).eq('tenant_id', ctx.tenantId).in('id', ids)
  if (clear.error) return NextResponse.json({ error: clear.error.message }, { status: 500 })
  for (const c of codes) {
    if (!c.code) continue
    const { error } = await ctx.supabase
      .from('room_categories')
      .update({ external_code: c.code })
      .eq('tenant_id', ctx.tenantId)
      .eq('id', c.category_id)
    if (error) {
      const taken = error.code === '23505'
      return NextResponse.json({ error: taken ? `The code "${c.code}" is already used by another room type.` : error.message }, { status: taken ? 409 : 500 })
    }
  }
  return NextResponse.json({ ok: true })
}
