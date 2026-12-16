import { createAdminClient } from '@/lib/supabase/admin'
import { bedsFreeByTenant } from '@/lib/marketplace-public'
import { offerOn, todayISO, type RoomOffer } from '@/lib/pricing/rate-overrides'
import { loadRateOverrides } from '@/lib/pricing/load-rate-overrides'
import { externallyManaged, tonightPrices } from '@/lib/connect/settings'
import type { BusinessType } from '@/lib/tenant/host-classification'

/**
 * Marketplace-facing vertical — distinct from the DB business_type column
 * and from BusinessType (which also drives subdomain routing, see
 * lib/tenant/host-classification.ts, and can't be split three ways without
 * touching that). 'hostel' maps straight to business_type='hostel'. 'hotel'
 * and 'apartment' both live under business_type='hotel', further split by
 * the tenants.accommodation_type column (migration 131) so the two have
 * separate marketplace pools despite sharing one vertical/subdomain root.
 */
export type MarketplaceVertical = 'hostel' | 'hotel' | 'apartment'

export interface DirectoryListing {
  slug:           string
  name:           string
  tagline:        string | null
  logo_url:       string | null
  primary_color:  string | null
  address_city:   string | null
  address_region: string | null
  business_type:  BusinessType
  /** tenants.accommodation_type — 'hotel' or 'apartment' within the hotel
   *  pool; hostels carry the column default and ignore it. */
  accommodation_type: string | null
  from_rate:      number
  /** Billing unit of the room type that sets from_rate (room_categories.
   *  rate_unit: 'night' | 'week' | 'month' | 'semester') — so a card never
   *  implies a semester-priced hostel bed is a nightly rate. */
  from_rate_unit: string
  /** The usual price of that room type when from_rate is a discount
   *  (Settings → Rates), shown crossed out; else null/absent. */
  from_rate_was?: number | null
  /** The best discount on any room type today, in whole percent. */
  deal_percent?: number | null
  category_count: number
  /** The tenant's own owner-uploaded property photo (tenants.hero_image_url)
   *  when set, else the first photo found across its active room
   *  categories — always a real owner upload, never a stock image or the
   *  tenant's logo. */
  hero_image_url: string | null
  created_at:     string
  /** Live beds across the property's rooms (room_occupancy_v, rooms under
   *  maintenance or blocked count as not free), only when the search asked
   *  for it with withAvailability and only for hostels: hotel and apartment
   *  availability depends on dates, which the directory doesn't take. */
  beds?: { available: number; total: number } | null
}

export interface DirectorySearchParams {
  /** Which vertical to search — every caller is a specific vertical's
   *  marketplace page, so this is required rather than defaulting. */
  businessType: MarketplaceVertical | 'all'
  city?:   string | null
  region?: string | null
  q?:      string | null
  /** One free-text box ("Where are you going?"): matches the town or the
   *  property name. */
  where?:  string | null
  /** Starting-price range in pesewas (the listing's cheapest room). */
  minRate?: number | null
  maxRate?: number | null
  page?:   number
  limit?:  number
  /** 'featured': newest first, but listings with a real photo lead. */
  sort?:   'name' | 'price_asc' | 'price_desc' | 'newest' | 'featured'
  /** Add live beds free to the returned hostel listings (one extra query). */
  withAvailability?: boolean
}

/**
 * Text for a PostgREST or() filter value: letters, digits, spaces and the
 * punctuation place and property names use. Everything else (commas,
 * brackets, quotes, wildcards) would change the filter's meaning, so it
 * becomes a space.
 */
export function cleanSearchText(text: string): string {
  return text.replace(/[^\p{L}\p{N}\s'.&-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)
}


/**
 * Public, cross-tenant listing search shared by /api/public/directory, the
 * /browse directory page, and the homepage's "Featured" section — one query
 * implementation instead of three, and pages call it directly server-side
 * rather than self-fetching their own API route. Serves all three
 * marketplace verticals via the same tenants/room_categories tables:
 * 'hostel' filters business_type alone, while 'hotel'/'apartment' both
 * filter business_type='hotel' and are further split by accommodation_type.
 *
 * Visibility: listed_publicly = true and status in
 * ('trial','active','trial_expired') — i.e. tenant.is_active (migration
 * 119). A trial_expired tenant's listing stays live on purpose. Also
 * requires at least one active room_categories row.
 */
export async function searchListings(
  params: DirectorySearchParams,
): Promise<{ listings: DirectoryListing[]; total: number }> {
  const { businessType, city, region, q, where, minRate, maxRate, page = 1, limit = 20, sort = 'name', withAvailability = false } = params
  const offset = (Math.max(1, page) - 1) * limit

  const supabase = createAdminClient()

  // The inner join fans out one row per matching category, so paginating
  // this query directly would paginate over categories, not tenants. Fetch
  // a generous flat batch instead, group into distinct tenants in JS, then
  // paginate the grouped result — correct at the realistic scale of a
  // regional directory, without needing a materialized view.
  let query = supabase
    .from('tenants')
    .select('id, slug, name, tagline, logo_url, hero_image_url, primary_color, address_city, address_region, business_type, accommodation_type, created_at, room_categories!inner(id, base_rate, rate_unit, is_active, image_urls, sort_order)')
    .eq('listed_publicly', true)
    .in('status', ['trial', 'active', 'trial_expired'])
    .eq('room_categories.is_active', true)

  if (businessType === 'hostel') {
    query = query.eq('business_type', 'hostel')
  } else if (businessType !== 'all') {
    query = query.eq('business_type', 'hotel').eq('accommodation_type', businessType)
  }

  if (city)   query = query.ilike('address_city', `%${city}%`)
  if (region) query = query.eq('address_region', region)
  if (q)      query = query.ilike('name', `%${q}%`)
  const whereText = where ? cleanSearchText(where) : ''
  if (whereText) query = query.or(`address_city.ilike.*${whereText}*,name.ilike.*${whereText}*`)

  const { data, error } = await query.order('name').limit(1000)
  if (error) throw new Error(error.message)

  const byTenant = new Map<string, DirectoryListing>()
  const tenantIds = new Map<DirectoryListing, string>()

  // Today's prices: seasonal prices and discounts from Settings → Rates, so
  // cards, price filters and sorting use what a guest would pay today.
  const rows = (data ?? []) as any[]
  const ids = Array.from(new Set(rows.map((r) => r.id as string)))
  const today = todayISO()
  const [overridesByTenant, external] = await Promise.all([
    loadRateOverrides(ids, supabase as any),
    externallyManaged(ids, supabase as any),
  ])
  // A property whose own system manages its rooms (Beddilo Connect) may set
  // tonight's price per room type.
  const calendarPrice = await tonightPrices(Array.from(external), today, supabase as any)

  for (const row of rows) {
    const categories = (Array.isArray(row.room_categories) ? row.room_categories : [row.room_categories])
      .filter((c: any) => c?.is_active)
      .sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    if (categories.length === 0) continue

    const overrides = overridesByTenant.get(row.id) ?? []
    const offers = categories.map((c: any) => ({ unit: c.rate_unit as string, offer: offerOn(calendarPrice.get(c.id) ?? (c.base_rate as number), c.id as string, today, overrides) }))
    const activeRates = offers.map((o: { offer: RoomOffer }) => o.offer.price)
    const firstPhoto = categories.map((c: any) => (c.image_urls ?? [])[0]).find(Boolean) ?? null

    const existing = byTenant.get(row.id)
    const minRate = Math.min(...activeRates)
    const cheapest = offers.find((o: { offer: RoomOffer }) => o.offer.price === minRate)
    const minRateUnit: string = cheapest?.unit ?? 'semester'
    const minRateWas: number | null = cheapest?.offer.was ?? null
    const dealPercent = Math.max(0, ...offers.map((o: { offer: RoomOffer }) => o.offer.deal?.percent ?? 0)) || null
    if (existing) {
      if (minRate < existing.from_rate) {
        existing.from_rate = minRate
        existing.from_rate_unit = minRateUnit
        existing.from_rate_was = minRateWas
      }
      if (dealPercent && dealPercent > (existing.deal_percent ?? 0)) existing.deal_percent = dealPercent
      existing.category_count += activeRates.length
      if (!existing.hero_image_url && firstPhoto) existing.hero_image_url = firstPhoto
    } else {
      byTenant.set(row.id, {
        slug: row.slug, name: row.name, tagline: row.tagline, logo_url: row.logo_url,
        primary_color: row.primary_color, address_city: row.address_city, address_region: row.address_region,
        business_type: row.business_type, accommodation_type: row.accommodation_type ?? null,
        from_rate: minRate, from_rate_unit: minRateUnit, from_rate_was: minRateWas, deal_percent: dealPercent,
        category_count: activeRates.length,
        hero_image_url: row.hero_image_url ?? firstPhoto,
        created_at: row.created_at,
      })
      tenantIds.set(byTenant.get(row.id)!, row.id)
    }
  }

  let all = Array.from(byTenant.values())
    .filter((l) => (minRate == null || l.from_rate >= minRate) && (maxRate == null || l.from_rate <= maxRate))
  if (sort === 'price_asc')  all = all.sort((a, b) => a.from_rate - b.from_rate)
  if (sort === 'price_desc') all = all.sort((a, b) => b.from_rate - a.from_rate)
  if (sort === 'newest' || sort === 'featured') all = all.sort((a, b) => b.created_at.localeCompare(a.created_at))
  if (sort === 'featured')   all = [...all.filter((l) => l.hero_image_url), ...all.filter((l) => !l.hero_image_url)]
  // 'name' is already the DB sort order

  const listings = all.slice(offset, offset + limit)
  // Beddilo's bed counts say nothing about a property whose own system
  // manages its rooms, so those cards show no count.
  if (withAvailability) await addBedsFree(listings.filter((l) => !external.has(tenantIds.get(l)!)), tenantIds)
  return { listings, total: all.length }
}

/** Fills listing.beds for the hostels in `listings`. A failed lookup
 *  leaves beds unset, so the cards show no availability rather than a
 *  wrong number. */
async function addBedsFree(listings: DirectoryListing[], tenantIds: Map<DirectoryListing, string>) {
  const hostels = listings.filter((l) => l.business_type === 'hostel')
  if (hostels.length === 0) return
  const byTenant = await bedsFreeByTenant(hostels.map((l) => tenantIds.get(l)!))
  if (!byTenant) return
  for (const l of hostels) l.beds = byTenant.get(tenantIds.get(l)!) ?? null
}
