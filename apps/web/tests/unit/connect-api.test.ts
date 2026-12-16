/**
 * The Connect API's gate: the property comes only from the API key; revoked
 * or malformed keys are refused; every write is scoped to the key's
 * property; failures use the error envelope and land in the request log.
 */
import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { generateApiKey } from '@/lib/connect/keys'
import { addDays } from '@/lib/connect/calendar'
import { todayISO } from '@/lib/pricing/rate-overrides'

type Call = { table: string; op: string; args: unknown[] }
const calls: Call[] = []
const rpcs: Array<{ fn: string; args: any }> = []
let keyRow: any = null
const TENANT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const CATEGORY = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'

function chain(table: string, result: () => any) {
  const c: any = {}
  for (const op of ['select', 'eq', 'in', 'order', 'limit', 'update', 'insert', 'delete', 'gte', 'lt', 'gt', 'or']) {
    c[op] = (...args: unknown[]) => { calls.push({ table, op, args }); return c }
  }
  c.maybeSingle = async () => ({ data: result(), error: null })
  c.single = async () => ({ data: result(), error: null })
  c.then = (resolve: (v: unknown) => void) => resolve({ data: result(), error: null })
  return c
}

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (table: string) => chain(table, () => {
      if (table === 'connect_api_keys') return keyRow
      if (table === 'room_categories') {
        return [{ id: CATEGORY, external_code: 'DBL', name: 'Double', type: 'double', capacity: 2, rate_unit: 'night', base_rate: 50000, is_active: true, sort_order: 0 }]
      }
      if (table === 'connect_settings') return null
      return []
    }),
    rpc: async (fn: string, args: any) => { rpcs.push({ fn, args }); return { data: 3, error: null } },
  }),
}))

const { PUT } = await import('@/app/api/connect/v1/availability/route')
const { GET: property } = await import('@/app/api/connect/v1/property/route')

const { key } = generateApiKey()
const goodKey = () => {
  keyRow = { id: 'key-1', tenant_id: TENANT, revoked_at: null, last_used_at: new Date().toISOString(), tenants: { id: TENANT, slug: 'acacia', name: 'Acacia', is_active: true, business_type: 'hotel' } }
}
const req = (method: string, path: string, body?: unknown, auth = `Bearer ${key}`) =>
  new NextRequest(`https://gh-hostels.com/api/connect/v1${path}`, {
    method,
    headers: { authorization: auth, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

afterEach(() => { calls.length = 0; rpcs.length = 0; keyRow = null })

describe('Connect API authentication', () => {
  it('refuses a missing, malformed or unknown key with the error envelope', async () => {
    const none = await property(req('GET', '/property', undefined, ''))
    expect(none.status).toBe(401)
    expect(await none.json()).toMatchObject({ error: { code: 'unauthorized' } })

    expect((await property(req('GET', '/property', undefined, 'Bearer nope'))).status).toBe(401)
    keyRow = null
    expect((await property(req('GET', '/property'))).status).toBe(401)
  })

  it('refuses a revoked key', async () => {
    goodKey()
    keyRow.revoked_at = '2026-12-01T00:00:00Z'
    expect((await property(req('GET', '/property'))).status).toBe(401)
  })

  it('looks the key up by its hash, never the key itself', async () => {
    goodKey()
    const res = await property(req('GET', '/property'))
    expect(res.status).toBe(200)
    const lookup = calls.find((c) => c.table === 'connect_api_keys' && c.op === 'eq')
    expect(lookup?.args[0]).toBe('key_hash')
    expect(lookup?.args[1]).toMatch(/^[0-9a-f]{64}$/)
    expect(JSON.stringify(calls)).not.toContain(key)
    expect(await res.json()).toMatchObject({ data: { id: TENANT, managed_by: 'beddilo', room_types: [{ id: CATEGORY, code: 'DBL' }] } })
  })
})

describe('PUT /availability', () => {
  const soon = addDays(todayISO(), 3)

  it('applies the calendar for the key’s property only, resolving room type codes', async () => {
    goodKey()
    const res = await PUT(req('PUT', '/availability', { updates: [{ room_type: 'dbl', from: soon, to: addDays(soon, 2), units_available: 4, price: 45000 }] }))
    expect(res.status).toBe(200)
    expect(rpcs).toEqual([{
      fn: 'connect_apply_calendar',
      args: { p_tenant_id: TENANT, p_updates: [{ category_id: CATEGORY, from: soon, to: addDays(soon, 2), units_available: 4, price: 45000 }] },
    }])
    // Writes are logged.
    expect(calls.some((c) => c.table === 'connect_requests' && c.op === 'insert')).toBe(true)
  })

  it('names an unknown room type and changes nothing', async () => {
    goodKey()
    const res = await PUT(req('PUT', '/availability', { updates: [{ room_type: 'SUITE', from: soon, to: soon, closed: true }] }))
    expect(res.status).toBe(422)
    expect(await res.json()).toMatchObject({ error: { code: 'unknown_room_type', details: { path: 'updates.0.room_type' } } })
    expect(rpcs).toEqual([])
  })

  it('explains invalid bodies', async () => {
    goodKey()
    const res = await PUT(req('PUT', '/availability', { updates: [{ room_type: 'DBL', from: soon, to: soon }] }))
    expect(res.status).toBe(422)
    const body = await res.json()
    expect(body.error.code).toBe('invalid_body')
    expect(body.error.details[0].message).toContain('Send at least one')
  })

  it('ignores any property id in the body: the key decides', async () => {
    goodKey()
    const res = await PUT(req('PUT', '/availability', { tenant_id: 'someone-else', updates: [{ room_type: 'DBL', from: soon, to: soon, closed: true }] }))
    expect(res.status).toBe(422)
    expect(rpcs).toEqual([])
  })
})
