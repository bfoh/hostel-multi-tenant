import { createAdminClient } from '@/lib/supabase/admin'
import { ConnectError } from '@/lib/connect/respond'

/**
 * A property's room types as the Connect API shows them. A PMS refers to a
 * room type by Beddilo's id or by its own code (room_categories.
 * external_code, set in Settings → Integrations), case-insensitively.
 */
export interface ConnectRoomType {
  id: string
  code: string | null
  name: string
  type: string
  capacity: number
  rate_unit: string
  /** Pesewas per rate unit. */
  base_rate: number
  active: boolean
}

export async function loadRoomTypes(tenantId: string): Promise<ConnectRoomType[]> {
  const { data, error } = await (createAdminClient() as any)
    .from('room_categories')
    .select('id, external_code, name, type, capacity, rate_unit, base_rate, is_active, sort_order')
    .eq('tenant_id', tenantId)
    .order('sort_order')
  if (error) throw new Error(error.message)
  return ((data ?? []) as any[]).map((c) => ({
    id: c.id,
    code: c.external_code ?? null,
    name: c.name,
    type: c.type,
    capacity: c.capacity,
    rate_unit: c.rate_unit,
    base_rate: c.base_rate,
    active: c.is_active,
  }))
}

/** The room type a PMS means, or null. */
export function findRoomType(types: readonly ConnectRoomType[], ref: string): ConnectRoomType | null {
  const r = ref.trim()
  const lower = r.toLowerCase()
  return types.find((t) => t.id === r) ?? types.find((t) => t.code !== null && t.code.toLowerCase() === lower) ?? null
}

/** Like findRoomType, or a 422 naming the unknown reference. */
export function requireRoomType(types: readonly ConnectRoomType[], ref: string, path: string): ConnectRoomType {
  const t = findRoomType(types, ref)
  if (!t) {
    throw new ConnectError(422, 'unknown_room_type', `No room type "${ref}" on this property. Use a Beddilo id or the code set in Settings → Integrations.`, {
      path,
    })
  }
  return t
}
