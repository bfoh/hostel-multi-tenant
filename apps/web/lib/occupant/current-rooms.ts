import { createAdminClient } from '@/lib/supabase/admin'
import { pickCurrentStay, STAY_STATUSES, todayUtc } from '@/lib/occupant/current-stay'

export interface RoomLabel { room_number: string; block: string | null }

/**
 * The room each guest is in now (or arriving to next), by occupant id, using
 * the same rule as the guest portal (pickCurrentStay). Rooms live on
 * bookings: occupants have no room column.
 */
export async function currentRoomsByOccupant(
  tenantId: string,
  occupantIds: string[],
): Promise<Map<string, RoomLabel>> {
  const out = new Map<string, RoomLabel>()
  if (occupantIds.length === 0) return out

  const admin = createAdminClient() as any
  const { data } = await admin
    .from('bookings')
    .select('occupant_id, status, check_in_date, rooms:rooms(room_number, block)')
    .eq('tenant_id', tenantId)
    .in('occupant_id', occupantIds)
    .in('status', [...STAY_STATUSES])

  const byOccupant = new Map<string, any[]>()
  for (const b of (data ?? []) as any[]) {
    const list = byOccupant.get(b.occupant_id) ?? []
    list.push(b)
    byOccupant.set(b.occupant_id, list)
  }
  const today = todayUtc()
  for (const [occupantId, stays] of byOccupant) {
    const stay = pickCurrentStay(stays, today)
    const room = stay ? (Array.isArray(stay.rooms) ? stay.rooms[0] : stay.rooms) : null
    if (room) out.set(occupantId, room)
  }
  return out
}
