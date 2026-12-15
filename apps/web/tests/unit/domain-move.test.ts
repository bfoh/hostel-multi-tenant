/**
 * Moving the platform to a new domain (gh-hostels.com → beddilo.com) with
 * APP_DOMAIN set to the new one and NEXT_PUBLIC_LEGACY_APP_DOMAINS to the
 * old one. Old addresses must keep resolving as before, browsers must be
 * sent to the same page on the new domain, and the mobile app (locked to
 * app.gh-hostels.com) and /api (payment callbacks, webhooks) must not move.
 */
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  classifyHost,
  currentPlatformHost,
  legacyRedirectUrl,
  legacyRootDomains,
} from '@/lib/tenant/host-classification'

const NEW = 'beddilo.com'
const OLD = 'gh-hostels.com'

describe('classifying hosts on the old domain', () => {
  it.each([
    ['gh-hostels.com', 'beddilo.com'],
    ['www.gh-hostels.com', 'www.beddilo.com'],
    ['hostels.gh-hostels.com', 'hostels.beddilo.com'],
    ['unity.hostels.gh-hostels.com', 'unity.hostels.beddilo.com'],
    ['abrempong.gh-hostels.com', 'abrempong.beddilo.com'],
    ['app.gh-hostels.com', 'app.beddilo.com'],
  ])('%s is treated as %s', (from, to) => {
    expect(currentPlatformHost(from, NEW, [OLD])).toBe(to)
  })

  it.each(['unityhostel.com', 'gh-hostels.com.evil.example', 'notgh-hostels.com', 'beddilo.com'])(
    'leaves %s alone',
    (host) => {
      expect(currentPlatformHost(host, NEW, [OLD])).toBe(host)
    },
  )

  it('keeps the old mobile host as the fixed app host, so installed apps keep working', () => {
    const c = classifyHost('app.gh-hostels.com', NEW, OLD)
    expect(c).toMatchObject({ isFixedAppHost: true, isLegacyHost: true, isApexDomain: false })
  })

  it('classifies the old apex as the marketplace apex', () => {
    expect(classifyHost('gh-hostels.com', NEW, OLD)).toMatchObject({ isApexDomain: true, isLegacyHost: true })
  })

  it('classifies an old vertical root as that vertical', () => {
    expect(classifyHost('hotels.gh-hostels.com', NEW, OLD)).toMatchObject({ businessType: 'hotel', isRedirectableRootDomain: true })
  })

  it('changes nothing when no old domain is set', () => {
    expect(classifyHost('gh-hostels.com', OLD, undefined)).toMatchObject({ isApexDomain: true, isLegacyHost: false, platformHost: OLD })
    expect(classifyHost('gh-hostels.com', NEW, undefined)).toMatchObject({ isApexDomain: false, isLegacyHost: false })
  })

  it('cleans the setting and never treats the current domain as old', () => {
    expect(legacyRootDomains(' https://gh-hostels.com/ , beddilo.com,, app.old.example ', NEW)).toEqual(['gh-hostels.com', 'old.example'])
  })
})

describe('redirecting browsers from the old domain', () => {
  it.each([
    ['gh-hostels.com', '/', '', 'https://beddilo.com/'],
    ['www.gh-hostels.com', '/browse', '?type=hotel&city=Accra', 'https://www.beddilo.com/browse?type=hotel&city=Accra'],
    ['gh-hostels.com', '/listing/unity-hall', '', 'https://beddilo.com/listing/unity-hall'],
    ['unity.hostels.gh-hostels.com', '/book', '?room=abc', 'https://unity.hostels.beddilo.com/book?room=abc'],
    ['abrempong.gh-hostels.com', '/dashboard', '', 'https://abrempong.beddilo.com/dashboard'],
    ['gh-hostels.com', '/auth/callback', '?code=xyz', 'https://beddilo.com/auth/callback?code=xyz'],
  ])('%s%s%s → %s', (host, path, search, target) => {
    expect(legacyRedirectUrl(host, path, search, NEW, OLD)).toBe(target)
  })

  it('never moves the mobile app host', () => {
    expect(legacyRedirectUrl('app.gh-hostels.com', '/owner-mobile', '', NEW, OLD)).toBeNull()
  })

  it.each(['/api/payments/paystack/webhook', '/api/public/unity/pay/callback', '/api/mobile/role', '/api'])(
    'never moves %s, which outside services call at the old address',
    (path) => {
      expect(legacyRedirectUrl('unity.hostels.gh-hostels.com', path, '', NEW, OLD)).toBeNull()
    },
  )

  it('does not treat /apiary as /api', () => {
    expect(legacyRedirectUrl('gh-hostels.com', '/apiary', '', NEW, OLD)).toBe('https://beddilo.com/apiary')
  })

  it.each(['beddilo.com', 'unityhostel.com', 'localhost:3000'])('leaves %s alone', (host) => {
    expect(legacyRedirectUrl(host, '/', '', NEW, OLD)).toBeNull()
  })

  it('does nothing when no old domain is set', () => {
    expect(legacyRedirectUrl('gh-hostels.com', '/', '', NEW, undefined)).toBeNull()
  })
})

describe('middleware during a move', () => {
  const saved = { ...process.env }

  beforeEach(() => {
    process.env.APP_DOMAIN = NEW
    process.env.NEXT_PUBLIC_APP_DOMAIN = NEW
    process.env.NEXT_PUBLIC_LEGACY_APP_DOMAINS = OLD
  })

  afterEach(() => {
    process.env = { ...saved }
  })

  it('answers an old address with a permanent redirect before anything else runs', async () => {
    const { middleware } = await import('@/middleware')
    const res = await middleware(new NextRequest('https://gh-hostels.com/browse?type=apartment', {
      headers: { host: 'gh-hostels.com' },
    }))
    expect(res.status).toBe(308)
    expect(res.headers.get('location')).toBe('https://beddilo.com/browse?type=apartment')
  })
})

describe('tenant lookup during a move', () => {
  const saved = { ...process.env }
  let requested: string[] = []

  beforeEach(() => {
    vi.resetModules()
    process.env.APP_DOMAIN = NEW
    process.env.NEXT_PUBLIC_LEGACY_APP_DOMAINS = OLD
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://db.example'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service'
    delete process.env.UPSTASH_REDIS_REST_URL
    requested = []
    vi.stubGlobal('fetch', async (url: string) => {
      requested.push(decodeURIComponent(String(url)))
      return new Response(JSON.stringify([]), { status: 200, headers: { 'content-type': 'application/json' } })
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    process.env = { ...saved }
  })

  it('looks an old property subdomain up by its slug, as on the new domain', async () => {
    const { resolveTenant } = await import('@/lib/tenant/resolve')
    await resolveTenant('unity.hostels.gh-hostels.com')
    expect(requested).toHaveLength(1)
    expect(requested[0]).toContain('slug=eq.unity')
    expect(requested[0]).not.toContain('custom_domain=eq')
  })

  it.each(['gh-hostels.com', 'app.gh-hostels.com', 'hostels.gh-hostels.com'])(
    'treats %s as a platform host with no property',
    async (host) => {
      const { resolveTenant } = await import('@/lib/tenant/resolve')
      expect(await resolveTenant(host)).toBeNull()
      expect(requested).toEqual([])
    },
  )

  it('still looks custom domains up as custom domains', async () => {
    const { resolveTenant } = await import('@/lib/tenant/resolve')
    await resolveTenant('unityhostel.com')
    expect(requested[0]).toContain('custom_domain=eq.unityhostel.com')
  })
})
