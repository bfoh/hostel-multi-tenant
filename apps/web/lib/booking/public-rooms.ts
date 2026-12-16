import { createAdminClient } from '@/lib/supabase/admin'
import { offerOn, todayISO, type RateOverride, type RoomOffer } from '@/lib/pricing/rate-overrides'
import { loadTenantRateOverrides } from '@/lib/pricing/load-rate-overrides'
import { getConnectSettings, loadCalendar } from '@/lib/connect/settings'
import { addDays, calendarPrice, publicAvailability, type CalendarDay } from '@/lib/connect/calendar'

/** How far ahead the booking page knows an externally managed calendar. */
export const PUBLIC_CALENDAR_DAYS = 400

/**
 * Room types a guest can book online, with live free-bed counts. Shared by
 * the property's own booking page (/book on its host) and the marketplace
 * booking page (/book/<slug>), so both show the same rooms and availability.
 */
export interface BookableCategory {
  id: string
  name: string
  type: string
  base_rate: number
  rate_unit: string
  capacity: number
  amenities: string[]
  description: string | null
  image_urls: string[]
  available: number
  total: number
  /** Today's price: lower than base_rate (with the usual price to cross
   *  out) when a discount from Settings → Rates is on. */
  offer: RoomOffer
  /** The seasonal prices and discounts that can apply to this room type,
   *  so the booking page prices the guest's dates exactly as the server
   *  will. Guest-safe columns only. */
  rate_overrides: RateOverride[]
  /** Only for a property whose own system manages its rooms (Beddilo
   *  Connect): the nights it has sent, from today, so the booking page can
   *  check dates and price them as the server will. */
  calendar?: CalendarDay[]
}

interface OccupancyRow {
  room_id: string
  category_id: string
  capacity: number
  free_beds: number
  manual_status: string
}

export async function getBookableCategories(tenantId: string): Promise<BookableCategory[]> {
  const supabase = createAdminClient()

  const [{ data: catData }, { data: occData }, overrides, connect, { data: tenantRow }, { data: blockedToday }] = await Promise.all([
    supabase
      .from('room_categories')
      .select('id, name, type, base_rate, rate_unit, capacity, amenities, description, image_urls')
      .eq('tenant_id', tenantId)
      .eq('is_active', true)
      .order('sort_order'),
    supabase
      .from('room_occupancy_v')
      .select('room_id, category_id, capacity, free_beds, manual_status')
      .eq('tenant_id', tenantId),
    loadTenantRateOverrides(tenantId, supabase as any),
    getConnectSettings(tenantId, supabase as any),
    supabase.from('tenants').select('business_type').eq('id', tenantId).maybeSingle(),
    // Rooms another site's calendar says are taken tonight (migration 157;
    // none before it is applied).
    (supabase as any).from('room_blocks').select('room_id').eq('tenant_id', tenantId).lte('starts_on', todayISO()).gt('ends_on', todayISO()),
  ])
  const today = todayISO()
  // Hotels and apartments are booked by date: a room taken tonight may be
  // free on the guest's dates, which the booking page checks as they pick
  // them. So a room type is bookable when it has any room not on hold.
  const byDate = (tenantRow as { business_type?: string } | null)?.business_type === 'hotel'
  const blocked = new Set(((blockedToday ?? []) as Array<{ room_id: string }>).map((r) => r.room_id))
  const external = connect.inventory_source === 'external'
  const calendars = external
    ? await loadCalendar(tenantId, today, addDays(today, PUBLIC_CALENDAR_DAYS), supabase as any)
    : null

  const occByCat = new Map<string, { available: number; total: number }>()
  for (const row of (occData ?? []) as unknown as OccupancyRow[]) {
    const agg = occByCat.get(row.category_id) ?? { available: 0, total: 0 }
    const onHold = row.manual_status === 'maintenance' || row.manual_status === 'blocked'
    if (byDate) {
      if (!onHold) { agg.available += 1; agg.total += 1 }
    } else {
      agg.total += row.capacity
      if (!onHold && !blocked.has(row.room_id)) agg.available += row.free_beds
    }
    occByCat.set(row.category_id, agg)
  }

  type RawCategory = Omit<BookableCategory, 'amenities' | 'image_urls' | 'available' | 'total' | 'offer' | 'rate_overrides'> & {
    amenities: string[] | null
    image_urls: string[] | null
  }
  return ((catData ?? []) as unknown as RawCategory[]).map((cat) => {
    const calendar = calendars?.get(cat.id)
    // The property's own system says what's free (lib/connect/calendar.ts).
    const occ = calendars ? publicAvailability(calendar, today) : occByCat.get(cat.id) ?? { available: 0, total: 0 }
    const todayBase = calendarPrice(calendar, today) ?? cat.base_rate
    return {
      id: cat.id,
      name: cat.name,
      type: cat.type,
      base_rate: cat.base_rate,
      rate_unit: cat.rate_unit,
      capacity: cat.capacity,
      amenities: cat.amenities ?? [],
      description: cat.description ?? null,
      image_urls: cat.image_urls ?? [],
      available: occ.available,
      total: occ.total,
      offer: offerOn(todayBase, cat.id, today, overrides),
      rate_overrides: overrides.filter((o) => o.category_id === null || o.category_id === cat.id),
      ...(calendars ? { calendar: Array.from(calendar?.values() ?? []) } : {}),
    }
  })
}

/** A Ghana number as a wa.me link (0XX… → 233XX…). */
export function whatsappHref(phone: string): string {
  return `https://wa.me/${phone.replace(/\D/g, '').replace(/^0/, '233')}`
}
