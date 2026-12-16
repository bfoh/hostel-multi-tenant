import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import type { CalendarDay, RoomCalendar } from '@/lib/connect/calendar'

/**
 * A property's Beddilo Connect settings (connect_settings, service-only).
 * 'beddilo': Beddilo's rooms and bookings decide availability (the default).
 * 'external': the property's own system decides, through the calendar it
 * pushes; Beddilo bookings take no Beddilo room.
 */
export interface ConnectSettings {
  inventory_source: 'beddilo' | 'external'
  system_name: string | null
  ack_timeout_minutes: number
}

export const DEFAULT_CONNECT_SETTINGS: ConnectSettings = {
  inventory_source: 'beddilo',
  system_name: null,
  ack_timeout_minutes: 10,
}

function client(c?: SupabaseClient<any>): any {
  return c ?? createAdminClient()
}

export async function getConnectSettings(tenantId: string, c?: SupabaseClient<any>): Promise<ConnectSettings> {
  const { data, error } = await client(c)
    .from('connect_settings')
    .select('inventory_source, system_name, ack_timeout_minutes')
    .eq('tenant_id', tenantId)
    .maybeSingle()
  // Before migration 156 is applied the table doesn't exist: behave as before.
  if (error || !data) return DEFAULT_CONNECT_SETTINGS
  return {
    inventory_source: data.inventory_source === 'external' ? 'external' : 'beddilo',
    system_name: data.system_name ?? null,
    ack_timeout_minutes: data.ack_timeout_minutes ?? 10,
  }
}

/** Properties (of those given) whose own system manages their rooms. */
export async function externallyManaged(tenantIds: readonly string[], c?: SupabaseClient<any>): Promise<Set<string>> {
  if (tenantIds.length === 0) return new Set()
  const { data, error } = await client(c)
    .from('connect_settings')
    .select('tenant_id')
    .in('tenant_id', tenantIds as string[])
    .eq('inventory_source', 'external')
  if (error) return new Set()
  return new Set(((data ?? []) as Array<{ tenant_id: string }>).map((r) => r.tenant_id))
}

/**
 * The calendar for a property's room types over [from, to) (YYYY-MM-DD),
 * by room type id. At most 800 nights per call.
 */
export async function loadCalendar(
  tenantId: string,
  from: string,
  to: string,
  c?: SupabaseClient<any>,
  categoryIds?: readonly string[],
): Promise<Map<string, RoomCalendar>> {
  let query = client(c)
    .from('category_inventory')
    .select('category_id, stay_date, units_available, price, closed, min_stay')
    .eq('tenant_id', tenantId)
    .gte('stay_date', from)
    .lt('stay_date', to)
    .order('stay_date')
    .limit(20000)
  if (categoryIds?.length) query = query.in('category_id', categoryIds as string[])
  const { data, error } = await query
  const byCategory = new Map<string, RoomCalendar>()
  if (error) {
    console.error('[connect] calendar load failed:', error.message)
    return byCategory
  }
  for (const row of (data ?? []) as Array<CalendarDay & { category_id: string }>) {
    const cal = byCategory.get(row.category_id) ?? new Map()
    cal.set(row.stay_date, {
      stay_date: row.stay_date,
      units_available: row.units_available,
      price: row.price,
      closed: !!row.closed,
      min_stay: row.min_stay,
    })
    byCategory.set(row.category_id, cal)
  }
  return byCategory
}

/**
 * Tonight's calendar price per room type for several externally managed
 * properties (marketplace cards price "from" today, as the booking page
 * does). Room type id → pesewas; room types with no price sent are absent.
 */
export async function tonightPrices(tenantIds: readonly string[], today: string, c?: SupabaseClient<any>): Promise<Map<string, number>> {
  const prices = new Map<string, number>()
  if (tenantIds.length === 0) return prices
  const { data, error } = await client(c)
    .from('category_inventory')
    .select('category_id, price')
    .in('tenant_id', tenantIds as string[])
    .eq('stay_date', today)
    .not('price', 'is', null)
  if (error) return prices
  for (const row of (data ?? []) as Array<{ category_id: string; price: number }>) prices.set(row.category_id, row.price)
  return prices
}
