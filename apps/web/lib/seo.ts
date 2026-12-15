/**
 * Search-engine rules for the public marketplace, in one place so the
 * pages, the sitemap and the tests agree.
 *
 * The root layout marks every page noindex (dashboards, portals and
 * property booking pages share it), so each marketplace page opts back in
 * here, with an absolute canonical URL on the platform's own domain
 * (SITE_URL), whatever host served it.
 */
import { SITE_URL } from '@/lib/brand'
import { displayPlace } from '@/lib/listing-display'

export const INDEX = { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' as const, 'max-snippet': -1 } }
/**
 * The site's default share image (app/opengraph-image.tsx). A page that
 * sets its own openGraph replaces the parent's whole block, image included,
 * so pages name it explicitly.
 */
export const DEFAULT_SHARE_IMAGE = {
  url: `${SITE_URL}/opengraph-image`,
  width: 1200,
  height: 630,
  alt: 'Beddilo: hostels, hotels and apartments across Ghana',
}

/** A page to keep out of search results whose links are still worth following. */
export const NOINDEX_FOLLOW = { index: false, follow: true }

/**
 * JSON-LD for a <script type="application/ld+json">. Property names and
 * addresses come from owners, so "<" is escaped: a value containing
 * "</script>" can't end the script early.
 */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

export interface BrowseParams {
  type?: string
  city?: string
  region?: string
  where?: string
  q?: string
  min?: string
  max?: string
  sort?: string
  page?: string
}

/**
 * The indexable form of a /browse URL. A page is a landing page worth
 * indexing when it is one kind of stay, optionally in one town or one
 * region ("Student hostels in Accra"). A free-text search, property name,
 * price range, sort order or a town-and-region mix is the visitor's own
 * search: kept out of the index, with its canonical pointing at the
 * landing page it narrows.
 */
export function browseCanonical(sp: BrowseParams): { url: string; indexable: boolean } {
  const type = sp.type === 'all' || sp.type === 'hotel' || sp.type === 'apartment' ? sp.type : undefined
  const city = displayPlace(sp.city?.trim() || null)
  const region = sp.region?.trim() || undefined
  const page = Math.max(1, parseInt(sp.page ?? '1', 10) || 1)
  const personal = !!(sp.where?.trim() || sp.q?.trim() || sp.min?.trim() || sp.max?.trim() || (sp.sort && sp.sort !== 'name') || (city && region))

  const params = new URLSearchParams()
  if (type) params.set('type', type)
  if (city) params.set('city', city)
  else if (region) params.set('region', region)
  if (page > 1 && !personal) params.set('page', String(page))
  const qs = params.toString()
  return { url: `${SITE_URL}/browse${qs ? `?${qs}` : ''}`, indexable: !personal }
}
