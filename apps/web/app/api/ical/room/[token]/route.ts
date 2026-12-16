import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { buildICal, fullRanges, holdRange, type StayInterval } from '@/lib/ical/build'
import { todayISO } from '@/lib/pricing/rate-overrides'
import { enforceRateLimit, publicLimiter } from '@/lib/rate-limit'

export const runtime = 'nodejs'

const TOKEN = /^[A-Za-z0-9_-]{32,64}$/

/**
 * GET /api/ical/room/{token}.ics — one room's Beddilo bookings as an iCal
 * feed, for Airbnb, Booking.com and others to import (Settings → Calendar
 * sync). The token is the only key: anyone with the link sees which dates
 * are booked, never who booked them. A new link can be made at any time,
 * which stops the old one.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const limited = await enforceRateLimit(publicLimiter, req, 'ical')
  if (limited) return limited

  const token = (await params).token.replace(/\.ics$/i, '')
  if (!TOKEN.test(token)) return new NextResponse('Not found', { status: 404 })

  const admin = createAdminClient() as any
  const { data: link } = await admin
    .from('room_ical_exports')
    .select('room_id, tenant_id, rooms(room_number, status, room_categories(name, capacity)), tenants(name, business_type, is_active)')
    .eq('token', token)
    .maybeSingle()
  const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null)
  const room = one<any>(link?.rooms)
  const tenant = one<any>(link?.tenants)
  if (!link || !room || !tenant?.is_active) return new NextResponse('Not found', { status: 404 })

  const today = todayISO()
  const { data: bookings } = await admin
    .from('bookings')
    .select('id, check_in_date, check_out_date')
    .eq('tenant_id', link.tenant_id)
    .eq('room_id', link.room_id)
    .not('status', 'in', '("cancelled","no_show","checked_out")')
    .gte('check_out_date', today)
    .order('check_in_date')
    .limit(2000)

  const category = one<any>(room.room_categories)
  const capacity = tenant.business_type === 'hotel' ? 1 : Math.max(1, category?.capacity ?? 1)
  const stays: StayInterval[] = ((bookings ?? []) as any[])
    .filter((b) => b.check_out_date)
    .map((b) => ({ id: b.id, check_in: b.check_in_date, check_out: b.check_out_date }))
  const ranges = fullRanges(stays, capacity, link.room_id)
  if (room.status === 'maintenance' || room.status === 'blocked') ranges.push(holdRange(link.room_id, today))

  const body = buildICal({
    calendarName: `${tenant.name} — Room ${room.room_number}`,
    ranges,
    now: new Date(),
  })
  return new NextResponse(body, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `inline; filename="room-${String(room.room_number).replace(/[^A-Za-z0-9_-]/g, '')}.ics"`,
      'Cache-Control': 'public, max-age=300',
      'X-Robots-Tag': 'noindex',
    },
  })
}
