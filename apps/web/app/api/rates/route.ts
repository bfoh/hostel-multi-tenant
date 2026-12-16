import { NextResponse, type NextRequest } from 'next/server'
import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { createRateOverrideSchema, firstIssue } from '@/lib/pricing/rate-override-input'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 })

  const headersList = await headers()
  const tenantId = headersList.get('x-tenant-id')
  if (!tenantId) return NextResponse.json({ error: 'No tenant' }, { status: 400 })

  const { data, error } = await supabase
    .from('rate_overrides')
    .select('*, room_categories(id, name)')
    .eq('tenant_id', tenantId)
    .order('starts_on', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 })

  const headersList = await headers()
  const tenantId = headersList.get('x-tenant-id')
  if (!tenantId) return NextResponse.json({ error: 'No tenant' }, { status: 400 })

  const parsed = createRateOverrideSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: firstIssue(parsed.error) }, { status: 400 })
  const d = parsed.data

  if (d.category_id) {
    const { data: cat } = await supabase
      .from('room_categories')
      .select('id')
      .eq('id', d.category_id)
      .eq('tenant_id', tenantId)
      .maybeSingle()
    if (!cat) return NextResponse.json({ error: 'Room type not found' }, { status: 400 })
  }

  const { data, error } = await (supabase.from('rate_overrides') as any)
    .insert({
      tenant_id:   tenantId,
      category_id: d.category_id,
      name:        d.name,
      rate_type:   d.rate_type,
      value:       d.value,
      starts_on:   d.starts_on,
      ends_on:     d.ends_on,
      is_active:   d.is_active,
      notes:       d.notes || null,
    })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data, { status: 201 })
}
