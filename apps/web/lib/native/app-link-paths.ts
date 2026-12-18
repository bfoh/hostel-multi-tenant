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
