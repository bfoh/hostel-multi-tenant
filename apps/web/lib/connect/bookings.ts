import type { ConnectRoomType } from '@/lib/connect/room-types'

/**
 * A booking as the Connect API shows it. Money in pesewas; `amounts.final`
 * is what the guest pays (total − discount). Guest contact details are the
 * property's own customer data, sent only to its own authenticated system.
 */
export const CONNECT_BOOKING_COLUMNS = [
  'id', 'booking_ref', 'status', 'source', 'room_id', 'category_id',
  'check_in_date', 'check_out_date', 'rate_unit', 'rate_per_unit',
  'total_amount', 'discount_amount', 'discount_reason', 'final_amount', 'paid_amount', 'payment_status',
  'notes', 'external_ref', 'connect_status', 'connect_acknowledged_at',
  'cancelled_at', 'cancellation_reason', 'created_at', 'updated_at',
  'occupants(first_name, last_name, phone, email)',
  'rooms(room_number, category_id)',
].join(', ')

export interface ConnectBooking {
  id: string
  reference: string
  status: string
  source: string
  room_type: { id: string; code: string | null; name: string } | null
  room_number: string | null
  check_in: string
  check_out: string
  rate_unit: string
  amounts: { currency: 'GHS'; rate_per_unit: number; total: number; discount: number; final: number; paid: number }
  discount_reason: string | null
  payment_status: string
  guest: { first_name: string | null; last_name: string | null; phone: string | null; email: string | null }
  notes: string | null
  external_ref: string | null
  acknowledged: boolean
  acknowledged_at: string | null
  cancelled_at: string | null
  cancellation_reason: string | null
  created_at: string
  updated_at: string
}

function one<T>(v: T | T[] | null | undefined): T | null {
  return Array.isArray(v) ? (v[0] ?? null) : (v ?? null)
}

export function toConnectBooking(row: any, types: readonly ConnectRoomType[]): ConnectBooking {
  const room = one<{ room_number: string; category_id: string }>(row.rooms)
  const guest = one<{ first_name: string; last_name: string; phone: string; email: string | null }>(row.occupants)
  const categoryId: string | null = row.category_id ?? room?.category_id ?? null
  const type = categoryId ? types.find((t) => t.id === categoryId) ?? null : null
  return {
    id: row.id,
    reference: row.booking_ref,
    status: row.status,
    source: row.source,
    room_type: type ? { id: type.id, code: type.code, name: type.name } : null,
    room_number: room?.room_number ?? null,
    check_in: row.check_in_date,
    check_out: row.check_out_date,
    rate_unit: row.rate_unit,
    amounts: {
      currency: 'GHS',
      rate_per_unit: row.rate_per_unit ?? 0,
      total: row.total_amount ?? 0,
      discount: row.discount_amount ?? 0,
      final: row.final_amount ?? 0,
      paid: row.paid_amount ?? 0,
    },
    discount_reason: row.discount_reason ?? null,
    payment_status: row.payment_status,
    guest: {
      first_name: guest?.first_name ?? null,
      last_name: guest?.last_name ?? null,
      phone: guest?.phone ?? null,
      email: guest?.email ?? null,
    },
    notes: row.notes ?? null,
    external_ref: row.external_ref ?? null,
    acknowledged: row.connect_status === 'acknowledged',
    acknowledged_at: row.connect_acknowledged_at ?? null,
    cancelled_at: row.cancelled_at ?? null,
    cancellation_reason: row.cancellation_reason ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

/** Sources that count as bookings made on Beddilo (the default list). */
export const ONLINE_SOURCES = ['website', 'widget', 'voice_ai'] as const
