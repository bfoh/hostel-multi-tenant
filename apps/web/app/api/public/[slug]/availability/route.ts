import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { enforceRateLimit, publicLimiter } from '@/lib/rate-limit'
import { getConnectSettings, loadCalendar } from '@/lib/connect/settings'
import { addDays, stayAvailability, unavailableMessage } from '@/lib/connect/calendar'

export const runtime = 'nodejs'

const DATE = /^\d{4}-\d{2}-\d{2}$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * GET /api/public/{slug}/availability?room_type=&check_in=&check_out=
 * Whether a room type can be booked for those dates, by the same rules the
 * booking itself uses, so the booking form can say so before the guest
 * fills it in: { available, message }. The booking checks again.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const limited = await enforceRateLimit(publicLimiter, req, 'availability')
  if (limited) return limited

  const sp = req.nextUrl.searchParams
  const roomType = sp.get('room_type') ?? ''
  const checkIn = sp.get('check_in') ?? ''
  const checkOut = sp.get('check_out') ?? ''
  if (!UUID.test(roomType) || !DATE.test(checkIn) || !DATE.test(checkOut) || checkOut <= checkIn) {
    return NextResponse.json({ error: 'Send room_type, check_in and check_out (YYYY-MM-DD).' }, { status: 400 })
  }

  const { slug } = await params
  const admin = createAdminClient() as any
  const { data: tenant } = await admin.from('tenants').select('id, is_active, online_booking_enabled').eq('slug', slug).maybeSingle()
  if (!tenant?.is_active || tenant.online_booking_enabled === false) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  const { data: category } = await admin
    .from('room_categories')
    .select('id, rate_unit')
    .eq('tenant_id', tenant.id)
    .eq('id', roomType)
    .eq('is_active', true)
    .maybeSingle()
  if (!category) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const ok = (available: boolean, message: string | null = null) =>
    NextResponse.json({ available, message }, { headers: { 'Cache-Control': 'no-store' } })

  const connect = await getConnectSettings(tenant.id, admin)
  if (connect.inventory_source === 'external') {
    const calendar = (await loadCalendar(tenant.id, checkIn, addDays(checkOut, 1), admin, [category.id])).get(category.id)
    const a = stayAvailability(calendar, category.rate_unit, checkIn, checkOut)
    return a.ok ? ok(true) : ok(false, unavailableMessage(a))
  }

  const { data: rooms, error } = await admin.rpc('room_free_for_dates', {
    p_tenant_id: tenant.id,
    p_category_id: category.id,
    p_in: checkIn,
    p_out: checkOut,
  })
  // Can't tell (e.g. before migration 157): let the booking decide.
  if (error) return ok(true)
  return (rooms ?? []).length > 0
    ? ok(true)
    : ok(false, 'This room isn’t available for those dates. Try other dates or another room.')
}
