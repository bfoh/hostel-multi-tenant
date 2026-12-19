/**
 * Which Beddilo links open in the installed app (Android App Links, iOS
 * Universal Links) instead of the browser. One list for both platforms:
 * - iOS reads it from /.well-known/apple-app-site-association (route below).
 * - Android lists the same paths in apps/mobile/android/app/src/main/
 *   AndroidManifest.xml; tests/unit/app-link-paths.test.ts keeps the two in step.
 *
 * Each section opens as itself and everything under it ("/messages" and
 * "/messages/…"). Left out on purpose, so they stay in the browser where the
 * flow that started them lives: sign-in, sign-up, password reset, /auth,
 * /api (Paystack callbacks), onboarding, and billing (the app can't sell
 * Beddilo plans: App Store 3.1.1 / Play payments policy).
 */
export const APP_LINK_SECTIONS = [
  // Guests and the public marketplace
  '/listing', '/browse', '/book', '/visit', '/checkin', '/order', '/portal',
  // Owners and staff: pages that notification emails link to
  '/dashboard', '/owner-mobile', '/staff-mobile', '/staff-portal', '/occupant-portal',
  '/owner-digest', '/messages', '/bookings', '/waiting-list', '/maintenance',
  '/housekeeping', '/occupants', '/rooms', '/reports', '/payments', '/invoices',
  '/accounting', '/intelligence', '/activity', '/ops', '/food',
  // Settings: only the payout page (payout-change alerts); billing stays out
  '/settings/payouts',
] as const

/** Exact paths only (no sub-pages): the home page and the settings page itself. */
export const APP_LINK_EXACT = ['/', '/settings'] as const

/** iOS "components" for the apple-app-site-association file. */
export function universalLinkComponents(): { '/': string; comment?: string }[] {
  return [
    ...APP_LINK_EXACT.map((p) => ({ '/': p })),
    ...APP_LINK_SECTIONS.flatMap((p) => [{ '/': p }, { '/': `${p}/*` }]),
  ]
}

/** Whether a link to `path` opens the installed app (same rule as both platforms' lists). */
export function opensInApp(path: string): boolean {
  return (APP_LINK_EXACT as readonly string[]).includes(path)
    || APP_LINK_SECTIONS.some((s) => path === s || path.startsWith(`${s}/`))
}

/**
 * The same page on the *other* Beddilo host. Phones only hand a link to the
 * app when it is tapped from a different domain, so a page on gh-hostels.com
 * links to app.gh-hostels.com and the reverse. (The app moves signed-in
 * pages to its own host either way.)
 */
export function appLinkFor(host: string, path: string, rootDomain: string): string {
  const target = host === `app.${rootDomain}` ? rootDomain : `app.${rootDomain}`
  return `https://${target}${path}`
}

/** Which phone platform a browser user agent is, if any. */
export function phonePlatform(ua: string | null | undefined): 'ios' | 'android' | null {
  if (!ua) return null
  if (/iPhone|iPad|iPod/.test(ua)) return 'ios'
  if (/Android/.test(ua)) return 'android'
  return null
}

/**
 * The files Apple and Android read to confirm the app may open a host's
 * links. Served on every host, before any other middleware rule: they must
 * answer with plain JSON on every Beddilo address (old domain included after
 * a move, since Apple doesn't follow redirects for them), or phones stop
 * opening links on that address in the app.
 */
export const APP_LINK_FILES = ['/.well-known/apple-app-site-association', '/.well-known/assetlinks.json'] as const

export function isAppLinkFile(pathname: string): boolean {
  return (APP_LINK_FILES as readonly string[]).includes(pathname)
}
