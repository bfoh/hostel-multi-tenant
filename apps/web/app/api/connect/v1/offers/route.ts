import type { NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { handleConnect } from '@/lib/connect/auth'
import { connectOk } from '@/lib/connect/respond'
import { loadRoomTypes } from '@/lib/connect/room-types'
import { OFFER_COLUMNS, toConnectOffer } from '@/lib/connect/offers'

export const runtime = 'nodejs'

/** GET /api/connect/v1/offers — the offers your system has sent (not ones set in Beddilo's dashboard). */
export async function GET(req: NextRequest) {
  return handleConnect(req, async (ctx) => {
    const [types, { data, error }] = await Promise.all([
      loadRoomTypes(ctx.tenantId),
      (createAdminClient() as any)
        .from('rate_overrides')
        .select(OFFER_COLUMNS)
        .eq('tenant_id', ctx.tenantId)
        .eq('source', 'connect')
        .order('starts_on'),
    ])
    if (error) throw new Error(error.message)
    return { response: connectOk(((data ?? []) as any[]).map((r) => toConnectOffer(r, types))) }
  })
}
