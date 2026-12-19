/**
 * Landing-page words come only from the listings shown: counts and prices
 * per way of billing, never averaged across semester and nightly prices.
 */
import { describe, expect, it } from 'vitest'
import { DESCRIPTION_MAX, landingDescription, landingFaqs, landingTitle, priceSummary, pricePhrase } from '@/lib/landing-facts'

const listings = [
  { name: 'Unity Hall', from_rate: 350000, from_rate_unit: 'semester' },
  { name: 'Legon Lodge', from_rate: 420000, from_rate_unit: 'semester' },
  { name: 'Pent Guest House', from_rate: 35000, from_rate_unit: 'night' },
]

describe('landing facts', () => {
  it('summarises the lowest price per way of billing, most common first', () => {
    expect(priceSummary(listings)).toEqual([
      { unit: 'semester', from: 350000, count: 2 },
      { unit: 'night', from: 35000, count: 1 },
    ])
    expect(pricePhrase(priceSummary(listings))).toBe('from GH₵3,500 per semester and GH₵350 per night')
    expect(pricePhrase([])).toBeNull()
  })

  it('titles pages the way people search', () => {
    expect(landingTitle('hostel', 'Winneba')).toBe('Hostels in Winneba and their prices')
    expect(landingTitle('hotel', null)).toBe('Hotels in Ghana: rooms and prices')
    expect(landingTitle('all', 'Greater Accra')).toBe('Hostels, hotels & apartments in Greater Accra')
  })

  it('keeps every title under 60 characters with the brand', () => {
    for (const kind of ['all', 'hostel', 'hotel', 'apartment'] as const) {
      expect(`${landingTitle(kind, 'Greater Accra')} — Beddilo`.length).toBeLessThanOrEqual(60)
    }
  })

  it('shortens a long description to fit Google', () => {
    const d = landingDescription('all', 'Greater Accra', 12, 'from GH₵3,500 per semester and GH₵350 per night')
    expect(d.length).toBeLessThanOrEqual(DESCRIPTION_MAX)
    expect(d).toContain('12 places to stay in Greater Accra')
  })

  it('describes the page from its count and prices', () => {
    expect(landingDescription('hostel', 'Accra', 2, 'from GH₵3,500 per semester'))
      .toBe('Compare 2 hostels in Accra, from GH₵3,500 per semester. See rooms, photos and prices, then book directly with the property and pay by MoMo or card.')
  })

  it('answers with the real count and lowest price', () => {
    const faqs = landingFaqs('hostel', 'Accra', 3, priceSummary(listings), { name: 'Unity Hall' })
    expect(faqs[0].q).toBe('How much do hostels in Accra cost?')
    expect(faqs[0].a).toContain('GH₵3,500 per semester (2 hostels billed by the semester)')
    expect(faqs[0].a).toContain('Unity Hall')
    expect(faqs[1].a).toContain('3 hostels in Accra are listed')
  })
})
