/**
 * An endpoint's signing secret: shown to the property's owners and managers
 * (so their system can check X-Beddilo-Signature), only for their own
 * endpoints, and never cached.
 */
import { NextRequest, NextResponse } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

const TENANT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const OTHER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const ENDPOINT = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'
let tenantHeader: string | null = TENANT
let role: 'owner' | 'manager' | 'staff' = 'owner'
const filters: Array<[string, unknown]> = []

vi.mock('next/headers', () => ({
  headers: async () => ({ get: (k: string) => (k === 'x-tenant-id' ? tenantHeader : null) }),
}))
vi.mock('@/lib/auth/tenant-role', () => ({
  requireTenantRole: async (_t: string, allowed: readonly string[]) =>
    allowed.includes(role) ? role : NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
}))
vi.mock('@/lib/supabase/tenant-admin', () => ({
  createTenantAdminClientFromHeaders: async () => ({
    from: () => {
      const c: any = {
        select: () => c,
        eq: (col: string, v: unknown) => { filters.push([col, v]); return c },
        maybeSingle: async () => {
          const id = filters.find(([k]) => k === 'id')?.[1]
          const tenant = filters.find(([k]) => k === 'tenant_id')?.[1]
          return { data: id === ENDPOINT && tenant === TENANT ? { secret: 's3cr3t' } : null, error: null }
        },
      }
      return c
    },
  }),
}))

const { GET } = await import('@/app/api/webhooks/[id]/secret/route')
const ask = (id = ENDPOINT) => GET(new NextRequest(`https://x.test/api/webhooks/${id}/secret`), { params: Promise.resolve({ id }) })

afterEach(() => { tenantHeader = TENANT; role = 'owner'; filters.length = 0 })

describe('GET /api/webhooks/{id}/secret', () => {
  it('gives an owner the secret, uncached', async () => {
    const res = await ask()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ secret: 's3cr3t' })
    expect(res.headers.get('cache-control')).toBe('no-store')
  })

  it('gives a manager the secret too', async () => {
    role = 'manager'
    expect((await ask()).status).toBe(200)
  })

  it('refuses other staff', async () => {
    role = 'staff'
    expect((await ask()).status).toBe(403)
  })

  it('looks only at the signed-in property’s endpoints', async () => {
    tenantHeader = OTHER
    expect((await ask()).status).toBe(404)
    expect(filters).toContainEqual(['tenant_id', OTHER])
  })

  it('needs a property', async () => {
    tenantHeader = null
    expect((await ask()).status).toBe(401)
  })
})
