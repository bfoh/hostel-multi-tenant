/**
 * A property's staff and guest lists must never reach someone else's login.
 * Both link existing accounts by email and set a new password: without these
 * checks any team member could reset the password of another property's
 * owner, a guest or a platform admin, and have it sent to an address they
 * chose. Supabase, email and next/headers are mocked.
 */
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const TENANT = 'a0000000-0000-4000-8000-00000000000a'
const OTHER = 'b0000000-0000-4000-8000-00000000000b'
const CALLER = 'u-caller'
const TARGET = 'u-target'

let callerRole: string | null = 'manager'
let targetMemberships: { tenant_id: string; role: string }[] = []
let targetStays: { tenant_id: string }[] = []
let targetPlatform: { user_id: string }[] = []
let lookupError: { message: string } | null = null
let profile: any = null
let guest: any = null
let loginEmail = 'ama@example.com'
let loginTenant: string | null = TENANT
let emailExists = false
let emailOk = true
const passwordResets: string[] = []
const sent: string[] = []
const writes: string[] = []

vi.mock('next/headers', () => ({
  headers: async () => ({ get: (k: string) => (k === 'x-tenant-id' ? TENANT : null) }),
  cookies: async () => ({ get: () => undefined }),
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: CALLER } } }) } }),
}))
vi.mock('@/lib/email', () => ({
  staffCredentialsHtml: () => '<p></p>',
  portalCredentialsHtml: () => '<p></p>',
  sendEmail: async (m: any) => { sent.push(m.to); return emailOk ? { ok: true } : { ok: false, error: 'down' } },
}))

function query(table: string) {
  const eq: Record<string, unknown> = {}
  const rows = (): any[] => {
    if (table === 'tenant_members') {
      if (eq.user_id === CALLER) return callerRole ? [{ role: callerRole, is_active: true }] : []
      if (eq.user_id === TARGET) {
        return targetMemberships.filter((m) => !eq.tenant_id || m.tenant_id === eq.tenant_id).map((m) => ({ id: 'm1', ...m }))
      }
      return [{ id: 'm1' }]
    }
    if (table === 'occupants') return eq.id ? [guest] : targetStays
    if (table === 'platform_admins') return targetPlatform
    if (table === 'staff_profiles') return profile ? [profile] : []
    return [{ id: TENANT, name: 'Own Hostel', slug: 'own' }]
  }
  const b: any = {
    eq: (k: string, v: unknown) => { eq[k] = v; return b },
    select: () => b, limit: () => b, order: () => b,
    maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
    single: async () => ({ data: rows()[0] ?? { id: 'new' }, error: null }),
    then: (res: any, rej: any) =>
      Promise.resolve(lookupError ? { data: null, error: lookupError } : { data: rows(), error: null }).then(res, rej),
  }
  for (const op of ['insert', 'update', 'upsert', 'delete']) b[op] = () => { writes.push(`${op}:${table}`); return b }
  return b
}
const client = {
  from: query,
  auth: { admin: {
    createUser: async () => emailExists
      ? { data: null, error: { message: 'already been registered' } }
      : { data: { user: { id: TARGET } }, error: null },
    listUsers: async () => ({ data: { users: [{ id: TARGET, email: 'ama@example.com' }] } }),
    getUserById: async () => ({ data: { user: { id: TARGET, email: loginEmail, user_metadata: { tenant_id: loginTenant } } } }),
    updateUserById: async (id: string) => { passwordResets.push(id); return { error: null } },
    signOut: async () => ({}),
  } },
}
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => client }))
vi.mock('@/lib/supabase/tenant-admin', () => ({ createTenantAdminClientFromHeaders: async () => client }))

const params = { params: Promise.resolve({ id: 's1' }) }
const req = (method: string, body?: unknown) =>
  new NextRequest('https://own.beddilo.test/api/staff', { method, body: body ? JSON.stringify(body) : undefined })
const invite = async () => (await import('@/app/api/staff/[id]/invite/route')).POST(req('POST'), params)
const guestAccess = async () =>
  (await import('@/app/api/occupants/[id]/send-credentials/route')).POST(req('POST'), { params: Promise.resolve({ id: 'o1' }) })
const addStaff = async () => (await import('@/app/api/staff/route')).POST(
  req('POST', { email: 'ama@example.com', role: 'receptionist', first_name: 'Ama', last_name: 'B' }))

beforeEach(() => {
  callerRole = 'manager'
  targetMemberships = [{ tenant_id: TENANT, role: 'receptionist' }]
  targetStays = []
  targetPlatform = []
  lookupError = null
  profile = { id: 's1', first_name: 'Ama', last_name: 'B', email: 'ama@example.com', member_id: 'm1', member: { user_id: TARGET, role: 'receptionist' } }
  guest = { id: 'o1', first_name: 'Ama', last_name: 'B', email: 'ama@example.com', user_id: TARGET }
  loginEmail = 'ama@example.com'
  loginTenant = TENANT
  emailExists = false
  emailOk = true
  passwordResets.length = 0
  sent.length = 0
  writes.length = 0
})

describe('POST /api/staff/[id]/invite', () => {
  it("resets and emails this property's own staff", async () => {
    expect((await invite()).status).toBe(200)
    expect(passwordResets).toEqual([TARGET])
    expect(sent).toEqual(['ama@example.com'])
  })

  it.each(['receptionist', 'housekeeper', 'accountant', 'security', null])('refuses a caller who is %s', async (r) => {
    callerRole = r
    expect((await invite()).status).toBe(403)
    expect(passwordResets).toEqual([])
  })

  it.each([
    ["another property's owner", () => { targetMemberships.push({ tenant_id: OTHER, role: 'owner' }) }],
    ["another property's staff", () => { targetMemberships.push({ tenant_id: OTHER, role: 'receptionist' }) }],
    ['an owner of this property', () => { targetMemberships = [{ tenant_id: TENANT, role: 'owner' }] }],
    ['a guest', () => { targetStays = [{ tenant_id: TENANT }] }],
    ['a platform admin', () => { targetPlatform = [{ user_id: TARGET }] }],
    ['someone whose links could not be checked', () => { lookupError = { message: 'down' } }],
  ])('never resets the login of %s', async (_who, arrange) => {
    arrange()
    expect((await invite()).status).toBe(409)
    expect(passwordResets).toEqual([])
    expect(sent).toEqual([])
  })

  it("never sends a password to an address that isn't the login's own", async () => {
    profile.email = 'attacker@example.com'
    expect((await invite()).status).toBe(409)
    expect(passwordResets).toEqual([])
    expect(sent).toEqual([])
  })

  it('shows the password on screen only for a login this property created', async () => {
    emailOk = false
    expect((await (await invite()).json()).error).toContain('Temporary password')
    loginTenant = null
    expect((await (await invite()).json()).error).not.toContain('Temporary password')
  })
})

describe('staff list changes', () => {
  it.each(['receptionist', 'housekeeper', 'accountant', 'security'])('refuses a %s', async (r) => {
    callerRole = r
    const route = await import('@/app/api/staff/[id]/route')
    expect((await addStaff()).status).toBe(403)
    expect((await route.PATCH(req('PATCH', { email: 'x@example.com' }), params)).status).toBe(403)
    expect((await route.DELETE(req('DELETE'), params)).status).toBe(403)
    expect(writes).toEqual([])
  })

  it("won't turn an owner into staff", async () => {
    emailExists = true
    targetMemberships = [{ tenant_id: TENANT, role: 'owner' }]
    expect((await addStaff()).status).toBe(409)
    expect(writes).toEqual([])
  })

  it("won't remove an owner", async () => {
    profile.member.role = 'owner'
    expect((await (await import('@/app/api/staff/[id]/route')).DELETE(req('DELETE'), params)).status).toBe(403)
    expect(writes).toEqual([])
  })

  it('still lets a manager add staff', async () => {
    targetMemberships = []
    expect((await addStaff()).status).toBe(201)
  })
})

describe('POST /api/occupants/[id]/send-credentials', () => {
  beforeEach(() => {
    callerRole = 'receptionist'
    targetMemberships = []
    targetStays = [{ tenant_id: TENANT }]
  })

  it("resets and emails this property's own guest, for any team member", async () => {
    expect((await guestAccess()).status).toBe(200)
    expect(passwordResets).toEqual([TARGET])
    expect(sent).toEqual(['ama@example.com'])
  })

  it('finishes an earlier attempt that never linked the account', async () => {
    guest.user_id = null
    targetStays = []
    expect((await guestAccess()).status).toBe(200)
  })

  it.each([
    ['an owner listed as a guest', () => { guest.user_id = null; targetStays = []; targetMemberships = [{ tenant_id: OTHER, role: 'owner' }] }],
    ["this property's staff", () => { targetMemberships = [{ tenant_id: TENANT, role: 'manager' }] }],
    ["another property's guest", () => { targetStays = [{ tenant_id: OTHER }] }],
    ['a platform admin', () => { targetPlatform = [{ user_id: TARGET }] }],
    ['someone who signed up themselves', () => { guest.user_id = null; targetStays = []; loginTenant = null }],
    ['someone whose links could not be checked', () => { lookupError = { message: 'down' } }],
  ])('never resets the login of %s', async (_who, arrange) => {
    arrange()
    expect((await guestAccess()).status).toBe(409)
    expect(passwordResets).toEqual([])
    expect(sent).toEqual([])
  })

  it("never sends a password to an address that isn't the login's own", async () => {
    guest.email = 'attacker@example.com'
    expect((await guestAccess()).status).toBe(409)
    expect(passwordResets).toEqual([])
  })
})
