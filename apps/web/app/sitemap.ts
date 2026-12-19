import { CAMPUS_GUIDES } from '@/lib/campus-guides'
import { MetadataRoute } from 'next'
import { headers } from 'next/headers'
import { searchListings } from '@/lib/directory'
import { SITE_URL } from '@/lib/brand'
import { townsWithListings } from '@/lib/listing-display'
import { browseCanonical } from '@/lib/seo'
import { canonicalRegion } from '@/lib/browse-paths'
import { classifyHost, isIndexableMarketplaceHost, platformDomainEnv } from '@/lib/tenant/host-classification'

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const headersList = await headers()
  const host  = headersList.get('x-forwarded-host') ?? headersList.get('host') ?? 'localhost:3000'

  // Classified exactly as middleware and robots.ts do (see robots.ts).
  if (isIndexableMarketplaceHost(classifyHost(host, platformDomainEnv()))) {
    return marketplaceSitemap()
  }

  // A property's own booking site lists nothing: its pages stay out of
  // search (the marketplace's /listing page is the indexed copy).
  return []
}

/**
 * Every indexable marketplace page, by its canonical URL (lib/seo.ts): the
 * fixed pages; each kind of stay that has listings, with each town and
 * region it has listings in (lib/browse-paths.ts: /hostels/winneba,
 * /hotels/ashanti-region); and every listed property. Plain paths only, no
 * query strings: a raw "&" made the whole file unreadable XML once (Next
 * does not escape <loc>). No lastModified: tenants.updated_at moves every
 * day for every property (the daily jobs touch it), so it says nothing
 * about the page, and search engines ignore priority and changeFrequency.
 */
async function marketplaceSitemap(): Promise<MetadataRoute.Sitemap> {
  const fixed = ['/', '/for-owners', '/for-owners/hotels', '/list-your-property', '/launch', '/compare/cloudbeds', '/compare/spreadsheet', '/developers/connect', '/privacy', '/terms', '/guides', ...CAMPUS_GUIDES.map((g) => `/guides/${g.slug}`)]
  const urls = new Set(fixed.map((path) => `${SITE_URL}${path === '/' ? '/' : path}`))

  // A listing that fails to load must not take the whole sitemap down.
  try {
    const kinds = ['all', 'hostel', 'hotel', 'apartment'] as const
    const results = await Promise.all(kinds.map((businessType) => searchListings({ businessType, limit: 1000, sort: 'newest' })))
    kinds.forEach((type, i) => {
      const { listings } = results[i]
      if (listings.length === 0) return
      urls.add(browseCanonical({ type }).url)
      for (const { town } of townsWithListings(listings)) urls.add(browseCanonical({ type, city: town }).url)
      const regions = new Set(listings.map((l) => canonicalRegion(l.address_region)).filter((r): r is string => !!r))
      for (const region of regions) urls.add(browseCanonical({ type, region }).url)
      for (const listing of listings) urls.add(`${SITE_URL}/listing/${encodeURIComponent(listing.slug)}`)
    })
  } catch (err) {
    console.error('[sitemap] could not list properties:', (err as Error).message)
  }

  // Only plain URLs: nothing that needs escaping in XML.
  return [...urls].filter((url) => !/[&<>"']/.test(url)).map((url) => ({ url }))
}
