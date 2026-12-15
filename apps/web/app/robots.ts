import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'

import { classifyHost, isIndexableMarketplaceHost, platformDomainEnv } from '@/lib/tenant/host-classification'

export const revalidate = 3600

export default async function robots(): Promise<MetadataRoute.Robots> {
  const headersList = await headers()
  const host  = headersList.get('x-forwarded-host') ?? headersList.get('host') ?? ''
  const proto = headersList.get('x-forwarded-proto') ?? 'https'
  const base  = `${proto}://${host}`

  // The marketplace (apex and vertical roots) is indexed. Property hosts and
  // the fixed app host are not. Classified exactly as middleware does: an
  // earlier copy compared the host with the raw NEXT_PUBLIC_APP_DOMAIN
  // (no APP_DOMAIN, no protocol/slash clean-up), disagreed with middleware
  // in production and served "Disallow: /" on the marketplace itself.
  if (!isIndexableMarketplaceHost(classifyHost(host, platformDomainEnv()))) {
    return {
      rules: [{ userAgent: '*', disallow: '/' }],
      sitemap: `${base}/sitemap.xml`,
    }
  }

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/'],
        disallow: [
          '/api/',
          '/auth/',
          '/dashboard',
          '/admin',
          '/onboarding',
          '/suspended',
          '/login',
          '/signup',
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  }
}
