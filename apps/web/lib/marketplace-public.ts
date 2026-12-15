import { createAdminClient } from '@/lib/supabase/admin'
import { displayName } from '@/lib/listing-display'

/**
 * Public marketplace reads that span several properties on purpose, kept in
 * one file so the tenant-scoping audit can allow exactly these
 * (scripts/audit-tenant-scoping.mjs, SAFE_BY_DESIGN_PREFIXES):
 *
 *   • bedsFreeByTenant: free-bed totals for tenant ids the caller already
 *     got from the directory search, which only returns listed properties.
 *   • featuredReviews: guest reviews a property approved and chose to
 *     feature, only from properties listed on the marketplace (inner join on
 *     tenants.listed_publicly). The same reviews each property page shows.
 *
 * Nothing else belongs here: any other query needs its own tenant filter.
 */

interface OccupancyRow {
  tenant_id:     string
  free_beds:     number
  capacity:      number
  manual_status: string | null
}

/** Beds free and in total per tenant, counted as the property page counts
 *  them: rooms under maintenance or blocked have none free. Null when the
 *  lookup fails, so callers show no availability rather than a wrong one. */
export async function bedsFreeByTenant(
  tenantIds: string[],
): Promise<Map<string, { available: number; total: number }> | null> {
  if (tenantIds.length === 0) return new Map()
  const { data, error } = await createAdminClient()
    .from('room_occupancy_v')
    .select('tenant_id, free_beds, capacity, manual_status')
    .in('tenant_id', tenantIds)
  if (error) return null
  const byTenant = new Map<string, { available: number; total: number }>()
  for (const row of (data ?? []) as unknown as OccupancyRow[]) {
    const agg = byTenant.get(row.tenant_id) ?? { available: 0, total: 0 }
    agg.total += row.capacity
    if (row.manual_status !== 'maintenance' && row.manual_status !== 'blocked') agg.available += row.free_beds
    byTenant.set(row.tenant_id, agg)
  }
  return byTenant
}

export interface MarketplaceReview {
  rating: number | null
  comments: string
  /** First name and last initial. */
  guest: string
  property: string
  slug: string
}

/** The newest featured reviews across listed properties. Any failure
 *  returns none, which hides the homepage section. */
export async function featuredReviews(limit = 6): Promise<MarketplaceReview[]> {
  try {
    const { data, error } = await createAdminClient()
      .from('occupant_feedback')
      .select('overall_rating, comments, submitted_at, occupants(first_name, last_name), tenants!inner(name, slug, listed_publicly, status)')
      .eq('status', 'approved')
      .eq('featured', true)
      .not('comments', 'is', null)
      .eq('tenants.listed_publicly', true)
      .in('tenants.status', ['trial', 'active', 'trial_expired'])
      .order('submitted_at', { ascending: false })
      .limit(limit)
    if (error || !data) return []
    return (data as any[])
      .filter((r) => r.comments?.trim() && r.tenants)
      .map((r) => {
        const o = Array.isArray(r.occupants) ? r.occupants[0] : r.occupants
        const t = Array.isArray(r.tenants) ? r.tenants[0] : r.tenants
        const first = o?.first_name?.trim()
        const initial = o?.last_name?.trim()?.[0]
        const guest = [first, initial ? `${initial}.` : null].filter(Boolean).join(' ')
        return { rating: r.overall_rating ?? null, comments: r.comments.trim(), guest: guest || 'A guest', property: displayName(t.name), slug: t.slug }
      })
  } catch {
    return []
  }
}
