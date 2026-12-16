import type { NextRequest } from 'next/server'
import { handleConnect } from '@/lib/connect/auth'
import { connectOk } from '@/lib/connect/respond'
import { loadRoomTypes } from '@/lib/connect/room-types'
import { getConnectSettings } from '@/lib/connect/settings'

export const runtime = 'nodejs'

/** GET /api/connect/v1/property — the property this key belongs to. Use it to test a key. */
export async function GET(req: NextRequest) {
  return handleConnect(req, async (ctx) => {
    const [settings, roomTypes] = await Promise.all([getConnectSettings(ctx.tenantId), loadRoomTypes(ctx.tenantId)])
    return {
      response: connectOk({
        id: ctx.tenant.id,
        slug: ctx.tenant.slug,
        name: ctx.tenant.name,
        business_type: ctx.tenant.business_type,
        managed_by: settings.inventory_source === 'external' ? 'your_system' : 'beddilo',
        system_name: settings.system_name,
        currency: 'GHS',
        room_types: roomTypes,
      }),
    }
  })
}
