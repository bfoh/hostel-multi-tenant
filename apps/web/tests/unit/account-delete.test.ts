/**
 * POST /api/account/delete: only for the signed-in person, only with the
 * typed confirmation; records the request, signs out everywhere, blocks
 * sign-in, deactivates memberships and removes push devices. Nothing is
 * touched when the request can't be recorded.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

let user: { id: string; email: string } | null = null
let insertError: unknown = null
const calls: string[] = []

function q(table: string, result: unknown = { data: [], error: null }) {
  const c: any = {}
  for (const m of ['select', 'eq', 'limit']) c[m] = () => c
  c.then = (res: any, rej: any) => Promise.resolve(result).then(res, rej)
  c.insert = (row: any) => { calls.push(`insert:${table}:${row.roles.join(',')}`); return Promise.resolve({ error: insertError }) }
  c.update = (v: any) => { calls.push(`update:${table}:${JSON.stringify(v)}`); return c }
  c.delete = () => { calls.push(`delete:${table}`); return c }
  return c
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user } }),
      signOut: async (o: any) => { calls.push(`signOut:${o.scope}`); return { error: null } },
    },
  }),
}))
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (t: string) =>
      t === 'tenant_members' ? q(t, { data: [{ role: 'owner' }], error: null })
      : t === 'occupants' ? q(t, { data: [], error: null })
      : q(t),
    auth: { admin: { updateUserById: async (id: string, v: any) => { calls.push(`ban:${id}:${v.ban_duration}`); return { error: null } } } },
  }),
}))
vi.mock('@/lib/email', () => ({ sendEmail: async () => { calls.push('email'); return { ok: true } } }))

const post = (body: unknown) =>
  new NextRequest('https://app.gh-hostels.com/api/account/delete', { method: 'POST', body: JSON.stringify(body) })

describe('account deletion API', () => {
  beforeEach(() => { calls.length = 0; user = { id: 'u1', email: 'a@b.c' }; insertError = null })

  it('refuses when signed out', async () => {
    user = null
    const { POST } = await import('@/app/api/account/delete/route')
    expect((await POST(post({ confirm: 'DELETE' }))).status).toBe(401)
    expect(calls).toEqual([])
  })

  it('refuses without the typed confirmation', async () => {
    const { POST } = await import('@/app/api/account/delete/route')
    expect((await POST(post({ confirm: 'yes' }))).status).toBe(400)
    expect(calls).toEqual([])
  })

  it('records, signs out everywhere, blocks sign-in and cleans up', async () => {
    const { POST } = await import('@/app/api/account/delete/route')
    const res = await POST(post({ confirm: 'DELETE', reason: 'moving out' }))
    expect(res.status).toBe(200)
    expect(calls[0]).toBe('insert:account_deletion_requests:owner')
    expect(calls).toContain('signOut:global')
    expect(calls).toContain('update:tenant_members:{"is_active":false}')
    expect(calls).toContain('delete:device_push_tokens')
    expect(calls).toContain('delete:push_subscriptions')
    expect(calls).toContain('ban:u1:876000h')
    expect(calls.indexOf('signOut:global')).toBeLessThan(calls.indexOf('ban:u1:876000h'))
  })

  it('changes nothing if the request cannot be recorded', async () => {
    insertError = { message: 'db down' }
    const { POST } = await import('@/app/api/account/delete/route')
    expect((await POST(post({ confirm: 'DELETE' }))).status).toBe(500)
    expect(calls).toEqual(['insert:account_deletion_requests:owner'])
  })
})

describe('in-app user agent', () => {
  it('recognises the Beddilo app only', async () => {
    vi.doMock('next/headers', () => ({ headers: async () => new Headers() }))
    const { isInAppUserAgent } = await import('@/lib/native/in-app')
    expect(isInAppUserAgent('Mozilla/5.0 (Linux; Android 16) Mobile Safari/537.36 BeddiloApp/1.0')).toBe(true)
    expect(isInAppUserAgent('Mozilla/5.0 (iPhone) Mobile/15E148')).toBe(false)
    expect(isInAppUserAgent(null)).toBe(false)
  })
})
