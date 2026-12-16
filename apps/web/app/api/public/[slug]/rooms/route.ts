import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { offerOn, todayISO } from '@/lib/pricing/rate-overrides'
import { loadTenantRateOverrides } from '@/lib/pricing/load-rate-overrides'

export const runtime = 'edge'
export const revalidate = 60 // 1 min — availability changes frequently

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params
  const supabase = createAdminClient()

  // Resolve tenant
  const { data: tenant } = await supabase
    .from('tenants')
    .select('id, is_active, online_booking_enabled')
    .eq('slug', slug)
    .single()

  if (!tenant || !tenant.is_active) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  // Owner-paused online booking — same toggle as the main booking page.
  if (tenant.online_booking_enabled === false) {
    return NextResponse.json([])
  }

  // Fetch active categories with available room count
  const { data: categories, error } = await supabase
    .from('room_categories')
    .select(`
      id, name, type, base_rate, rate_unit, capacity, amenities, description, image_urls, sort_order,
      rooms(id, status)
    `)
    .eq('tenant_id', tenant.id)
    .eq('is_active', true)
    .order('sort_order')

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Today's price with any discount from Settings → Rates. base_rate stays
  // the usual price, so existing callers keep working.
  const overrides = await loadTenantRateOverrides(tenant.id, supabase as any)
  const today = todayISO()

  const result = (categories ?? []).map(cat => {
    const rooms = Array.isArray(cat.rooms) ? cat.rooms : []
    const available = rooms.filter(r => r.status === 'available').length
    const total     = rooms.length
    const offer = offerOn(cat.base_rate, cat.id, today, overrides)
    return {
      id:          cat.id,
      name:        cat.name,
      type:        cat.type,
      base_rate:   cat.base_rate,
      rate_unit:   cat.rate_unit,
      price_today: offer.price,
      offer:       offer.deal,
      capacity:    cat.capacity,
      amenities:   cat.amenities ?? [],
      description: cat.description,
      image_urls:  cat.image_urls ?? [],
      available,
      total,
    }
  })

  return NextResponse.json(result)
}
