/**
 * Seasonal prices and discounts (Settings → Rates) are what guests see and
 * pay: one pure rule shared by the booking page and the booking route.
 */
import { describe, expect, it } from 'vitest'
import {
  bookingAmounts,
  offerOn,
  overrideOn,
  priceWith,
  quoteStay,
  toRateOverride,
  type RateOverride,
} from '@/lib/pricing/rate-overrides'

const o = (p: Partial<RateOverride>): RateOverride => ({
  id: p.id ?? 'o1',
  name: p.name ?? 'Christmas offer',
  category_id: p.category_id ?? null,
  rate_type: p.rate_type ?? 'percent_off',
  value: p.value ?? 20,
  starts_on: p.starts_on ?? '2026-12-20',
  ends_on: p.ends_on ?? '2026-12-31',
  created_at: p.created_at ?? '2026-12-01T00:00:00Z',
})

describe('priceWith', () => {
  it('applies each kind of override in pesewas', () => {
    expect(priceWith(50000, null)).toBe(50000)
    expect(priceWith(50000, o({ rate_type: 'fixed', value: 420.5 }))).toBe(42050)
    expect(priceWith(50000, o({ rate_type: 'percent_add', value: 10 }))).toBe(55000)
    expect(priceWith(50000, o({ rate_type: 'percent_off', value: 20 }))).toBe(40000)
  })
  it('never goes below zero', () => {
    expect(priceWith(50000, o({ rate_type: 'percent_off', value: 150 }))).toBe(0)
  })
})

describe('overrideOn', () => {
  const all = o({ id: 'all', category_id: null, created_at: '2026-12-05T00:00:00Z' })
  const deluxe = o({ id: 'deluxe', category_id: 'c1', created_at: '2026-12-01T00:00:00Z' })
  it('covers both ends of the range and nothing outside it', () => {
    expect(overrideOn('2026-12-20', 'c2', [all])?.id).toBe('all')
    expect(overrideOn('2026-12-31', 'c2', [all])?.id).toBe('all')
    expect(overrideOn('2026-12-19', 'c2', [all])).toBeNull()
    expect(overrideOn('2027-01-01', 'c2', [all])).toBeNull()
  })
  it('prefers the room type’s own override, then the newest', () => {
    expect(overrideOn('2026-12-24', 'c1', [all, deluxe])?.id).toBe('deluxe')
    expect(overrideOn('2026-12-24', 'c2', [all, deluxe])?.id).toBe('all')
    const newer = o({ id: 'newer', created_at: '2026-12-10T00:00:00Z' })
    expect(overrideOn('2026-12-24', 'c2', [all, newer])?.id).toBe('newer')
  })
})

describe('offerOn', () => {
  it('shows a discount with the usual price crossed out', () => {
    expect(offerOn(50000, 'c1', '2026-12-24', [o({})])).toEqual({
      price: 40000,
      was: 50000,
      deal: { name: 'Christmas offer', percent: 20, ends_on: '2026-12-31' },
    })
  })
  it('shows a higher seasonal price plainly, without a deal', () => {
    expect(offerOn(50000, 'c1', '2026-12-24', [o({ rate_type: 'percent_add', value: 10 })])).toEqual({ price: 55000, was: null, deal: null })
  })
  it('is the usual price outside the dates', () => {
    expect(offerOn(50000, 'c1', '2026-12-01', [o({})])).toEqual({ price: 50000, was: null, deal: null })
  })
})

describe('quoteStay', () => {
  it('prices nightly rooms night by night across the start of an offer', () => {
    // 18, 19 at 500; 20, 21 at 400
    const q = quoteStay({ baseRate: 50000, rateUnit: 'night', categoryId: 'c1', checkIn: '2026-12-18', checkOut: '2026-12-22', overrides: [o({})] })
    expect(q).toMatchObject({ units: 4, baseTotal: 200000, total: 180000, discount: 20000 })
    expect(q.applied.map((a) => a.id)).toEqual(['o1'])
  })
  it('prices semester rooms on the check-in date', () => {
    const inside = quoteStay({ baseRate: 650000, rateUnit: 'semester', categoryId: 'c1', checkIn: '2026-12-31', checkOut: '2027-05-01', overrides: [o({ rate_type: 'fixed', value: 6000 })] })
    expect(inside).toMatchObject({ units: 1, baseTotal: 650000, total: 600000, discount: 50000 })
    const after = quoteStay({ baseRate: 650000, rateUnit: 'semester', categoryId: 'c1', checkIn: '2027-01-01', checkOut: '2027-05-01', overrides: [o({ rate_type: 'fixed', value: 6000 })] })
    expect(after).toMatchObject({ total: 650000, discount: 0, applied: [] })
  })
  it('prices weekly rooms per week started', () => {
    const q = quoteStay({ baseRate: 100000, rateUnit: 'week', categoryId: 'c1', checkIn: '2026-12-24', checkOut: '2027-01-02', overrides: [o({ value: 10 })] })
    expect(q).toMatchObject({ units: 2, baseTotal: 200000, total: 180000 })
  })
  it('is the usual price with no overrides', () => {
    const q = quoteStay({ baseRate: 50000, rateUnit: 'night', categoryId: 'c1', checkIn: '2026-12-01', checkOut: '2026-12-03', overrides: [] })
    expect(q).toEqual({ units: 2, baseTotal: 100000, total: 100000, discount: 0, applied: [] })
  })
})

describe('bookingAmounts', () => {
  it('records a discount against the usual price so reports show it', () => {
    const q = quoteStay({ baseRate: 50000, rateUnit: 'night', categoryId: 'c1', checkIn: '2026-12-20', checkOut: '2026-12-22', overrides: [o({})] })
    const a = bookingAmounts(q)
    expect(a).toEqual({ rate_per_unit: 50000, total_amount: 100000, discount_amount: 20000, discount_reason: 'Christmas offer' })
    expect(a.total_amount - a.discount_amount).toBe(q.total)
  })
  it('records a peak price as a higher total', () => {
    const q = quoteStay({ baseRate: 50000, rateUnit: 'night', categoryId: 'c1', checkIn: '2026-12-20', checkOut: '2026-12-22', overrides: [o({ rate_type: 'percent_add', value: 10 })] })
    expect(bookingAmounts(q)).toEqual({ rate_per_unit: 55000, total_amount: 110000, discount_amount: 0, discount_reason: null })
  })
})

describe('toRateOverride', () => {
  it('reads numeric strings and drops bad rows', () => {
    expect(toRateOverride({ id: 'a', name: 'X', category_id: null, rate_type: 'fixed', value: '300.00', starts_on: '2026-12-01', ends_on: '2026-12-02', created_at: 't' })?.value).toBe(300)
    expect(toRateOverride({ id: 'a', name: 'X', rate_type: 'weird', value: 1, starts_on: '2026-12-01', ends_on: '2026-12-02' })).toBeNull()
    expect(toRateOverride({ id: 'a', name: 'X', rate_type: 'fixed', value: -1, starts_on: '2026-12-01', ends_on: '2026-12-02' })).toBeNull()
  })
})

/* ── What guests see ────────────────────────────────────────────────────── */

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { BookingFlow, Confirmation } from '@/components/public/booking-flow'
import { Price, DealTag } from '@/components/public/price'

describe('discount display', () => {
  const today = new Date().toISOString().slice(0, 10)
  const offerToday = o({ starts_on: today, ends_on: '2099-12-31', value: 20 })

  it('crosses out the usual price', () => {
    const html = renderToStaticMarkup(createElement(Price, { amount: 40000, was: 50000, unit: 'night' }))
    expect(html).toMatch(/<s[^>]*>.*usually.*500.*<\/s>/)
    expect(html).toContain('400')
    // No crossing out when the price isn't lower.
    expect(renderToStaticMarkup(createElement(Price, { amount: 55000, was: 50000, unit: 'night' }))).not.toMatch(/<s[ >]/)
  })

  it('names the offer and when it ends', () => {
    const html = renderToStaticMarkup(createElement(DealTag, { deal: { name: 'Christmas offer', percent: 20, ends_on: '2026-12-31' } }))
    expect(html).toContain('20% off · Christmas offer · until 31 Dec')
  })

  it('shows today’s discounted price on the booking page', () => {
    const html = renderToStaticMarkup(createElement(BookingFlow, {
      categories: [{
        id: 'c1', name: 'Standard double', type: 'double', capacity: 2, base_rate: 50000, rate_unit: 'night',
        amenities: [], description: null, image_urls: [], available: 2, total: 4,
        offer: offerOn(50000, 'c1', today, [offerToday]), rate_overrides: [offerToday],
      }],
      initialCategoryId: 'c1',
      tenant: { id: 't1', name: 'Matrix Apartments', slug: 'matrix', brandColor: '#000', checkoutMode: 'pay_at_property' },
    }))
    expect(html).toContain('GH₵400.00')
    expect(html).toContain('20% off · Christmas offer')
  })

  it('shows the saving on the confirmation', () => {
    const html = renderToStaticMarkup(createElement(Confirmation, {
      result: {
        booking_id: 'b1', booking_ref: 'MAT-2026-123456', room_type: 'Standard double',
        check_in_date: '2026-12-20', check_out_date: '2026-12-22', amount: 80000, rate: 50000,
        units: 2, rate_unit: 'night', status: 'confirmed', pay_at_hostel: true, payment: null,
        was_amount: 100000, offer_name: 'Christmas offer',
      },
      tenantName: 'Matrix', hostelPhone: null,
    }))
    expect(html).toContain('Christmas offer')
    expect(html).toContain('−GH₵200.00')
  })
})
