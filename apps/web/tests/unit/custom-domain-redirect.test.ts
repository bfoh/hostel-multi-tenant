/**
 * After signing in on the platform's root domain, an owner is sent to their
 * property's own address: its custom domain only when that domain really
 * opens the property on Beddilo, otherwise its {slug} subdomain.
 *
 * Found on 2026-12-17: AMP Lodge had admin.amplodge.org saved as its domain.
 * DNS pointed at Vercel but the domain was never attached to the project, so
 * there was no certificate, and every login ended on "This site can't be
 * reached" (ERR_CONNECTION_CLOSED).
 */
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { customDomainServes, forgetDomainChecks } from '@/lib/domains/serves'

const TENANT = 'a0000000-0000-4000-8000-00000000000a'
const OWNER = 'u0000000-0000-4000-8000-0000000000a1'
const SLUG = 'amp-lodge'
const DOMAIN = 'admin.amplodge.test'
let domainAnswers: 'own' | 'other' | 'down' = 'down'
let domainCalls = 0

const CLAIMS = { tenant_id: TENANT, tenant_slug: SLUG, tenant_name: 'AMP Lodge', tenant_role: 'owner', portal_role: 'admin', tenant_domain: DOMAIN }

vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: { id: OWNER, user_metadata: {} } } }),
      getSession: async () => ({ data: { session: { access_token: `x.${Buffer.from(JSON.stringify(CLAIMS)).toString('base64')}.y` } } }),
    },
  }),
}))
vi.mock('@/lib/tenant/resolve', () => ({
  resolveTenant: async () => null,
  resolveTenantBySlug: async () => null,
  getRedis: () => null,
}))

function stub(input: string | URL | Request) {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url)
  if (url.hostname === DOMAIN) {
    domainCalls++
    if (domainAnswers === 'down') throw new TypeError('fetch failed')
    return Response.json({ slug: domainAnswers === 'own' ? SLUG : 'someone-else' })
  }
  const table = url.pathname.replace('/rest/v1/', '')
  if (table === 'tenants') return Response.json([{ status: 'active', business_type: 'hotel', custom_domain: DOMAIN }])
  if (table === 'tenant_members') {
    return Response.json([{ role: 'owner', tenants: { id: TENANT, slug: SLUG, name: 'AMP Lodge', plan: 'growth', is_active: true, status: 'active', business_type: 'hotel', custom_domain: DOMAIN } }])
  }
  return Response.json([])
}

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://db.beddilo.test')
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service')
  vi.stubEnv('NEXT_PUBLIC_APP_DOMAIN', 'beddilo.test')
  vi.stubEnv('APP_DOMAIN', 'beddilo.test')
  vi.stubGlobal('fetch', vi.fn(async (input: string | URL | Request) => stub(input)))
  forgetDomainChecks()
  domainCalls = 0
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

async function signInLands(path = '/dashboard') {
  const { middleware } = await import('@/middleware')
  const res = await middleware(new NextRequest(`https://beddilo.test${path}`, { headers: { host: 'beddilo.test' } }))
  return { status: res.status, location: res.headers.get('location') }
}

describe('where an owner lands after signing in', () => {
  it('their custom domain, when it opens their property here', async () => {
    domainAnswers = 'own'
    expect(await signInLands()).toEqual({ status: 307, location: `https://${DOMAIN}/dashboard` })
  })

  it('their subdomain, when the domain doesn’t answer (no DNS or certificate)', async () => {
    domainAnswers = 'down'
    expect(await signInLands()).toEqual({ status: 307, location: `https://${SLUG}.beddilo.test/dashboard` })
  })

  it('their subdomain, when the domain opens something else', async () => {
    domainAnswers = 'other'
    expect(await signInLands()).toEqual({ status: 307, location: `https://${SLUG}.beddilo.test/dashboard` })
  })
})

describe('customDomainServes', () => {
  const answer = (body: unknown, status = 200) => vi.fn(async () => Response.json(body, { status })) as unknown as typeof fetch

  it('is true only for the property’s own slug', async () => {
    expect(await customDomainServes('a.test', SLUG, { fetchImpl: answer({ slug: SLUG }) })).toBe(true)
    expect(await customDomainServes('b.test', SLUG, { fetchImpl: answer({ slug: null }) })).toBe(false)
    expect(await customDomainServes('c.test', SLUG, { fetchImpl: answer({ slug: SLUG }, 404) })).toBe(false)
  })

  it('remembers a failure for 2 minutes and a success for 10', async () => {
    const down = vi.fn(async () => { throw new TypeError('fetch failed') }) as unknown as typeof fetch
    const now = Date.UTC(2027, 0, 1)
    expect(await customDomainServes('d.test', SLUG, { fetchImpl: down, now })).toBe(false)
    const up = answer({ slug: SLUG })
    expect(await customDomainServes('d.test', SLUG, { fetchImpl: up, now: now + 60_000 })).toBe(false)
    expect(up).not.toHaveBeenCalled()
    expect(await customDomainServes('d.test', SLUG, { fetchImpl: up, now: now + 121_000 })).toBe(true)
    const later = answer({ slug: 'x' })
    expect(await customDomainServes('d.test', SLUG, { fetchImpl: later, now: now + 121_000 + 599_000 })).toBe(true)
    expect(later).not.toHaveBeenCalled()
  })

  it('checks the domain once, not on every page', async () => {
    domainAnswers = 'down'
    await signInLands('/dashboard')
    await signInLands('/bookings')
    expect(domainCalls).toBe(1)
  })
})
