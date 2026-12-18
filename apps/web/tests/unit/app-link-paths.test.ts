import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { APP_LINK_EXACT, APP_LINK_SECTIONS, universalLinkComponents } from '@/lib/native/app-link-paths'
import { GET } from '@/app/.well-known/apple-app-site-association/route'

const manifest = readFileSync(join(__dirname, '../../../mobile/android/app/src/main/AndroidManifest.xml'), 'utf8')
const androidPaths = [...manifest.matchAll(/android:path="([^"]+)"/g)].map((m) => m[1]).sort()
const androidPrefixes = [...manifest.matchAll(/android:pathPrefix="([^"]+)"/g)].map((m) => m[1]).sort()

describe('app links', () => {
  it('Android opens the same links as iOS', () => {
    expect(androidPaths).toEqual([...APP_LINK_EXACT, ...APP_LINK_SECTIONS].sort())
    expect(androidPrefixes).toEqual(APP_LINK_SECTIONS.map((s) => `${s}/`).sort())
  })

  it('keeps sign-in, payment callbacks, onboarding and billing in the browser', () => {
    const opensApp = (p: string) =>
      (APP_LINK_EXACT as readonly string[]).includes(p)
      || APP_LINK_SECTIONS.some((s) => p === s || p.startsWith(`${s}/`))
    for (const p of ['/login', '/signup', '/auth/callback', '/api/public/x/pay/callback', '/onboarding', '/settings/billing']) {
      expect(opensApp(p), p).toBe(false)
    }
    expect(opensApp('/dashboard/owner')).toBe(true)
    expect(opensApp('/settings/payouts')).toBe(true)
  })

  it('serves the Apple association file for the Beddilo app', async () => {
    const body = await GET().json()
    expect(body.applinks.details[0].appIDs).toEqual(['Y6UZX79KB8.com.beddilo.app'])
    expect(body.applinks.details[0].components).toEqual(universalLinkComponents())
    expect(body.applinks.details[0].components).toContainEqual({ '/': '/dashboard/*' })
  })
})
