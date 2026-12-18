/**
 * Marketplace stay card, price and the booking page's room preselect.
 * Rendered to static HTML (no DOM needed): what a visitor sees with and
 * without owner photos, that every price carries its billing unit, where
 * the card links, and that a ?room= link only skips to the details step
 * for a room type that can actually be booked.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { DirectoryListing } from '@/lib/directory'
import { StayCard } from '@/components/marketplace/stay-card'
import { Price } from '@/components/public/price'
import { preselectedCategory } from '@/components/public/booking-flow'

const listing: DirectoryListing = {
  slug: 'adenta-heights-hostel',
  name: 'Adenta Heights Hostel',
  tagline: null,
  logo_url: null,
  primary_color: null,
  address_city: 'Accra',
  address_region: 'Greater Accra',
  business_type: 'hostel',
  accommodation_type: 'hotel',
  from_rate: 550000,
  from_rate_unit: 'semester',
  category_count: 2,
  hero_image_url: null,
  created_at: '2026-01-01T00:00:00Z',
}

const text = (html: string) => html.replace(/<[^>]+>/g, '')

describe('Price', () => {
  it('always shows the billing unit', () => {
    for (const unit of ['night', 'week', 'month', 'semester']) {
      const html = renderToStaticMarkup(createElement(Price, { amount: 550000, unit, from: true }))
      expect(text(html)).toContain(`/  per ${unit}`)
      expect(text(html)).toMatch(/^From GH₵/)
    }
  })
})

describe('StayCard', () => {
  it('links to the property page', () => {
    const html = renderToStaticMarkup(createElement(StayCard, { listing }))
    expect(html).toContain('href="/listing/adenta-heights-hostel"')
  })

  it('shows the stay type, location and unit price', () => {
    const t = text(renderToStaticMarkup(createElement(StayCard, { listing })))
    expect(t).toContain('Student hostel · Accra')
    expect(t).not.toContain(', Accra')
    expect(t).toContain('per semester')
  })

  it('uses a designed cover with real facts, not a stock image, when there is no photo', () => {
    const html = renderToStaticMarkup(createElement(StayCard, { listing }))
    expect(html).not.toContain('<img')
    // Round-2 design: a tint of the property's colour, its name and "Photos coming soon"
    expect(html).toContain('aria-label="Adenta Heights Hostel: photos coming soon"')
    const t = text(html)
    expect(t).toContain('Photos coming soon')
  })

  it("shows the owner's logo on the cover when there is no photo but a logo", () => {
    const html = renderToStaticMarkup(createElement(StayCard, { listing: { ...listing, logo_url: 'https://cdn.example/logo.png' } }))
    expect(html).toContain('src="https://cdn.example/logo.png"')
    expect(text(html)).not.toContain('AH')
  })

  it('shows an all-caps name and a lowercase town in normal case', () => {
    const t = text(renderToStaticMarkup(createElement(StayCard, {
      listing: { ...listing, name: 'KENTE HOUSE HOSTEL', address_city: 'accra' },
    })))
    expect(t).toContain('Kente House Hostel')
    // The card names the town only (the region stays in the photo's alt text)
    expect(t).toContain('Student hostel · Accra')
  })

  it("leads with the owner's photo when there is one", () => {
    const html = renderToStaticMarkup(createElement(StayCard, { listing: { ...listing, hero_image_url: 'https://cdn.example/p.jpg' } }))
    expect(html).toContain('src="https://cdn.example/p.jpg"')
    expect(html).toContain('alt="Adenta Heights Hostel, Accra, Greater Accra"')
    expect(text(html)).not.toContain('Photos coming soon')
  })

  it('shows live beds free on hostels, calmly, and nothing when unknown', () => {
    const free = text(renderToStaticMarkup(createElement(StayCard, { listing: { ...listing, beds: { available: 3, total: 8 } } })))
    expect(free).toContain('3 beds available')
    const full = text(renderToStaticMarkup(createElement(StayCard, { listing: { ...listing, beds: { available: 0, total: 8 } } })))
    expect(full).toContain('Fully booked')
    const none = text(renderToStaticMarkup(createElement(StayCard, { listing })))
    expect(none).not.toMatch(/available|Fully booked/)
  })

  it('labels apartments and hotels by their accommodation type', () => {
    const apt = text(renderToStaticMarkup(createElement(StayCard, { listing: { ...listing, business_type: 'hotel', accommodation_type: 'apartment', category_count: 1 } })))
    expect(apt).toContain('Apartment · Accra')
  })
})

describe('preselectedCategory', () => {
  const categories = [
    { id: 'c1', available: 1 },
    { id: 'c3', available: 0 },
  ]

  it('preselects a room type that has space', () => {
    expect(preselectedCategory(categories, 'c1')).toEqual({ id: 'c1', available: 1 })
  })

  it('stays on the room picker for a full, unknown or missing room', () => {
    expect(preselectedCategory(categories, 'c3')).toBeNull()
    expect(preselectedCategory(categories, 'other-tenant-room')).toBeNull()
    expect(preselectedCategory(categories, null)).toBeNull()
    expect(preselectedCategory(categories, undefined)).toBeNull()
  })
})
