import type { NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { handleConnect } from '@/lib/connect/auth'
import { ConnectError, connectOk, issuesOf, readJson } from '@/lib/connect/respond'
import { loadRoomTypes, requireRoomType } from '@/lib/connect/room-types'
import { externalId, offerBody } from '@/lib/connect/schemas'
import { OFFER_COLUMNS, toConnectOffer, toRateType, toStoredValue } from '@/lib/connect/offers'

export const runtime = 'nodejs'

type Params = { params: Promise<{ externalId: string }> }

async function idFrom(params: Params['params']): Promise<string> {
  const { externalId: raw } = await params
  const id = externalId.safeParse(decodeURIComponent(raw))
  if (!id.success) throw new ConnectError(400, 'invalid_offer_id', 'Offer ids are 1–64 letters, digits, . _ : or -.')
  return id.data
}

/**
 * PUT /api/connect/v1/offers/{your offer id}
 * { name, room_type?, type: percent_off | percent_add | fixed_price, value, starts_on, ends_on, active? }
 * Creates or replaces the offer with your id. Guests see its name next to a
 * discount; fixed_price is in pesewas.
 */
export async function PUT(req: NextRequest, { params }: Params) {
  return handleConnect(req, async (ctx) => {
    const id = await idFrom(params)
    const parsed = offerBody.safeParse(await readJson(req))
    if (!parsed.success) throw new ConnectError(422, 'invalid_body', 'Check the offer.', issuesOf(parsed.error))
    const o = parsed.data

    const types = await loadRoomTypes(ctx.tenantId)
    const categoryId = o.room_type ? requireRoomType(types, o.room_type, 'room_type').id : null
    const row = {
      name: o.name,
      category_id: categoryId,
      rate_type: toRateType(o.type),
      value: toStoredValue(o.type, o.value),
      starts_on: o.starts_on,
      ends_on: o.ends_on,
      is_active: o.active,
    }

    const admin = createAdminClient() as any
    const { data: existing } = await admin
      .from('rate_overrides')
      .select('id')
      .eq('tenant_id', ctx.tenantId)
      .eq('external_id', id)
      .maybeSingle()

    const write = existing
      ? admin.from('rate_overrides').update({ ...row, source: 'connect' }).eq('id', existing.id).eq('tenant_id', ctx.tenantId)
      : admin.from('rate_overrides').insert({ ...row, tenant_id: ctx.tenantId, external_id: id, source: 'connect' })
    const { data, error } = await write.select(OFFER_COLUMNS).single()
    if (error) throw new Error(error.message)

    return {
      response: connectOk(toConnectOffer(data, types), existing ? 200 : 201),
      summary: `Offer ${id} ${existing ? 'updated' : 'created'}: ${o.name}`,
    }
  })
}

/** DELETE /api/connect/v1/offers/{your offer id} — removes it. Deleting one that isn't there is fine. */
export async function DELETE(req: NextRequest, { params }: Params) {
  return handleConnect(req, async (ctx) => {
    const id = await idFrom(params)
    const { data, error } = await (createAdminClient() as any)
      .from('rate_overrides')
      .delete()
      .eq('tenant_id', ctx.tenantId)
      .eq('external_id', id)
      .select('id')
    if (error) throw new Error(error.message)
    return {
      response: connectOk({ id, deleted: (data ?? []).length > 0 }),
      summary: `Offer ${id} deleted`,
    }
  })
}
