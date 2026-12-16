/**
 * Digital Asset Links for the Beddilo Android app (com.beddilo.app).
 *
 * Android fetches this file from every host named in the app's App Links
 * intent filter (apps/mobile/android/app/src/main/AndroidManifest.xml) to
 * confirm the app may open those links. For the wildcard host
 * *.gh-hostels.com it checks the root domain, so the same file is served on
 * every host. It must be plain JSON with no redirect; middleware lets
 * /.well-known through without sign-in.
 *
 * The fingerprints are public certificate hashes, not secrets:
 * - Play app signing key: Play Console → Test and release → App integrity →
 *   App signing → "App signing key certificate" → SHA-256. Installs from
 *   Google Play are signed with this one.
 * - Upload key: the key builds are signed with before upload
 *   (~/beddilo-signing, see apps/mobile/PUBLISHING.md); covers sideloaded
 *   release builds.
 */
const ANDROID_CERT_FINGERPRINTS = [
  // Play app signing key
  '81:44:FC:31:FB:13:6D:77:A6:E8:9D:D6:6D:85:8D:82:EB:92:8F:A8:80:16:E2:45:86:A1:81:3E:88:45:48:AD',
  // Second Google-held certificate from the same Play Console page (app
  // signing / internal app sharing); listing an extra key is harmless.
  'D2:A9:D1:CF:C0:41:36:1A:A9:E5:F0:99:83:15:7E:3A:F4:82:DD:A5:B7:46:4E:50:73:8C:9E:09:38:C3:53:0B',
  // Upload key (CN=Beddilo)
  'C8:9C:4D:D9:2D:EE:D8:39:11:C3:F0:2E:D3:E4:2A:53:4A:B7:D7:3C:82:6B:05:69:42:93:FB:93:69:2D:A3:10',
]

const STATEMENTS = [
  {
    relation: ['delegate_permission/common.handle_all_urls'],
    target: {
      namespace: 'android_app',
      package_name: 'com.beddilo.app',
      sha256_cert_fingerprints: ANDROID_CERT_FINGERPRINTS,
    },
  },
]

export const dynamic = 'force-static'

export function GET() {
  return Response.json(STATEMENTS, {
    headers: { 'Cache-Control': 'public, max-age=3600' },
  })
}
