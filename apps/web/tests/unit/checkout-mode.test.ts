/**
 * How a guest pays on the public booking pages. Online only when the owner
 * chose it AND Paystack can take the money; otherwise the guest reserves
 * and pays at the property (no unpayable hold for the sweep to cancel).
 * The details step says which before the guest books, and the button says
 * what happens next.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { checkoutMode } from '@/lib/booking/checkout-mode'
import { BookingFlow, Confirmation } from '@/components/public/booking-flow'

describe('checkoutMode', () => {
  it('is online only with the online choice, a payout account and Paystack configured', () => {
    expect(checkoutMode({ booking_payment_mode: 'online', paystack_subaccount_code: 'ACCT_x' }, true)).toBe('online')
    expect(checkoutMode({ booking_payment_mode: null, paystack_subaccount_code: 'ACCT_x' }, true)).toBe('online')
  })
  it('falls back to paying at the property', () => {
    expect(checkoutMode({ booking_payment_mode: 'online', paystack_subaccount_code: null }, true)).toBe('pay_at_property')
    expect(checkoutMode({ booking_payment_mode: 'online', paystack_subaccount_code: 'ACCT_x' }, false)).toBe('pay_at_property')
    expect(checkoutMode({ booking_payment_mode: 'pay_at_hostel', paystack_subaccount_code: 'ACCT_x' }, true)).toBe('pay_at_property')
  })
})

const category = {
  id: 'c1', name: '2 in a room', type: 'shared', capacity: 2, base_rate: 650000, rate_unit: 'semester',
  amenities: [], description: null, image_urls: [], available: 2, total: 4,
}
const details = (mode: 'online' | 'pay_at_property') =>
  renderToStaticMarkup(createElement(BookingFlow, {
    categories: [category],
    initialCategoryId: 'c1',
    tenant: { id: 't1', name: 'Matrix Apartments', slug: 'matrix', brandColor: '#000', checkoutMode: mode },
  }))

describe('details step says how the guest will pay', () => {
  it('online: Paystack next, and the button says so', () => {
    const html = details('online')
    expect(html).toContain('Pay online to confirm.')
    expect(html).toContain('Continue to payment')
    expect(html).not.toContain('Reserve room')
  })
  it('at the property: nothing to pay now', () => {
    const html = details('pay_at_property')
    expect(html).toContain('Pay at the property.')
    expect(html).toContain('Reserve room')
    expect(html).not.toContain('Continue to payment')
  })
})

describe('confirmation after a Paystack failure', () => {
  const base = {
    booking_id: 'b1', booking_ref: 'MAT-2026-123456', room_type: '2 in a room',
    check_in_date: '2027-01-10', check_out_date: '2027-05-10', amount: 650000, rate: 650000,
    units: 1, rate_unit: 'semester', status: 'confirmed', pay_at_hostel: true, payment: null,
  }
  const render = (extra: object) =>
    renderToStaticMarkup(createElement(Confirmation, { result: { ...base, ...extra }, tenantName: 'Matrix', hostelPhone: null }))

  it('tells the guest the room is kept and they pay on arrival', () => {
    const html = render({ online_payment_failed: true })
    expect(html).toContain('Reservation confirmed')
    expect(html).toContain('Online payment isn&#x27;t available right now')
  })
  it('plain pay-at-property reservation', () => {
    expect(render({})).toContain('pay in person when you arrive')
  })
})
