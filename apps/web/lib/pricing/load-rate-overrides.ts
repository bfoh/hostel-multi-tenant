import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { PUBLIC_RATE_OVERRIDE_COLUMNS, todayISO, toRateOverride, type RateOverride } from '@/lib/pricing/rate-overrides'

/**
 * Switched-on seasonal prices and discounts that haven't ended yet, for one
 * or more properties. Public pages read them with the service client
 * (rate_overrides is staff-only under RLS) and only the guest-safe columns.
 * A read failure means usual prices, never a broken page.
 */
export async function loadRateOverrides(
  tenantIds: readonly string[],
  client?: SupabaseClient<any>,
): Promise<Map<string, RateOverride[]>> {
  const byTenant = new Map<string, RateOverride[]>()
  if (tenantIds.length === 0) return byTenant

  const supabase = client ?? (createAdminClient() as unknown as SupabaseClient<any>)
  const { data, error } = await supabase
    .from('rate_overrides')
    .select(`tenant_id, ${PUBLIC_RATE_OVERRIDE_COLUMNS}`)
    .in('tenant_id', tenantIds as string[])
    .eq('is_active', true)
    .gte('ends_on', todayISO())

  if (error) {
    console.error('[rate-overrides] load failed:', error.message)
    return byTenant
  }

  for (const row of (data ?? []) as Record<string, unknown>[]) {
    const o = toRateOverride(row)
    if (!o) continue
    const tenantId = String(row.tenant_id)
    const list = byTenant.get(tenantId) ?? []
    list.push(o)
    byTenant.set(tenantId, list)
  }
  return byTenant
}

/** One property's overrides. */
export async function loadTenantRateOverrides(
  tenantId: string,
  client?: SupabaseClient<any>,
): Promise<RateOverride[]> {
  return (await loadRateOverrides([tenantId], client)).get(tenantId) ?? []
}
