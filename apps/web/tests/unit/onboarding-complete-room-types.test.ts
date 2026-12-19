/**
 * /api/onboarding/complete with several room types: each type's rooms are
 * created in one go ("12 rooms starting at 101"), clashing numbers are
 * refused before anything is written, the property is only marked as set
 * up after its rooms exist, and a failed room insert undoes what was made.
 * Supabase, next/headers and email are mocked: no network, no real accounts.
 */
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const TENANT = 'a0000000-0000-4000-8000-00000000000a'
const USER = 'u0000000-0000-4000-8000-0000000000c1'

let log: { table: string; op: string; payload?: unknown }[] = []
let failRoomsOnCall = 0
let roomInsertCalls = 0
let catId = 0

vi.mock('next/headers', () => ({
  headers: async () => ({ get: () => null }),
  cookies: async () => ({ get: () => undefined }),
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: USER, user_metadata: {} } } }) } }),
}))
vi.mock('@/lib/email', () => ({ sendEmail: vi.fn(async () => undefined), newTenantLeadHtml: () => '' }))
vi.mock('@/lib/tenant/resolve', () => ({ invalidateTenantCache: vi.fn(async () => undefined) }))
vi.mock('@/lib/rate-limit', () => ({ onboardingLimiter: {}, enforceRateLimit: async () => null }))

function query(table: string) {
  let op = 'select'
  let payload: unknown
  const result = () => {
    if (table === 'tenant_members') return { data: { tenant_id: TENANT, role: 'owner' }, error: null }
    if (table === 'tenants' && op === 'select') return { data: { slug: 'own', custom_domain: null, business_type: 'hostel' }, error: null }
    if (table === 'room_categories' && op === 'insert') return { data: { id: `cat-${++catId}` }, error: null }
    if (table === 'rooms' && op === 'insert') {
      roomInsertCalls++
      if (roomInsertCalls === failRoomsOnCall) return { data: null, error: { code: '23505', message: 'duplicate key' } }
    }
    return { data: null, error: null }
  }
  const builder: any = new Proxy({}, {
    get(_, prop: string) {
      if (prop === 'then') return (resolve: (v: unknown) => void) => resolve(result())
      if (prop === 'maybeSingle' || prop === 'single') return async () => result()
      return (...args: unknown[]) => {
        if (['update', 'insert', 'upsert', 'delete'].includes(prop)) {
          op = prop
          payload = args[0]
          log.push({ table, op, payload })
        }
        return builder
      }
    },
  })
  return builder
}
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ from: (t: string) => query(t) }) }))

const base = { tenantId: TENANT, name: 'Acacia Court', slug: 'own' }
const type = (over: Record<string, unknown> = {}) => ({
  name: '1 in a room', type: 'single', capacity: 1, base_rate: 350000, rate_unit: 'semester',
  image_urls: [], room_count: 3, first_room_number: '101', ...over,
})

async function post(body: Record<string, unknown>) {
  const { POST } = await import('@/app/api/onboarding/complete/route')
  return POST(new NextRequest('http://localhost/api/onboarding/complete', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  }))
}

beforeEach(() => { log = []; failRoomsOnCall = 0; roomInsertCalls = 0; catId = 0 })

describe('/api/onboarding/complete room types', () => {
  it('creates every room of every type, then marks the property set up', async () => {
    const res = await post({ ...base, room_types: [type(), type({ name: '4 in a room', type: 'quad', capacity: 4, room_count: 2, first_room_number: 'B1' })] })
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.rooms_created).toBe(5)

    const roomInserts = log.filter((l) => l.table === 'rooms' && l.op === 'insert')
    expect((roomInserts[0].payload as any[]).map((r) => r.room_number)).toEqual(['101', '102', '103'])
    expect((roomInserts[1].payload as any[]).map((r) => r.room_number)).toEqual(['B1', 'B2'])
    expect((roomInserts[1].payload as any[])[0].category_id).toBe('cat-2')

    const order = log.map((l) => `${l.table}:${l.op}`)
    expect(order.indexOf('tenants:update')).toBeGreaterThan(order.lastIndexOf('rooms:insert'))
    expect((log.find((l) => l.table === 'tenants' && l.op === 'update')!.payload as any).onboarding_completed).toBe(true)
  })

  it('refuses clashing room numbers before writing anything', async () => {
    const res = await post({ ...base, room_types: [type(), type({ first_room_number: '103' })] })
    expect(res.status).toBe(422)
    expect((await res.json()).error).toBe('room_clash')
    expect(log.filter((l) => l.op !== 'select')).toEqual([])
  })

  it('undoes the room types it made when rooms fail, and leaves setup unfinished', async () => {
    failRoomsOnCall = 2
    const res = await post({ ...base, room_types: [type(), type({ first_room_number: '201' })] })
    expect(res.status).toBe(409)
    expect(log.some((l) => l.table === 'tenants' && l.op === 'update')).toBe(false)
    expect(log.some((l) => l.table === 'room_categories' && l.op === 'delete')).toBe(true)
    expect(log.some((l) => l.table === 'rooms' && l.op === 'delete')).toBe(true)
  })

  it('still accepts the older one-room shape', async () => {
    const res = await post({ ...base, category_name: 'Single', category_type: 'single', base_rate: 100000, rate_unit: 'semester', capacity: 1, room_number: '7' })
    expect(res.status).toBe(200)
    const rooms = log.find((l) => l.table === 'rooms' && l.op === 'insert')!.payload as any[]
    expect(rooms.map((r) => r.room_number)).toEqual(['7'])
  })

  it('needs at least one room type', async () => {
    const res = await post({ ...base })
    expect(res.status).toBe(422)
  })
})
