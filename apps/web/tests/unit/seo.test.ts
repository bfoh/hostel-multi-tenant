/**
 * Which /browse pages search engines may index, and their canonical URLs;
 * JSON-LD that can't break out of its script tag.
 */
import { describe, expect, it } from 'vitest'
import { browseCanonical, jsonLd, ORGANIZATION_LD, WEBSITE_LD } from '@/lib/seo'
import { SITE_URL } from '@/lib/brand'

describe('browseCanonical', () => {
  it('indexes a kind of stay, alone or in one town or region, at its landing address', () => {
    expect(browseCanonical({})).toEqual({ url: `${SITE_URL}/hostels`, indexable: true })
    expect(browseCanonical({ type: 'hotel' })).toEqual({ url: `${SITE_URL}/hotels`, indexable: true })
    expect(browseCanonical({ type: 'hotel', city: 'accra' })).toEqual({ url: `${SITE_URL}/hotels/accra`, indexable: true })
    expect(browseCanonical({ type: 'all', city: 'Cape Coast' })).toEqual({ url: `${SITE_URL}/stays/cape-coast`, indexable: true })
    expect(browseCanonical({ region: 'Greater Accra' })).toEqual({ url: `${SITE_URL}/hostels/greater-accra-region`, indexable: true })
  })

  it('reads a region however it was typed, and treats an unknown one as a search', () => {
    expect(browseCanonical({ region: 'ashanti' }).url).toBe(`${SITE_URL}/hostels/ashanti-region`)
    expect(browseCanonical({ region: 'Ashanti Region' }).url).toBe(`${SITE_URL}/hostels/ashanti-region`)
    expect(browseCanonical({ region: 'Atlantis' })).toEqual({ url: `${SITE_URL}/hostels`, indexable: false })
  })

  it('folds the default kind into /hostels', () => {
    expect(browseCanonical({ type: 'hostel' }).url).toBe(`${SITE_URL}/hostels`)
    expect(browseCanonical({ type: 'nonsense' }).url).toBe(`${SITE_URL}/hostels`)
  })

  it("keeps a visitor's own search out of the index, pointing at the page it narrows", () => {
    for (const sp of [{ where: 'legon' }, { q: 'amp' }, { min: '100' }, { max: '900' }, { sort: 'price_asc' }]) {
      expect(browseCanonical({ type: 'all', ...sp })).toEqual({ url: `${SITE_URL}/stays`, indexable: false })
    }
    expect(browseCanonical({ city: 'Accra', region: 'Ashanti' })).toEqual({ url: `${SITE_URL}/hostels/accra`, indexable: false })
  })

  it('keeps later pages of a landing page as their own pages', () => {
    expect(browseCanonical({ page: '2' }).url).toBe(`${SITE_URL}/hostels?page=2`)
    expect(browseCanonical({ page: '1' }).url).toBe(`${SITE_URL}/hostels`)
    expect(browseCanonical({ type: 'hotel', city: 'Kumasi', page: '3' }).url).toBe(`${SITE_URL}/hotels/kumasi?page=3`)
  })
})

describe('site-wide structured data', () => {
  it('names the site Beddilo, published by one organisation referred to by @id', () => {
    expect(WEBSITE_LD.name).toBe('Beddilo')
    expect(WEBSITE_LD.url).toBe(`${SITE_URL}/`)
    expect(WEBSITE_LD.publisher).toEqual({ '@id': ORGANIZATION_LD['@id'] })
    expect(ORGANIZATION_LD['@id']).toBe(`${SITE_URL}/#organization`)
  })
})

describe('jsonLd', () => {
  it('escapes "<" so an owner-supplied name cannot close the script tag', () => {
    const out = jsonLd({ name: 'Bad </script><script>alert(1)</script>' })
    expect(out).not.toContain('<')
    expect(JSON.parse(out)).toEqual({ name: 'Bad </script><script>alert(1)</script>' })
  })
})
