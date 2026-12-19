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
 * Beddilo's WhatsApp for owners and sales enquiries (Ernest Opoku's line,
 * agreed 2026-12-19), as wa.me wants it: country code, no plus or spaces.
 */
export const SALES_WHATSAPP = '233267671110'
export const SALES_WHATSAPP_DISPLAY = '+233 26 767 1110'

/** The founder's own WhatsApp (Ebenezer Barning), offered next to the Ghana line. */
export const FOUNDER_WHATSAPP = '4916090882654'
export const FOUNDER_WHATSAPP_DISPLAY = '+49 160 90882654'

/** A wa.me chat link to Beddilo's WhatsApp, with an optional first message. */
export function salesWhatsAppUrl(text?: string): string {
  return `https://wa.me/${SALES_WHATSAPP}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}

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
