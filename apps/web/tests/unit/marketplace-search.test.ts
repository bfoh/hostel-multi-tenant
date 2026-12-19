/**
 * Marketplace search rules (lib/marketplace-search.ts): the tab each category searches,
 * the /browse URL a search or a popular town builds, and arrow-key movement
 * across the category tabs.
 */
import { describe, expect, it } from 'vitest'
import {
  SEARCH_BUSINESS_TYPE,
  browseSearchHref,
  nextTabIndex,
  townSearchHref,
} from '@/lib/marketplace-search'

describe('category tabs', () => {
  it('search the matching vertical', () => {
    expect(SEARCH_BUSINESS_TYPE).toEqual({ hostels: 'hostel', hotels: 'hotel', apartments: 'apartment' })
  })

  it('move with the arrow keys and wrap at either end', () => {
    expect(nextTabIndex(0, 'ArrowRight', 3)).toBe(1)
    expect(nextTabIndex(2, 'ArrowRight', 3)).toBe(0)
    expect(nextTabIndex(0, 'ArrowLeft', 3)).toBe(2)
    expect(nextTabIndex(1, 'Home', 3)).toBe(0)
    expect(nextTabIndex(0, 'End', 3)).toBe(2)
  })

  it('ignore other keys so Tab and Enter behave normally', () => {
    for (const key of ['Tab', 'Enter', ' ', 'ArrowDown', 'a']) expect(nextTabIndex(1, key, 3)).toBeNull()
  })
})

describe('browseSearchHref', () => {
  it('keeps the vertical for hotels and apartments', () => {
    expect(browseSearchHref({ type: 'hotel', q: 'Royal', city: 'Accra' })).toBe('/browse?type=hotel&city=Accra&q=Royal')
    expect(browseSearchHref({ type: 'apartment', city: 'Osu' })).toBe('/apartments/osu')
  })

  it('trims input and drops empty fields', () => {
    expect(browseSearchHref({ type: 'hostel', q: '  Legon ', city: '   ' })).toBe('/browse?q=Legon')
    expect(browseSearchHref({ type: 'hostel', q: '', city: '' })).toBe('/hostels')
    expect(browseSearchHref({ type: 'hotel' })).toBe('/hotels')
  })
})

describe('popular towns', () => {
  // /browse matches ?city= against address_city (lib/directory.ts), so a
  // town must go to the city field, never the name field.
  it('search the town in the current vertical', () => {
    expect(townSearchHref('Kumasi', 'hostel')).toBe('/hostels/kumasi')
    expect(townSearchHref('Cape Coast', 'hotel')).toBe('/hotels/cape-coast')
    expect(townSearchHref('East Legon', 'apartment')).toBe('/apartments/east-legon')
  })
})
