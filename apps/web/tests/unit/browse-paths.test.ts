/**
 * Landing-page addresses (/hostels/winneba) and the permanent redirects
 * from the /browse queries they replace.
 */
import { describe, expect, it } from 'vitest'
import { browseHref, browseRedirect, canonicalRegion, placeSlug, regionFromSlug, regionSlug } from '@/lib/browse-paths'

const redirect = (qs: string) => browseRedirect(new URLSearchParams(qs))

describe('place slugs', () => {
  it('make plain lowercase addresses', () => {
    expect(placeSlug('Cape Coast')).toBe('cape-coast')
    expect(placeSlug("  Ho's  Junction ")).toBe('ho-s-junction')
    expect(placeSlug('Asokwa & Ahodwo')).toBe('asokwa-and-ahodwo')
  })

  it('round-trip every region through its -region slug', () => {
    expect(regionSlug('Greater Accra')).toBe('greater-accra-region')
    expect(regionFromSlug('greater-accra-region')).toBe('Greater Accra')
    expect(regionFromSlug('greater-accra')).toBeNull()
    expect(canonicalRegion('bono east')).toBe('Bono East')
    expect(canonicalRegion('Narnia')).toBeNull()
  })
})

describe('browseHref', () => {
  it('links a landing page by its own address', () => {
    expect(browseHref({})).toBe('/hostels')
    expect(browseHref({ type: 'hotel', city: 'kumasi' })).toBe('/hotels/kumasi')
    expect(browseHref({ type: 'all', region: 'Central' })).toBe('/stays/central-region')
    expect(browseHref({ type: 'apartment', page: '2' })).toBe('/apartments?page=2')
  })

  it('keeps a search on /browse, kind first, empty fields dropped', () => {
    expect(browseHref({ type: 'hotel', city: 'Kumasi', sort: 'price_asc' })).toBe('/browse?type=hotel&city=Kumasi&sort=price_asc')
    expect(browseHref({ where: 'legon', q: '' })).toBe('/browse?where=legon')
    expect(browseHref({ type: 'hotel', sort: 'name' })).toBe('/hotels')
  })
})

describe('browseRedirect', () => {
  it('sends a landing-page query to its address', () => {
    expect(redirect('')).toBe('/hostels')
    expect(redirect('type=hostel')).toBe('/hostels')
    expect(redirect('type=all&city=Accra')).toBe('/stays/accra')
    expect(redirect('city=Madina&type=hotel')).toBe('/hotels/madina')
    expect(redirect('region=Ashanti&type=hotel')).toBe('/hotels/ashanti-region')
    expect(redirect('type=hotel&page=2')).toBe('/hotels?page=2')
    // The search form sends empty fields.
    expect(redirect('type=hotel&where=')).toBe('/hotels')
  })

  it("leaves a visitor's own search, and anything it doesn't know, on /browse", () => {
    expect(redirect('where=legon')).toBeNull()
    expect(redirect('type=hotel&sort=price_asc')).toBeNull()
    expect(redirect('city=Accra&region=Ashanti')).toBeNull()
    expect(redirect('region=Atlantis')).toBeNull()
    expect(redirect('type=all&utm_source=whatsapp')).toBeNull()
  })
})
