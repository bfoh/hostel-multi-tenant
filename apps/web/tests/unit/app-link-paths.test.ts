import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { APP_LINK_EXACT, APP_LINK_SECTIONS, appLinkFor, isAppLinkFile, opensInApp, phonePlatform, universalLinkComponents } from '@/lib/native/app-link-paths'
import { GET } from '@/app/.well-known/apple-app-site-association/route'

const manifest = readFileSync(join(__dirname, '../../../mobile/android/app/src/main/AndroidManifest.xml'), 'utf8')
const androidPaths = [...manifest.matchAll(/android:path="([^"]+)"/g)].map((m) => m[1]).sort()
const entitlements = readFileSync(join(__dirname, '../../../mobile/ios/App/App/App.entitlements'), 'utf8')
const capacitorConfig = readFileSync(join(__dirname, '../../../mobile/capacitor.config.ts'), 'utf8')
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

  it('the open-in-app bar links to the other Beddilo host, so the phone hands it to the app', () => {
    expect(appLinkFor('gh-hostels.com', '/messages?ref=email-digest', 'gh-hostels.com'))
      .toBe('https://app.gh-hostels.com/messages?ref=email-digest')
    expect(appLinkFor('acacia.gh-hostels.com', '/dashboard/owner', 'gh-hostels.com'))
      .toBe('https://app.gh-hostels.com/dashboard/owner')
    expect(appLinkFor('app.gh-hostels.com', '/messages', 'gh-hostels.com'))
      .toBe('https://gh-hostels.com/messages')
  })

  it('offers the app only on pages the app opens, and only on phones', () => {
    expect(opensInApp('/dashboard/owner')).toBe(true)
    expect(opensInApp('/settings/billing')).toBe(false)
    expect(phonePlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1')).toBe('ios')
    expect(phonePlatform('Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/130 Mobile')).toBe('android')
    expect(phonePlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15')).toBe(null)
  })

  it('both apps claim both Beddilo domains, so links keep opening the app across the domain move', () => {
    for (const domain of ['gh-hostels.com', 'beddilo.com']) {
      for (const host of [domain, `www.${domain}`, `*.${domain}`]) {
        expect(manifest).toContain(`android:host="${host}"`)
        expect(entitlements).toContain(`<string>applinks:${host}</string>`)
      }
      expect(entitlements).toContain(`<string>applinks:app.${domain}</string>`)
      expect(capacitorConfig).toContain(`'*.${domain}'`)
    }
  })

  it('serves the app-link files ahead of every other middleware rule', () => {
    expect(isAppLinkFile('/.well-known/apple-app-site-association')).toBe(true)
    expect(isAppLinkFile('/.well-known/assetlinks.json')).toBe(true)
    expect(isAppLinkFile('/.well-known/beddilo-domain')).toBe(false)
    const middleware = readFileSync(join(__dirname, '../../middleware.ts'), 'utf8')
    expect(middleware.indexOf('isAppLinkFile(pathname)')).toBeGreaterThan(-1)
    expect(middleware.indexOf('isAppLinkFile(pathname)')).toBeLessThan(middleware.indexOf('legacyRedirectUrl(hostname'))
  })
})
