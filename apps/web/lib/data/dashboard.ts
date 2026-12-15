import { createAdminClient } from '@/lib/supabase/admin'
import { getServerTenantId } from '@/lib/auth/tenant'
import { getBookingRevenueBreakdown } from '@/lib/data/booking-finance'
import { listingPhotoProgress, type ListingPhotoProgress } from '@/lib/listing-photos'
import type { DirectoryListing } from '@/lib/directory'

/**
 * Occupancy summary: total rooms, occupied rooms, pct.
 */
export async function getOccupancySummary() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return { total: 0, occupied: 0, pct: 0 }

  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('rooms')
    .select('status')
    .eq('tenant_id', tenantId)

  if (error || !data) return { total: 0, occupied: 0, pct: 0 }

  const total = data.length
  const occupied = data.filter((r) => r.status === 'occupied').length
  const pct = total > 0 ? Math.round((occupied / total) * 100) : 0

  return { total, occupied, pct }
}

/**
 * Revenue this month and last month (in pesewas).
 */
export async function getRevenueStats() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return { thisMonth: 0, lastMonth: 0, change: 0 }

  const now = new Date()
  const thisMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const nextMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
  const lastMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1))

  const [thisMonthRows, lastMonthRows] = await Promise.all([
    getBookingRevenueBreakdown(tenantId, thisMonthStart, nextMonthStart),
    getBookingRevenueBreakdown(tenantId, lastMonthStart, thisMonthStart),
  ])

  const thisMonth = thisMonthRows.reduce((sum, row) => sum + row.total_amount, 0)
  const lastMonth = lastMonthRows.reduce((sum, row) => sum + row.total_amount, 0)
  const change = lastMonth > 0 ? ((thisMonth - lastMonth) / lastMonth) * 100 : 0

  return { thisMonth, lastMonth, change }
}

/**
 * Booking stats: pending bookings, today's check-ins, today's check-outs.
 */
export async function getBookingStats() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return { pending: 0, todayCheckIns: 0, todayCheckOuts: 0 }

  const supabase = createAdminClient()
  const today = new Date().toISOString().slice(0, 10)

  const [pendingRes, checkInsRes, checkOutsRes] = await Promise.all([
    supabase
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .eq('status', 'pending_payment'),
    supabase
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .eq('check_in_date', today)
      .in('status', ['confirmed', 'checked_in']),
    supabase
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .eq('check_out_date', today)
      .eq('status', 'checked_in'),
  ])

  return {
    pending: pendingRes.count ?? 0,
    todayCheckIns: checkInsRes.count ?? 0,
    todayCheckOuts: checkOutsRes.count ?? 0,
  }
}

/**
 * Alert count: overdue bookings (unpaid + check_in_date passed) + pending maintenance.
 */
export async function getAlertCount() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return 0

  const supabase = createAdminClient()
  const today = new Date().toISOString().slice(0, 10)

  const { count } = await supabase
    .from('bookings')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .eq('payment_status', 'unpaid')
    .lt('check_in_date', today)
    .in('status', ['confirmed', 'checked_in'])

  return count ?? 0
}

/**
 * Recent bookings for the activity list on the dashboard.
 */
export async function getRecentBookings(limit = 8) {
  const tenantId = await getServerTenantId()
  if (!tenantId) return []

  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('bookings')
    .select(`
      id,
      booking_ref,
      status,
      payment_status,
      check_in_date,
      check_out_date,
      final_amount,
      source,
      created_at,
      occupant:occupants(first_name, last_name, phone),
      room:rooms(room_number, block, category:room_categories(name))
    `)
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) return []
  return data ?? []
}

/**
 * 7-day occupancy trend for the chart.
 */
export async function getOccupancyTrend() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return []

  const supabase = createAdminClient()

  // Get room count first
  const { data: rooms } = await supabase
    .from('rooms')
    .select('status')
    .eq('tenant_id', tenantId)

  const totalRooms = rooms?.length ?? 0
  if (totalRooms === 0) return []

  // For each of the last 7 days, count bookings that were checked_in
  const days: { date: string; occupied: number; total: number; pct: number }[] = []

  for (let i = 6; i >= 0; i--) {
    const date = new Date()
    date.setDate(date.getDate() - i)
    const dateStr = date.toISOString().slice(0, 10)

    const { count } = await supabase
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .lte('check_in_date', dateStr)
      .or(`check_out_date.gt.${dateStr},check_out_date.is.null`)
      .in('status', ['confirmed', 'checked_in', 'checked_out'])

    const occupied = count ?? 0
    days.push({
      date: dateStr,
      occupied,
      total: totalRooms,
      pct: Math.round((occupied / totalRooms) * 100),
    })
  }

  return days
}

/**
 * Setup checklist: which onboarding steps the tenant has completed.
 */
export async function getSetupChecklist() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return { hasCategory: false, hasRoom: false, hasOccupant: false, hasBooking: false }

  const supabase = createAdminClient()

  const [categories, rooms, occupants, bookings] = await Promise.all([
    supabase.from('room_categories').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId),
    supabase.from('rooms').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId),
    supabase.from('occupants').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId),
    supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId),
  ])

  return {
    hasCategory: (categories.count ?? 0) > 0,
    hasRoom:     (rooms.count ?? 0) > 0,
    hasOccupant: (occupants.count ?? 0) > 0,
    hasBooking:  (bookings.count ?? 0) > 0,
  }
}

/**
 * Revenue breakdown: cash vs digital for the current month.
 */
export async function getRevenueBreakdown() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return { total: 0, cash: 0, digital: 0, cashPct: 0, digitalPct: 0 }

  const now = new Date()
  const thisMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const nextMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
  const rows = await getBookingRevenueBreakdown(tenantId, thisMonthStart, nextMonthStart)
  const total   = rows.reduce((s, row) => s + row.total_amount, 0)
  const cash    = rows.filter(row => row.method === 'cash').reduce((s, row) => s + row.total_amount, 0)
  const digital = total - cash

  return {
    total,
    cash,
    digital,
    cashPct:    total > 0 ? Math.round((cash    / total) * 100) : 0,
    digitalPct: total > 0 ? Math.round((digital / total) * 100) : 0,
  }
}

/**
 * The owner's marketplace listing as guests see it, plus how far its photos
 * are (see lib/listing-photos.ts). `listing` is the same shape the
 * marketplace cards use, so the dashboard can show the real card; it is
 * null when the property has no active room type yet (no card to show).
 */
export async function getListingPhotoStatus(): Promise<{
  listed: boolean
  progress: ListingPhotoProgress
  listing: DirectoryListing | null
} | null> {
  const tenantId = await getServerTenantId()
  if (!tenantId) return null

  const admin = createAdminClient()
  const [{ data: t }, { data: cats }] = await Promise.all([
    admin
      .from('tenants')
      .select('slug, name, tagline, logo_url, hero_image_url, primary_color, address_city, address_region, business_type, accommodation_type, created_at, listed_publicly')
      .eq('id', tenantId)
      .maybeSingle(),
    admin
      .from('room_categories')
      .select('name, base_rate, rate_unit, image_urls, sort_order')
      .eq('tenant_id', tenantId)
      .eq('is_active', true)
      .order('sort_order'),
  ])
  if (!t) return null

  const categories = (cats ?? []) as { name: string; base_rate: number; rate_unit: string; image_urls: string[] | null }[]
  const progress = listingPhotoProgress(t.hero_image_url, categories)

  let listing: DirectoryListing | null = null
  if (categories.length > 0) {
    const minRate = Math.min(...categories.map((c) => c.base_rate))
    const firstPhoto = categories.map((c) => (c.image_urls ?? [])[0]).find(Boolean) ?? null
    listing = {
      slug: t.slug, name: t.name, tagline: t.tagline, logo_url: t.logo_url,
      primary_color: t.primary_color, address_city: t.address_city, address_region: t.address_region,
      business_type: t.business_type as DirectoryListing['business_type'],
      accommodation_type: (t as { accommodation_type?: string | null }).accommodation_type ?? null,
      from_rate: minRate,
      from_rate_unit: categories.find((c) => c.base_rate === minRate)?.rate_unit ?? 'semester',
      category_count: categories.length,
      hero_image_url: t.hero_image_url ?? firstPhoto,
      created_at: t.created_at,
    }
  }

  return { listed: t.listed_publicly !== false, progress, listing }
}
