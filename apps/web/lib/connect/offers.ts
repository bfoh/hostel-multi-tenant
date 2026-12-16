import type { ConnectRoomType } from '@/lib/connect/room-types'

/**
 * Offers a property's own system pushes (rate_overrides with source
 * 'connect' and its external_id). The API speaks pesewas for fixed prices;
 * rate_overrides stores fixed values in GHS, as Settings → Rates does.
 */
export const OFFER_COLUMNS = 'external_id, name, category_id, rate_type, value, starts_on, ends_on, is_active, source, updated_at'

export type ApiOfferType = 'percent_off' | 'percent_add' | 'fixed_price'

export function toRateType(t: ApiOfferType): 'percent_off' | 'percent_add' | 'fixed' {
  return t === 'fixed_price' ? 'fixed' : t
}

export function toStoredValue(t: ApiOfferType, value: number): number {
  return t === 'fixed_price' ? value / 100 : value
}

export function toConnectOffer(row: any, types: readonly ConnectRoomType[]) {
  const type = row.category_id ? types.find((t) => t.id === row.category_id) ?? null : null
  const apiType: ApiOfferType = row.rate_type === 'fixed' ? 'fixed_price' : row.rate_type
  const value = Number(row.value)
  return {
    id: row.external_id,
    name: row.name,
    room_type: type ? { id: type.id, code: type.code, name: type.name } : null,
    type: apiType,
    value: apiType === 'fixed_price' ? Math.round(value * 100) : value,
    starts_on: row.starts_on,
    ends_on: row.ends_on,
    active: row.is_active,
    updated_at: row.updated_at,
  }
}
