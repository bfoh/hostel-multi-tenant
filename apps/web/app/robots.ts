import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'

import { SITE_URL } from '@/lib/brand'
import { classifyHost, isIndexableMarketplaceHost, platformDomainEnv } from '@/lib/tenant/host-classification'

export const revalidate = 3600

export default async function robots(): Promise<MetadataRoute.Robots> {
  const headersList = await headers()
  const host = headersList.get('x-forwarded-host') ?? headersList.get('host') ?? ''

  // Private areas, on every host.
  const privatePaths = ['/api/', '/auth/', '/dashboard', '/admin', '/onboarding', '/suspended', '/login', '/signup']

  // The marketplace (apex and vertical roots) is indexed. Classified
  // exactly as middleware does: an earlier copy compared the host with the
  // raw NEXT_PUBLIC_APP_DOMAIN (no APP_DOMAIN, no protocol/slash clean-up),
  // disagreed with middleware in production and served "Disallow: /" on
  // the marketplace itself.
  if (isIndexableMarketplaceHost(classifyHost(host, platformDomainEnv()))) {
    return {
      rules: [{ userAgent: '*', allow: ['/'], disallow: privatePaths }],
      // Always the current domain's sitemap: after a move, the old domain's
      // robots.txt (which middleware doesn't redirect) points crawlers at
      // the new one.
      sitemap: `${SITE_URL}/sitemap.xml`,
    }
  }

  // A property's own site and the app host. Not "Disallow: /": crawlers
  // that can't fetch a page never see its noindex, and a page linked from
  // elsewhere then shows in results as "Indexed, though blocked by
  // robots.txt". Crawlable, every page here says noindex (the root layout),
  // and there is no sitemap: the marketplace's /listing page is the copy
  // that is indexed.
  return {
    rules: [{ userAgent: '*', allow: ['/'], disallow: privatePaths }],
  }
}
