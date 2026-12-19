import { bareRootDomain } from '@/lib/tenant/host-classification'

/**
 * Beddilo's name, public address and contact details in one place, so a
 * domain move is a settings change (see docs/runbooks/domain-move.md and
 * the brand guide, DESIGN.md at the repository root). Safe in browser code:
 * it reads only NEXT_PUBLIC_ settings.
 */

export const BRAND_NAME = 'Beddilo'
/** How the name is said; the stressed syllable in capitals. */
export const BRAND_PRONUNCIATION = 'bed-DEE-lo'

/** The marketplace's domain, e.g. "gh-hostels.com" today, "beddilo.com" after the move. */
export const SITE_DOMAIN = bareRootDomain(process.env.NEXT_PUBLIC_APP_DOMAIN ?? 'gh-hostels.com')
export const SITE_URL = `https://${SITE_DOMAIN}`

/**
 * Contact mailboxes. A separate switch from the site domain: change
 * NEXT_PUBLIC_CONTACT_EMAIL_DOMAIN only once these mailboxes receive mail
 * on the new domain, or messages to them bounce.
 */
const EMAIL_DOMAIN = bareRootDomain(process.env.NEXT_PUBLIC_CONTACT_EMAIL_DOMAIN ?? 'gh-hostels.com')
export const CONTACT_EMAIL = {
  hello: `hello@${EMAIL_DOMAIN}`,
  // The company's monitored mailbox: account-deletion requests and the legal
  // pages rely on it reaching a person.
  support: 'support@matrixmultitech.net',
  sales: `sales@${EMAIL_DOMAIN}`,
} as const

/**
 * Beddilo's own social profiles, listed in search-engine structured data
 * (Organization sameAs). Only accounts Beddilo controls: the gh_hostels
 * Twitter and gh-hostels LinkedIn names once listed here are not Beddilo's
 * (confirmed December 2026). Add a profile once the company has one.
 */
export const SOCIAL_PROFILES: readonly string[] = [
  'https://www.instagram.com/beddilo/',
  'https://x.com/beddilo',
  'https://www.youtube.com/@beddilo',
  'https://www.tiktok.com/@beddilo',
]
