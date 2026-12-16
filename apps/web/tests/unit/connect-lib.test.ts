/**
 * Beddilo Connect building blocks: API keys, the calendar rules (which
 * mirror migration 156), calendar prices in stay quotes, and request bodies.
 */
import { describe, expect, it } from 'vitest'
import { generateApiKey, hashApiKey, looksLikeApiKey } from '@/lib/connect/keys'
import { stayAvailability, stayDates, unitsTonight, type CalendarDay, type RoomCalendar } from '@/lib/connect/calendar'
import { availabilityBody, offerBody } from '@/lib/connect/schemas'
import { findRoomType, type ConnectRoomType } from '@/lib/connect/room-types'
import { quoteStay, todayISO } from '@/lib/pricing/rate-overrides'
import { addDays } from '@/lib/connect/calendar'

describe('API keys', () => {
  it('are long, random, recognisable and stored only as a hash', () => {
    const a = generateApiKey()
    const b = generateApiKey()
    expect(a.key).toMatch(/^bdl_live_[A-Za-z0-9]{40}$/)
    expect(looksLikeApiKey(a.key)).toBe(true)
    expect(a.key).not.toBe(b.key)
    expect(a.prefix).toBe(a.key.slice(0, 15))
    expect(a.hash).toBe(hashApiKey(a.key))
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/)
    expect(a.hash).not.toContain(a.key.slice(9))
  })
  it('rejects anything else before a lookup', () => {
    expect(looksLikeApiKey('bdl_live_short')).toBe(false)
    expect(looksLikeApiKey(`sk_live_${'a'.repeat(40)}`)).toBe(false)
    expect(looksLikeApiKey(`bdl_live_${'a'.repeat(39)}!`)).toBe(false)
  })
})

const day = (stay_date: string, p: Partial<CalendarDay> = {}): CalendarDay => ({
  stay_date, units_available: 2, price: null, closed: false, min_stay: null, ...p,
})
const cal = (...days: CalendarDay[]): RoomCalendar => new Map(days.map((d) => [d.stay_date, d]))

describe('calendar rules', () => {
  it('uses every night, or the check-in date for semester rooms', () => {
    expect(stayDates('night', '2030-01-30', '2030-02-02')).toEqual(['2030-01-30', '2030-01-31', '2030-02-01'])
    expect(stayDates('semester', '2030-01-10', '2030-05-10')).toEqual(['2030-01-10'])
  })
  it('sells only nights that are sent, open and have a room', () => {
    const c = cal(day('2030-01-01'), day('2030-01-02', { units_available: null }), day('2030-01-03', { units_available: 0 }), day('2030-01-04', { closed: true }))
    expect(stayAvailability(c, 'night', '2030-01-01', '2030-01-03')).toEqual({ ok: true })
    expect(stayAvailability(c, 'night', '2030-01-02', '2030-01-04')).toEqual({ ok: false, reason: 'sold_out', date: '2030-01-03' })
    expect(stayAvailability(c, 'night', '2030-01-04', '2030-01-05')).toEqual({ ok: false, reason: 'closed', date: '2030-01-04' })
    expect(stayAvailability(c, 'night', '2030-01-05', '2030-01-06')).toEqual({ ok: false, reason: 'not_open', date: '2030-01-05' })
    expect(stayAvailability(undefined, 'night', '2030-01-01', '2030-01-02').ok).toBe(false)
  })
  it('applies the minimum stay of the check-in night', () => {
    const c = cal(day('2030-01-01', { min_stay: 3 }), day('2030-01-02'), day('2030-01-03'))
    expect(stayAvailability(c, 'night', '2030-01-01', '2030-01-03')).toEqual({ ok: false, reason: 'min_stay', min_stay: 3 })
    expect(stayAvailability(c, 'night', '2030-01-01', '2030-01-04')).toEqual({ ok: true })
  })
  it('says rooms free tonight', () => {
    expect(unitsTonight(cal(day('2030-01-01', { units_available: 4 })), '2030-01-01')).toBe(4)
    expect(unitsTonight(cal(day('2030-01-01', { units_available: null })), '2030-01-01')).toBe(1)
    expect(unitsTonight(cal(day('2030-01-01', { closed: true })), '2030-01-01')).toBe(0)
    expect(unitsTonight(cal(), '2030-01-01')).toBe(0)
  })
})

describe('quoteStay with calendar prices', () => {
  it('prices each night from the calendar, then applies offers on top', () => {
    const prices: Record<string, number> = { '2030-01-01': 40000, '2030-01-02': 60000 }
    const q = quoteStay({
      baseRate: 50000, rateUnit: 'night', categoryId: 'c1', checkIn: '2030-01-01', checkOut: '2030-01-03',
      basePriceOn: (d) => prices[d] ?? null,
      overrides: [{ id: 'o', name: 'Promo', category_id: null, rate_type: 'percent_off', value: 10, starts_on: '2030-01-02', ends_on: '2030-01-02', created_at: '' }],
    })
    expect(q).toMatchObject({ baseTotal: 100000, total: 94000, discount: 6000 })
    expect(q.applied.map((o) => o.name)).toEqual(['Promo'])
  })
})

describe('request bodies', () => {
  const soon = addDays(todayISO(), 5)
  it('accepts a calendar update and requires a field to change', () => {
    expect(availabilityBody.safeParse({ updates: [{ room_type: 'DBL', from: soon, to: soon, units_available: 3, price: 45000 }] }).success).toBe(true)
    expect(availabilityBody.safeParse({ updates: [{ room_type: 'DBL', from: soon, to: soon }] }).success).toBe(false)
  })
  it('refuses backwards ranges, past dates, unknown fields and oversized requests', () => {
    expect(availabilityBody.safeParse({ updates: [{ room_type: 'DBL', from: soon, to: addDays(soon, -1), closed: true }] }).success).toBe(false)
    expect(availabilityBody.safeParse({ updates: [{ room_type: 'DBL', from: addDays(todayISO(), -5), to: soon, closed: true }] }).success).toBe(false)
    expect(availabilityBody.safeParse({ updates: [{ room_type: 'DBL', from: soon, to: soon, closed: true, rooms: 1 }] }).success).toBe(false)
    const far = addDays(todayISO(), 700)
    expect(availabilityBody.safeParse({ updates: Array.from({ length: 10 }, () => ({ room_type: 'DBL', from: todayISO(), to: far, closed: false })) }).success).toBe(false)
  })
  it('checks offers', () => {
    const base = { name: 'Early bird', type: 'percent_off', value: 15, starts_on: soon, ends_on: soon }
    expect(offerBody.safeParse(base).success).toBe(true)
    expect(offerBody.safeParse({ ...base, value: 120 }).success).toBe(false)
    expect(offerBody.safeParse({ ...base, type: 'fixed_price', value: 450.5 }).success).toBe(false)
  })
})

describe('room type references', () => {
  const types: ConnectRoomType[] = [
    { id: '11111111-1111-4111-8111-111111111111', code: 'DBL-STD', name: 'Standard double', type: 'double', capacity: 2, rate_unit: 'night', base_rate: 50000, active: true },
  ]
  it('finds a room type by id or by the property system’s code, ignoring case', () => {
    expect(findRoomType(types, '11111111-1111-4111-8111-111111111111')?.name).toBe('Standard double')
    expect(findRoomType(types, 'dbl-std')?.name).toBe('Standard double')
    expect(findRoomType(types, 'SGL')).toBeNull()
  })
})
