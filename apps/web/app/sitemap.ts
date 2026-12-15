import { MetadataRoute } from 'next'
import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { searchListings } from '@/lib/directory'
import { classifyHost, isIndexableMarketplaceHost, platformDomainEnv } from '@/lib/tenant/host-classification'

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const headersList = await headers()
  const host  = headersList.get('x-forwarded-host') ?? headersList.get('host') ?? 'localhost:3000'
  const proto = headersList.get('x-forwarded-proto') ?? 'https'
  const base  = `${proto}://${host}`

  const slug = headersList.get('x-tenant-slug')

  // Classified exactly as middleware and robots.ts do (see robots.ts).
  if (isIndexableMarketplaceHost(classifyHost(host, platformDomainEnv()))) {
    return marketplaceSitemap(base)
  }

  // ── Tenant public booking surface ────────────────────────────
  const urls: MetadataRoute.Sitemap = [
    { url: `${base}/book`, lastModified: new Date(), changeFrequency: 'daily', priority: 1.0 },
  ]

  if (slug) {
    const supabase = createAdminClient()
    const { data: tenantRow } = await supabase.from('tenants').select('id').eq('slug', slug).single()
    if (tenantRow) {
      const { data: categories } = await supabase
        .from('room_categories')
        .select('id, updated_at')
        .eq('tenant_id', tenantRow.id)
        .eq('is_active', true)

      for (const cat of categories ?? []) {
        urls.push({
          url:             `${base}/book#${cat.id}`,
          lastModified:    new Date(cat.updated_at ?? Date.now()),
          changeFrequency: 'weekly',
          priority:        0.7,
        })
      }
    }
  }

  return urls
}

/** Every public marketplace page, plus one entry per listed property. */
async function marketplaceSitemap(base: string): Promise<MetadataRoute.Sitemap> {
  const now = new Date()
  const urls: MetadataRoute.Sitemap = [
    { url: `${base}/`,                          lastModified: now, changeFrequency: 'daily',   priority: 1.0 },
    { url: `${base}/browse`,                    lastModified: now, changeFrequency: 'daily',   priority: 0.9 },
    { url: `${base}/browse?type=hotel`,         lastModified: now, changeFrequency: 'daily',   priority: 0.9 },
    { url: `${base}/browse?type=apartment`,     lastModified: now, changeFrequency: 'daily',   priority: 0.9 },
    { url: `${base}/for-owners`,                lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/list-your-property`,        lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/compare/cloudbeds`,         lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${base}/compare/spreadsheet`,       lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${base}/privacy`,                   lastModified: now, changeFrequency: 'yearly',  priority: 0.2 },
    { url: `${base}/terms`,                     lastModified: now, changeFrequency: 'yearly',  priority: 0.2 },
  ]

  // A listing that fails to load must not take the whole sitemap down.
  try {
    const verticals = await Promise.all(
      (['hostel', 'hotel', 'apartment'] as const).map((businessType) =>
        searchListings({ businessType, limit: 1000, sort: 'newest' }),
      ),
    )
    for (const { listings } of verticals) {
      for (const listing of listings) {
        urls.push({
          url:             `${base}/listing/${encodeURIComponent(listing.slug)}`,
          lastModified:    now,
          changeFrequency: 'weekly',
          priority:        0.8,
        })
      }
    }
  } catch (err) {
    console.error('[sitemap] could not list properties:', (err as Error).message)
  }

  return urls
}
