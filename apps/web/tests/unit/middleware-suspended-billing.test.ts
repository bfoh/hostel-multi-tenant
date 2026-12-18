/**
 * What an inactive property can still open, run against the real middleware
 * with auth, the tenant resolver and Supabase REST stubbed out.
 *
 * - suspended: everything shows /suspended except sign-in pages and billing,
 *   so the owner can pay (paying reactivates the property);
 * - trial_expired: not locked out at all, it gets the minimal dashboard
 *   (is_active is false for it, so the lockout used to catch it first);
 * - cancelled: fully locked out.
 */
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Status = 'suspended' | 'trial_expired' | 'cancelled'
const TENANTS: Record<string, { id: string; slug: string; status: Status }> = {
  'paused.beddilo.test':  { id: 'a0000000-0000-4000-8000-00000000000a', slug: 'paused', status: 'suspended' },
  'lapsed.beddilo.test':  { id: 'b0000000-0000-4000-8000-00000000000b', slug: 'lapsed', status: 'trial_expired' },
  'closed.beddilo.test':  { id: 'c0000000-0000-4000-8000-00000000000c', slug: 'closed', status: 'cancelled' },
}
const OWNER_ID = 'u0000000-0000-4000-8000-0000000000a1'
let host = ''
let signedIn = false

const tenantRecord = (h: string) => {
  const t = TENANTS[h]
  return t && {
    id: t.id, slug: t.slug, name: t.slug, domain: null, plan: 'growth' as const,
    isActive: false, status: t.status, businessType: 'hostel' as const,
    branding: { primaryColor: null, logoUrl: null, faviconUrl: null },
  }
}

vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: signedIn ? { id: OWNER_ID, user_metadata: {} } : null } }),
      getSession: async () => {
        const t = TENANTS[host]
        const claims = { tenant_id: t.id, tenant_slug: t.slug, tenant_name: t.slug, tenant_role: 'owner', portal_role: 'admin' }
        return { data: { session: signedIn ? { access_token: `x.${Buffer.from(JSON.stringify(claims)).toString('base64')}.y` } : null } }
      },
    },
  }),
}))

vi.mock('@/lib/tenant/resolve', () => ({
  resolveTenant: async (h: string) => tenantRecord(h.split(':')[0]) ?? null,
  resolveTenantBySlug: async (slug: string) => {
    const h = Object.keys(TENANTS).find((k) => TENANTS[k].slug === slug)
    return h ? tenantRecord(h) : null
  },
}))

function restStub(input: string | URL | Request) {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url)
  const table = url.pathname.replace('/rest/v1/', '')
  const t = TENANTS[host]
  if (table === 'tenants') return Response.json([{ status: t.status, business_type: 'hostel' }])
  if (table === 'tenant_members') {
    return Response.json([{ user_id: OWNER_ID, tenant_id: t.id, role: 'owner', is_active: true }])
  }
  return Response.json([])
}

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://db.beddilo.test')
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service')
  vi.stubEnv('NEXT_PUBLIC_APP_DOMAIN', 'beddilo.test')
  vi.stubEnv('APP_DOMAIN', 'beddilo.test')
  vi.stubGlobal('fetch', vi.fn(async (input: string | URL | Request) => restStub(input)))
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

async function hit(h: string, path: string, asOwner = true) {
  host = h
  signedIn = asOwner
  const { middleware } = await import('@/middleware')
  const res = await middleware(new NextRequest(`https://${h}${path}`, { headers: new Headers({ host: h }) }))
  const rewrite = res.headers.get('x-middleware-rewrite')
  return {
    suspendedPage: !!rewrite && new URL(rewrite).pathname === '/suspended',
    location: res.headers.get('location')?.replace(/^https?:\/\/[^/]+/, '') ?? null,
  }
}

describe('a suspended property', () => {
  it.each(['/dashboard', '/bookings', '/book', '/settings/listing'])('shows /suspended on %s', async (path) => {
    expect((await hit('paused.beddilo.test', path)).suspendedPage).toBe(true)
  })

  it('lets the owner open billing to pay', async () => {
    expect((await hit('paused.beddilo.test', '/settings/billing')).suspendedPage).toBe(false)
  })

  it.each(['/login', '/forgot-password', '/auth/set-password'])('lets the owner reach %s to sign in', async (path) => {
    expect((await hit('paused.beddilo.test', path, false)).suspendedPage).toBe(false)
  })
})

describe('a property whose trial has ended', () => {
  it('is not locked out: it reaches its minimal dashboard and billing', async () => {
    expect((await hit('lapsed.beddilo.test', '/dashboard')).suspendedPage).toBe(false)
    expect((await hit('lapsed.beddilo.test', '/settings/billing')).suspendedPage).toBe(false)
  })

  it('is still sent back to the dashboard from full management pages', async () => {
    const r = await hit('lapsed.beddilo.test', '/staff')
    expect(r.suspendedPage).toBe(false)
    expect(r.location).toBe('/dashboard')
  })
})

describe('a cancelled property', () => {
  it.each(['/dashboard', '/settings/billing', '/login'])('shows /suspended on %s', async (path) => {
    expect((await hit('closed.beddilo.test', path)).suspendedPage).toBe(true)
  })
})
