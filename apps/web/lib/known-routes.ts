/**
 * The first path segment of every page and route the app has (app/, route
 * groups looked through) plus the folders in public/. Middleware sends a
 * signed-out visitor to /login only for these: any other address can't be
 * a page, so it gets a real 404 instead of a login form that search
 * engines read as a "soft 404" and that strands broken links on sign-in.
 *
 * Kept in step with the app by tests/unit/known-routes.test.ts: a new
 * top-level route must be added here, or signed-out visitors get a 404
 * where they should be asked to sign in.
 */
export const KNOWN_TOP_SEGMENTS: ReadonlySet<string> = new Set([
  '.well-known', 'account', 'accounting', 'activity', 'admin', 'ai', 'apartments', 'api', 'assets', 'auth',
  'book', 'bookings', 'browse', 'checkin', 'communications', 'compare', 'dashboard', 'design-kit', 'developers',
  'fonts', 'food', 'for-owners', 'forgot-password', 'guides', 'hostels', 'hotels', 'housekeeping', 'intelligence',
  'invoices', 'kiosk', 'launch', 'list-your-property', 'listing', 'login', 'lost-found', 'maintenance', 'marketing',
  'messages', 'my-account', 'occupant-portal', 'occupants', 'offline', 'onboarding', 'ops', 'order',
  'owner-digest', 'owner-mobile', 'payments', 'portal', 'portfolio', 'privacy', 'reports', 'reset-password',
  'revenue-points', 'rooms', 'security', 'settings', 'shift-closeout', 'signup', 'staff', 'staff-mobile',
  'staff-portal', 'stays', 'suspended', 'terms', 'visit', 'visitors', 'waiting-list',
  // Metadata and generated files, the Sentry tunnel, Next's own assets.
  'robots.txt', 'sitemap.xml', 'manifest.webmanifest', 'opengraph-image', 'twitter-image', 'monitoring', '_next',
  // public/
  'explore', 'icons', 'sw.js', 'widget.js',
])

/** Whether a path could be one of the app's pages or files. */
export function isKnownRoute(pathname: string): boolean {
  const first = pathname.split('/')[1] ?? ''
  if (first === '') return true
  return KNOWN_TOP_SEGMENTS.has(first) || /\.[a-z0-9]{2,5}$/i.test(first)
}
