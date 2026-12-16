import { MetadataRoute } from 'next'
import { headers } from 'next/headers'
import { searchListings } from '@/lib/directory'
import { SITE_URL } from '@/lib/brand'
import { townsWithListings } from '@/lib/listing-display'
import { browseCanonical } from '@/lib/seo'
import { classifyHost, isIndexableMarketplaceHost, platformDomainEnv } from '@/lib/tenant/host-classification'

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const headersList = await headers()
  const host  = headersList.get('x-forwarded-host') ?? headersList.get('host') ?? 'localhost:3000'
  const proto = headersList.get('x-forwarded-proto') ?? 'https'

  // Classified exactly as middleware and robots.ts do (see robots.ts).
  if (isIndexableMarketplaceHost(classifyHost(host, platformDomainEnv()))) {
    return marketplaceSitemap()
  }

  // A property's own booking site. robots.txt keeps these hosts out of
  // search (the marketplace's /listing page is the indexed copy), so this
  // only names the one page there is; room types are sections of it
  // (#fragments), not pages of their own.
  return [{ url: `${proto}://${host}/book` }]
}

/**
 * Every indexable marketplace page, by its canonical URL (lib/seo.ts): the
 * fixed pages, each kind of stay that has listings and each town it has
 * listings in, and every listed property. No lastModified: we have no
 * reliable change date, and stamping the build time on every URL tells
 * search engines nothing (they ignore priority and changeFrequency too).
 */
async function marketplaceSitemap(): Promise<MetadataRoute.Sitemap> {
  const fixed = ['/', '/for-owners', '/list-your-property', '/compare/cloudbeds', '/compare/spreadsheet', '/developers/connect', '/privacy', '/terms']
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
      for (const listing of listings) urls.add(`${SITE_URL}/listing/${encodeURIComponent(listing.slug)}`)
    })
  } catch (err) {
    console.error('[sitemap] could not list properties:', (err as Error).message)
  }

  return [...urls].map((url) => ({ url }))
}
