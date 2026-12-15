/**
 * The booking confirmation's contact buttons reach the PROPERTY, not the
 * guest: "Call" dials the property's number and WhatsApp opens a chat with
 * the property, prefilled with the booking. Without a property number,
 * there is no dead call button and WhatsApp opens the share sheet.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Confirmation } from '@/components/public/booking-flow'

const result = {
  booking_id: 'b-test-01',
  booking_ref: 'BK-TEST01',
  room_type: 'Standard Room',
  check_in_date: '2027-01-10',
  check_out_date: '2027-05-10',
  amount: 550000,
  rate: 550000,
  units: 1,
  rate_unit: 'semester',
  status: 'pending',
  pay_at_hostel: false,
  payment: null,
}

const render = (hostelPhone: string | null) =>
  renderToStaticMarkup(createElement(Confirmation, { result, tenantName: 'Abrempong', hostelPhone }))

describe('booking confirmation contact buttons', () => {
  it("calls and messages the property's own number", () => {
    const html = render('024 123 4567')
    expect(html).toContain('href="tel:0241234567"')
    expect(html).toContain('href="https://wa.me/233241234567?text=')
    expect(html).toContain('Call Abrempong')
    expect(html).toContain('Message Abrempong on WhatsApp')
  })

  it('has no dead call button when the property has no number', () => {
    const html = render(null)
    expect(html).not.toContain('tel:')
    expect(html).toContain('href="https://wa.me/?text=')
    expect(html).toContain('Share via WhatsApp')
  })
})
