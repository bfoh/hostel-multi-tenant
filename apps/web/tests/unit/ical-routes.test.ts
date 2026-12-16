/**
 * The per-room export link: only a valid token works, it shows dates and
 * never guests, and a room on hold reads as unavailable. The public date
 * check answers from room_free_for_dates.
 */
import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

const TOKEN = 'k'.repeat(32)
const TENANT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const ROOM_TYPE = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
let roomStatus = 'available'
let freeRooms: unknown[] = []
const calls: Array<{ table: string; op: string; args: unknown[] }> = []

function chain(table: string, result: () => any) {
  const c: any = {}
  for (const op of ['select', 'eq', 'in', 'not', 'gte', 'gt', 'lt', 'lte', 'order', 'limit']) {
    c[op] = (...args: unknown[]) => { calls.push({ table, op, args }); return c }
  }
  c.maybeSingle = async () => ({ data: result(), error: null })
  c.then = (resolve: (v: unknown) => void) => resolve({ data: result(), error: null })
  return c
}

vi.mock('@/lib/rate-limit', () => ({ enforceRateLimit: async () => null, publicLimiter: {} }))
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (table: string) => chain(table, () => {
      if (table === 'room_ical_exports') {
        const asked = calls.filter((c) => c.table === table && c.op === 'eq').at(-1)?.args[1]
        return asked === TOKEN
          ? { room_id: 'room-1', tenant_id: TENANT, rooms: { room_number: '12', status: roomStatus, room_categories: { name: 'Double', capacity: 2 } }, tenants: { name: 'Acacia Hotel', business_type: 'hotel', is_active: true } }
          : null
      }
      if (table === 'bookings') return [{ id: 'bk-1', check_in_date: '2099-01-10', check_out_date: '2099-01-13', occupants: { first_name: 'Ama' } }]
      if (table === 'tenants') return { id: TENANT, is_active: true, online_booking_enabled: true }
      if (table === 'room_categories') return { id: ROOM_TYPE, rate_unit: 'night' }
      if (table === 'connect_settings') return null
      return null
    }),
    rpc: async () => ({ data: freeRooms, error: null }),
  }),
}))

const { GET: feed } = await import('@/app/api/ical/room/[token]/route')
const { GET: availability } = await import('@/app/api/public/[slug]/availability/route')

afterEach(() => { calls.length = 0; roomStatus = 'available'; freeRooms = [] })

const feedReq = (token: string) => feed(new NextRequest(`https://gh-hostels.com/api/ical/room/${token}.ics`), { params: Promise.resolve({ token: `${token}.ics` }) })

describe('GET /api/ical/room/{token}', () => {
  it('refuses unknown and malformed tokens', async () => {
    expect((await feedReq('nope')).status).toBe(404)
    expect((await feedReq('z'.repeat(32))).status).toBe(404)
  })

  it('lists the room’s booked dates as a calendar, with no guest details', async () => {
    const res = await feedReq(TOKEN)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('text/calendar')
    const body = await res.text()
    expect(body).toContain('DTSTART;VALUE=DATE:20990110')
    expect(body).toContain('DTEND;VALUE=DATE:20990113')
    expect(body).not.toContain('Ama')
    // Scoped to the token's own room and property.
    expect(calls).toContainEqual({ table: 'bookings', op: 'eq', args: ['tenant_id', TENANT] })
    expect(calls).toContainEqual({ table: 'bookings', op: 'eq', args: ['room_id', 'room-1'] })
  })

  it('shows a room on hold as unavailable', async () => {
    roomStatus = 'maintenance'
    const body = await (await feedReq(TOKEN)).text()
    expect(body.match(/BEGIN:VEVENT/g)).toHaveLength(2)
    expect(body).toContain('UID:room-1-hold@beddilo.com')
  })
})

describe('GET /api/public/{slug}/availability', () => {
  const ask = (q: string) =>
    availability(new NextRequest(`https://gh-hostels.com/api/public/acacia/availability?${q}`), { params: Promise.resolve({ slug: 'acacia' }) })

  it('checks its input', async () => {
    expect((await ask('room_type=x&check_in=2099-01-01&check_out=2099-01-02')).status).toBe(400)
    expect((await ask(`room_type=${ROOM_TYPE}&check_in=2099-01-05&check_out=2099-01-02`)).status).toBe(400)
  })

  it('says whether a room is free for the dates', async () => {
    freeRooms = [{ room_id: 'r1', free_beds: 1 }]
    expect(await (await ask(`room_type=${ROOM_TYPE}&check_in=2099-01-01&check_out=2099-01-03`)).json()).toEqual({ available: true, message: null })
    freeRooms = []
    const body = await (await ask(`room_type=${ROOM_TYPE}&check_in=2099-01-01&check_out=2099-01-03`)).json()
    expect(body.available).toBe(false)
    expect(body.message).toContain('isn’t available for those dates')
  })
})
