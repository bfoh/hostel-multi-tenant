import type { NextRequest } from 'next/server'
import { handleConnect } from '@/lib/connect/auth'
import { connectOk } from '@/lib/connect/respond'
import { loadRoomTypes } from '@/lib/connect/room-types'

export const runtime = 'nodejs'

/** GET /api/connect/v1/room-types — ids, your codes, names and base prices (pesewas). */
export async function GET(req: NextRequest) {
  return handleConnect(req, async (ctx) => ({ response: connectOk(await loadRoomTypes(ctx.tenantId)) }))
}
