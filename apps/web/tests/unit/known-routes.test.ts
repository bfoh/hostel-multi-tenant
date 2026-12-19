/**
 * Middleware asks signed-out visitors to sign in only on addresses that can
 * be pages (lib/known-routes.ts) and lets everything else 404. The list must
 * hold every top-level route, or a real page would 404 for signed-out
 * visitors instead of asking them to sign in.
 */
import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { isKnownRoute, KNOWN_TOP_SEGMENTS } from '@/lib/known-routes'

const ROOT = join(__dirname, '..', '..')

function topSegments(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    if (!statSync(path).isDirectory()) return []
    if (entry.startsWith('(') && entry.endsWith(')')) return topSegments(path)
    if (entry.startsWith('_') || entry.startsWith('@')) return []
    return [entry]
  })
}

describe('known top-level routes', () => {
  it('include every top-level folder of app/, through route groups', () => {
    const missing = topSegments(join(ROOT, 'app')).filter((s) => !KNOWN_TOP_SEGMENTS.has(s))
    expect(missing).toEqual([])
  })

  it('include every folder in public/', () => {
    const folders = readdirSync(join(ROOT, 'public')).filter((e) => statSync(join(ROOT, 'public', e)).isDirectory())
    expect(folders.filter((s) => !KNOWN_TOP_SEGMENTS.has(s))).toEqual([])
  })

  it('treat pages and files as known, made-up addresses as not', () => {
    expect(isKnownRoute('/')).toBe(true)
    expect(isKnownRoute('/settings/billing')).toBe(true)
    expect(isKnownRoute('/hostels/winneba')).toBe(true)
    expect(isKnownRoute('/favicon.ico')).toBe(true)
    expect(isKnownRoute('/this-does-not-exist-xyz')).toBe(false)
    expect(isKnownRoute('/wp-admin/setup.php')).toBe(false)
  })
})

describe('one address for the marketplace', async () => {
  const { marketplaceApexUrl } = await import('@/lib/tenant/host-classification')
  const go = (host: string, path: string, search = '') => marketplaceApexUrl(host, path, search, 'gh-hostels.com', '')

  it('moves www and the vertical roots to the apex, page for page', () => {
    expect(go('www.gh-hostels.com', '/')).toBe('https://gh-hostels.com/')
    expect(go('www.gh-hostels.com', '/listing/amp-lodge', '?x=1')).toBe('https://gh-hostels.com/listing/amp-lodge?x=1')
    expect(go('hotels.gh-hostels.com', '/')).toBe('https://gh-hostels.com/hotels')
    expect(go('hostels.gh-hostels.com', '/browse', '?where=legon')).toBe('https://gh-hostels.com/browse?where=legon')
  })

  it('leaves sign-in, the dashboard, the apex and property sites alone', () => {
    expect(go('hostels.gh-hostels.com', '/login')).toBeNull()
    expect(go('www.gh-hostels.com', '/dashboard')).toBeNull()
    expect(go('www.gh-hostels.com', '/api/public/x')).toBeNull()
    expect(go('gh-hostels.com', '/hostels')).toBeNull()
    expect(go('amp-lodge.gh-hostels.com', '/book')).toBeNull()
    expect(go('app.gh-hostels.com', '/listing/x')).toBeNull()
  })

  it('goes straight to the new apex from an old domain after a move', () => {
    expect(marketplaceApexUrl('hotels.gh-hostels.com', '/', '', 'beddilo.com', 'gh-hostels.com')).toBe('https://beddilo.com/hotels')
  })
})
