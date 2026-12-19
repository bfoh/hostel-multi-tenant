import { isUnderPath } from '@/lib/path-prefix'

/**
 * Classifies an incoming request hostname relative to the platform's
 * configured app domain. Shared by middleware.ts's subdomain-redirect
 * guard and by resolveTenant() so "what kind of host is this" has exactly
 * one definition instead of being re-derived (and potentially drifting)
 * in every place that needs it.
 *
 * Domain shape (two verticals sharing one platform):
 *   <domain>                → apex: neutral umbrella landing page
 *   hostels.<domain>        → hostel vertical root: marketplace + marketing
 *   hotels.<domain>         → hotel vertical root: marketplace + marketing
 *   {slug}.hostels.<domain> → a hostel tenant's product host
 *   {slug}.hotels.<domain>  → a hotel tenant's product host
 *   app.<domain>            → the mobile app's fixed host (both verticals)
 *
 * The Capacitor mobile shell is locked to a single fixed host —
 * `app.<domain>` — and never resolves tenant via subdomain (see
 * lib/auth/mobile-context.ts). Its WKWebView treats a redirect to a
 * different origin as an external navigation, handing off to the system
 * browser, which then has no session on the tenant subdomain (cookies are
 * scoped to app.<domain>) and bounces to that subdomain's own /login.
 * Anything that decides whether to redirect an authenticated request to
 * a tenant subdomain must exclude this host.
 */
export type BusinessType = 'hostel' | 'hotel'

export const VERTICALS: BusinessType[] = ['hostel', 'hotel']

/**
 * Derives the bare root domain from a raw APP_DOMAIN-shaped env value —
 * strips a protocol/trailing-slash and, defensively, an `app.` prefix in
 * case the env var was misconfigured with it (the fixed mobile host, not
 * the root, is meant to carry that prefix). Every place that builds a
 * vertical-root or tenant hostname from the env var should go through
 * this rather than re-deriving it inline.
 */
export function bareRootDomain(appDomainEnv: string | undefined): string {
  const appDomain = (appDomainEnv ?? 'aya.com').replace(/^https?:\/\//, '').replace(/\/+$/, '')
  return appDomain.startsWith('app.') ? appDomain.slice(4) : appDomain
}

/** hostel -> "hostels.<domain>", hotel -> "hotels.<domain>" */
export function verticalRootDomain(rootDomain: string, type: BusinessType): string {
  return `${type}s.${rootDomain}`
}

/** A tenant's canonical product host: {slug}.hostels.<domain> or {slug}.hotels.<domain>. */
export function tenantHost(slug: string, type: BusinessType, rootDomain: string): string {
  return `${slug}.${verticalRootDomain(rootDomain, type)}`
}

/**
 * The platform domain setting, read the way middleware.ts and resolve.ts
 * read it: the server-only APP_DOMAIN first, then NEXT_PUBLIC_APP_DOMAIN.
 * Server code that classifies the request host must use this, or it can
 * disagree with middleware about which host is the marketplace (robots.txt
 * once told crawlers to skip the whole marketplace that way).
 */
export function platformDomainEnv(): string | undefined {
  return process.env.APP_DOMAIN ?? process.env.NEXT_PUBLIC_APP_DOMAIN
}

/** Hosts whose public pages search engines should index: the apex
 *  marketplace and the bare vertical roots, with their www. aliases. */
export function isIndexableMarketplaceHost(c: HostClassification): boolean {
  return c.isApexDomain || c.isRedirectableRootDomain
}

export interface HostClassification {
  hostBase: string
  rootDomain: string
  isLocalDev: boolean
  isFixedAppHost: boolean
  /** True for the bare apex domain or its www. alias — the neutral umbrella
   *  landing page, not tied to either vertical. */
  isApexDomain: boolean
  /** Which vertical this host is a root of (bare hostels.<domain> or
   *  hotels.<domain>, or its www. alias). Null for the apex, the fixed
   *  mobile host, local dev, or an actual tenant subdomain/custom domain
   *  (those are resolved via DB lookup in resolve.ts, not by string shape). */
  businessType: BusinessType | null
  /** True when this host IS a vertical root itself — the case that
   *  *should* redirect an authenticated user to their tenant subdomain.
   *  Always false for the apex, the fixed app host, and local dev. */
  isRedirectableRootDomain: boolean
  /** The host every decision above was made from: the request host, or its
   *  counterpart on the current domain when it is on an old one. */
  platformHost: string
  /** True when the request host is on an old platform domain
   *  (NEXT_PUBLIC_LEGACY_APP_DOMAINS). */
  isLegacyHost: boolean
}

export function classifyHost(
  hostname: string,
  appDomainEnv: string | undefined,
  legacyEnv: string | undefined = legacyDomainsEnv(),
): HostClassification {
  const hostBase  = hostname.split(':')[0].toLowerCase()
  const isLocalDev = hostBase === 'localhost' || hostBase === '127.0.0.1'
  const rootDomain = bareRootDomain(appDomainEnv)
  // A host on an old platform domain is classified as its equivalent on the
  // current one, so a domain move changes no decision made from it.
  const host = currentPlatformHost(hostBase, rootDomain, legacyRootDomains(legacyEnv, rootDomain))
  const isFixedAppHost = host === `app.${rootDomain}`

  let businessType: BusinessType | null = null
  let isRedirectableRootDomain = false

  if (!isLocalDev && !isFixedAppHost) {
    for (const type of VERTICALS) {
      const vRoot = verticalRootDomain(rootDomain, type)
      if (host === vRoot || host === `www.${vRoot}`) {
        businessType = type
        isRedirectableRootDomain = true
        break
      }
    }
  }

  const isApexDomain =
    !isLocalDev && !isFixedAppHost && !isRedirectableRootDomain &&
    (host === rootDomain || host === `www.${rootDomain}`)

  return {
    hostBase, rootDomain, isLocalDev, isFixedAppHost, isApexDomain, businessType, isRedirectableRootDomain,
    platformHost: host,
    isLegacyHost: host !== hostBase,
  }
}

// ── Moving the platform to a new domain ─────────────────────────────────────
//
// To move (e.g. gh-hostels.com → beddilo.com), set APP_DOMAIN and
// NEXT_PUBLIC_APP_DOMAIN to the new domain and NEXT_PUBLIC_LEGACY_APP_DOMAINS
// to the old one. Every host under the old domain is then classified as its
// counterpart under the new one, and middleware permanently redirects
// browsers there, except for the mobile app's fixed host (installed builds
// are locked to it) and /api (payment callbacks, webhooks and the mobile
// API, registered with outside services under the old address). See
// docs/runbooks/domain-move.md.

/** Old platform domains that still answer after a move, comma-separated.
 *  NEXT_PUBLIC_ so the browser-side checks (onboarding wizard) agree. */
export function legacyDomainsEnv(): string | undefined {
  return process.env.NEXT_PUBLIC_LEGACY_APP_DOMAINS
}

/** The old root domains, cleaned like the current one, longest first so a
 *  nested one wins. The current root is never treated as old. */
export function legacyRootDomains(legacyEnv: string | undefined, rootDomain: string): string[] {
  return (legacyEnv ?? '')
    .split(',')
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => bareRootDomain(d))
    .filter((d) => d && d !== rootDomain)
    .sort((a, b) => b.length - a.length)
}

/** A host under an old root, rewritten to the same host under the current
 *  root (unity.hostels.gh-hostels.com → unity.hostels.beddilo.com). Any
 *  other host, custom domains included, comes back unchanged. */
export function currentPlatformHost(hostBase: string, rootDomain: string, legacyRoots: string[]): string {
  for (const legacy of legacyRoots) {
    if (hostBase === legacy) return rootDomain
    if (hostBase.endsWith(`.${legacy}`)) return `${hostBase.slice(0, -legacy.length)}${rootDomain}`
  }
  return hostBase
}

/**
 * Where a request on an old platform domain should permanently move to, or
 * null to serve it where it is: any host not on an old domain, the mobile
 * app's fixed host, and /api.
 */
export function legacyRedirectUrl(
  hostname: string,
  pathname: string,
  search: string,
  appDomainEnv: string | undefined,
  legacyEnv: string | undefined = legacyDomainsEnv(),
): string | null {
  const c = classifyHost(hostname, appDomainEnv, legacyEnv)
  if (!c.isLegacyHost || c.isFixedAppHost || isUnderPath(pathname, '/api')) return null
  return `https://${c.platformHost}${pathname}${search}`
}

// ── One address for the marketplace ─────────────────────────────────────────
//
// The marketplace is the apex domain. www.<domain> and the vertical roots
// (hostels.<domain>, hotels.<domain>) served the same public pages with a
// 200, splitting links and crawling between copies. Their public pages now
// move permanently to the apex; everything else on them (sign-in, the
// dashboard, a signed-in owner's redirect to their property) is untouched.

/** Public marketplace pages, the only paths moved to the apex. */
const MARKETPLACE_PATHS = ['/browse', '/hostels', '/hotels', '/apartments', '/stays', '/listing', '/for-owners', '/list-your-property', '/compare', '/guides', '/launch', '/privacy', '/terms', '/developers']

/** A vertical root's home page is that kind of stay's landing page. */
const VERTICAL_HOME: Record<BusinessType, string> = { hostel: '/hostels', hotel: '/hotels' }

/**
 * Where a request for a public marketplace page on www.<domain> or a
 * vertical root should go on the apex, or null when it should be served
 * where it is. Classified on the current domain, so after a move an old
 * vertical root goes straight to the new apex in one hop.
 */
export function marketplaceApexUrl(
  hostname: string,
  pathname: string,
  search: string,
  appDomainEnv: string | undefined,
  legacyEnv: string | undefined = legacyDomainsEnv(),
): string | null {
  const c = classifyHost(hostname, appDomainEnv, legacyEnv)
  const isWwwApex = c.isApexDomain && c.platformHost === `www.${c.rootDomain}`
  if (!isWwwApex && !c.isRedirectableRootDomain) return null

  if (pathname === '/') {
    if (c.isRedirectableRootDomain && c.businessType) return `https://${c.rootDomain}${VERTICAL_HOME[c.businessType]}${search}`
    return `https://${c.rootDomain}/${search}`
  }
  if (!MARKETPLACE_PATHS.some((p) => isUnderPath(pathname, p))) return null
  return `https://${c.rootDomain}${pathname}${search}`
}
