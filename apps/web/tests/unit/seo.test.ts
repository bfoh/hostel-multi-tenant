/**
 * Which /browse pages search engines may index, and their canonical URLs;
 * JSON-LD that can't break out of its script tag.
 */
import { describe, expect, it } from 'vitest'
import { browseCanonical, jsonLd } from '@/lib/seo'
import { SITE_URL } from '@/lib/brand'

describe('browseCanonical', () => {
  it('indexes a kind of stay, alone or in one town or region', () => {
    expect(browseCanonical({})).toEqual({ url: `${SITE_URL}/browse`, indexable: true })
    expect(browseCanonical({ type: 'hotel' })).toEqual({ url: `${SITE_URL}/browse?type=hotel`, indexable: true })
    expect(browseCanonical({ type: 'hotel', city: 'accra' })).toEqual({ url: `${SITE_URL}/browse?type=hotel&city=Accra`, indexable: true })
    expect(browseCanonical({ region: 'Greater Accra' })).toEqual({ url: `${SITE_URL}/browse?region=Greater+Accra`, indexable: true })
  })

  it('folds the default kind into the bare /browse', () => {
    expect(browseCanonical({ type: 'hostel' }).url).toBe(`${SITE_URL}/browse`)
    expect(browseCanonical({ type: 'nonsense' }).url).toBe(`${SITE_URL}/browse`)
  })

  it("keeps a visitor's own search out of the index, pointing at the page it narrows", () => {
    for (const sp of [{ where: 'legon' }, { q: 'amp' }, { min: '100' }, { max: '900' }, { sort: 'price_asc' }]) {
      expect(browseCanonical({ type: 'all', ...sp })).toEqual({ url: `${SITE_URL}/browse?type=all`, indexable: false })
    }
    expect(browseCanonical({ city: 'Accra', region: 'Ashanti' })).toEqual({ url: `${SITE_URL}/browse?city=Accra`, indexable: false })
  })

  it('keeps later pages of a landing page as their own pages', () => {
    expect(browseCanonical({ page: '2' }).url).toBe(`${SITE_URL}/browse?page=2`)
    expect(browseCanonical({ page: '1' }).url).toBe(`${SITE_URL}/browse`)
  })
})

describe('jsonLd', () => {
  it('escapes "<" so an owner-supplied name cannot close the script tag', () => {
    const out = jsonLd({ name: 'Bad </script><script>alert(1)</script>' })
    expect(out).not.toContain('<')
    expect(JSON.parse(out)).toEqual({ name: 'Bad </script><script>alert(1)</script>' })
  })
})
