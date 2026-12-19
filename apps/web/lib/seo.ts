/**
 * Search-engine rules for the public marketplace, in one place so the
 * pages, the sitemap and the tests agree.
 *
 * The root layout marks every page noindex (dashboards, portals and
 * property booking pages share it), so each marketplace page opts back in
 * here, with an absolute canonical URL on the platform's own domain
 * (SITE_URL), whatever host served it.
 */
import { BRAND_NAME, CONTACT_EMAIL, SALES_WHATSAPP_DISPLAY, SITE_URL, SOCIAL_PROFILES } from '@/lib/brand'
import { browseLanding, type BrowseParams } from '@/lib/browse-paths'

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

export type { BrowseParams }

/**
 * The indexable form of a search (lib/browse-paths.ts): its landing page
 * (/hostels/winneba, page 2 onward as ?page=). A free-text search, property
 * name, price range, sort order or a town-and-region mix is the visitor's
 * own search: kept out of the index, with its canonical pointing at the
 * landing page it narrows.
 */
export function browseCanonical(sp: BrowseParams): { url: string; indexable: boolean } {
  const l = browseLanding(sp)
  const page = l.landing && l.page > 1 ? `?page=${l.page}` : ''
  return { url: `${SITE_URL}${l.path}${page}`, indexable: l.landing }
}

/**
 * Beddilo as an organisation, defined once and referred to by @id from
 * every page that mentions it, so search engines see one entity rather
 * than two slightly different ones.
 */
export const ORGANIZATION_ID = `${SITE_URL}/#organization`
export const ORGANIZATION_LD = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': ORGANIZATION_ID,
  name: BRAND_NAME,
  slogan: 'A world of stays',
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/icons/icon-512.png`,
  description: 'Find and book hotels, student hostels and apartments across Ghana, and software for the people who run them.',
  foundingLocation: { '@type': 'Place', name: 'Accra, Ghana' },
  areaServed: { '@type': 'Country', name: 'Ghana' },
  ...(SOCIAL_PROFILES.length > 0 ? { sameAs: [...SOCIAL_PROFILES] } : {}),
  contactPoint: [
    {
      '@type': 'ContactPoint',
      email: CONTACT_EMAIL.support,
      contactType: 'customer support',
      areaServed: 'GH',
      availableLanguage: ['English'],
    },
    {
      '@type': 'ContactPoint',
      telephone: SALES_WHATSAPP_DISPLAY.replace(/ /g, '-'),
      email: 'hello@beddilo.com',
      contactType: 'sales',
      areaServed: 'GH',
      availableLanguage: ['English'],
    },
  ],
}

/**
 * The site itself. Google takes the site name it shows above results from
 * WebSite name/alternateName: this is what makes results read "Beddilo",
 * whichever domain serves them (before and after the move to beddilo.com).
 */
export const WEBSITE_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  name: BRAND_NAME,
  alternateName: ['Beddilo Ghana', 'beddilo.com'],
  url: `${SITE_URL}/`,
  inLanguage: 'en-GH',
  publisher: { '@id': ORGANIZATION_ID },
}
