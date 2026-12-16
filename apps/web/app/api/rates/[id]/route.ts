import { NextResponse, type NextRequest } from 'next/server'
import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { createRateOverrideSchema, updateRateOverrideSchema, firstIssue } from '@/lib/pricing/rate-override-input'

async function getTenantId() {
  const h = await headers()
  return h.get('x-tenant-id')
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 })

  const tenantId = await getTenantId()
  if (!tenantId) return NextResponse.json({ error: 'No tenant' }, { status: 400 })

  const { id } = await params
  const parsed = updateRateOverrideSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: firstIssue(parsed.error) }, { status: 400 })

  // Check the change against the whole row (a new value on an existing
  // discount must still be 100% or less; a new end date must follow the
  // existing start date).
  const { data: current } = await supabase
    .from('rate_overrides')
    .select('name, category_id, rate_type, value, starts_on, ends_on, is_active, notes')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!current) return NextResponse.json({ error: 'Rate not found' }, { status: 404 })

  const row = current as unknown as Record<string, unknown>
  const merged = createRateOverrideSchema.safeParse({ ...row, value: Number(row.value), ...parsed.data })
  if (!merged.success) return NextResponse.json({ error: firstIssue(merged.error) }, { status: 400 })

  if (parsed.data.category_id) {
    const { data: cat } = await supabase
      .from('room_categories')
      .select('id')
      .eq('id', parsed.data.category_id)
      .eq('tenant_id', tenantId)
      .maybeSingle()
    if (!cat) return NextResponse.json({ error: 'Room type not found' }, { status: 400 })
  }

  const { error } = await (supabase.from('rate_overrides') as any)
    .update(parsed.data)
    .eq('id', id)
    .eq('tenant_id', tenantId)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 })

  const tenantId = await getTenantId()
  if (!tenantId) return NextResponse.json({ error: 'No tenant' }, { status: 400 })

  const { id } = await params

  const { error } = await supabase
    .from('rate_overrides')
    .delete()
    .eq('id', id)
    .eq('tenant_id', tenantId)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
