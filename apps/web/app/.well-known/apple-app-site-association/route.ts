import { universalLinkComponents } from '@/lib/native/app-link-paths'

/**
 * Universal Links for the Beddilo iOS app (Team Y6UZX79KB8, com.beddilo.app).
 *
 * iOS fetches this from every domain in the app's Associated Domains
 * entitlement (applinks:gh-hostels.com, www., app. and *.gh-hostels.com,
 * apps/mobile/ios/App/App/App.entitlements) and then opens matching links
 * in the app when it is installed. It must be JSON at exactly this path,
 * with no redirect; middleware lets /.well-known through without sign-in.
 * The Android twin is /.well-known/assetlinks.json.
 */
const APP_ID = 'Y6UZX79KB8.com.beddilo.app'

export const dynamic = 'force-static'

export function GET() {
  return Response.json(
    {
      applinks: {
        details: [{ appIDs: [APP_ID], components: universalLinkComponents() }],
      },
    },
    { headers: { 'Cache-Control': 'public, max-age=3600' } },
  )
}
