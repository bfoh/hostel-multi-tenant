import { describe, expect, it } from 'vitest'
import { withReviewLink } from '@/lib/sms'

const url = 'https://acacia.hostels.gh-hostels.com/portal?reviewToken=abc'

describe('withReviewLink', () => {
  it('adds the rate-your-stay link after the checkout message', () => {
    expect(withReviewLink('Thanks for staying. ', url)).toBe(`Thanks for staying. How was your stay? Rate it in a minute: ${url}`)
  })
  it("doesn't repeat a link a custom template already placed", () => {
    const msg = `Rate us: ${url}`
    expect(withReviewLink(msg, url)).toBe(msg)
  })
  it('leaves the message alone without a link', () => {
    expect(withReviewLink('Safe travels!', undefined)).toBe('Safe travels!')
  })
})

import { reviewRequestMessage } from '@/lib/sms'

describe('reviewRequestMessage', () => {
  it('thanks the guest and gives the link, without claiming a checkout', () => {
    const msg = reviewRequestMessage({ firstName: 'Ama', hostelName: 'Acacia Court', reviewUrl: url })
    expect(msg).toBe(`Hi Ama, thanks for staying at Acacia Court. How was it? Rate your stay in a minute: ${url}`)
    expect(msg).not.toMatch(/checked out/i)
  })
  it('copes with a missing first name', () => {
    expect(reviewRequestMessage({ firstName: '  ', hostelName: 'X', reviewUrl: url })).toMatch(/^Hi, thanks/)
  })
})
