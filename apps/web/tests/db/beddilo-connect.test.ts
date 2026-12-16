/**
 * Migration 156 (Beddilo Connect): a booking for a property whose own system
 * manages its rooms takes a unit from the property's calendar in the same
 * transaction, or fails, so the last room can't be sold twice; cancelling
 * gives it back. Such bookings have no Beddilo room.
 */
import { randomUUID } from 'node:crypto'

import type { Client } from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { startTestDb, type TestDb } from './harness'

let db: TestDb
let client: Client

const tenantId = randomUUID()
const nightly = randomUUID()
const semester = randomUUID()
const occupantId = randomUUID()
const endpointId = randomUUID()

async function units(categoryId: string, from: string, nights: number): Promise<Array<number | null>> {
  const { rows } = await client.query(
    `select units_available from category_inventory
      where category_id = $1 and stay_date >= $2::date and stay_date < $2::date + $3::int
      order by stay_date`,
    [categoryId, from, nights]
  )
  return rows.map((r) => r.units_available)
}

async function setCalendar(categoryId: string, from: string, nights: number, unitsFree: number | null, closed = false) {
  await client.query(
    `insert into category_inventory (tenant_id, category_id, stay_date, units_available, closed)
     select $1, $2, d::date, $5, $6 from generate_series($3::date, $3::date + ($4::int - 1), interval '1 day') d
     on conflict (category_id, stay_date) do update set units_available = excluded.units_available, closed = excluded.closed`,
    [tenantId, categoryId, from, nights, unitsFree, closed]
  )
}

async function book(categoryId: string, checkIn: string, checkOut: string, rateUnit = 'night', status = 'confirmed'): Promise<string> {
  const id = randomUUID()
  await client.query(
    `insert into bookings (id, tenant_id, booking_ref, occupant_id, room_id, category_id, connect_status,
                           status, source, check_in_date, check_out_date, rate_per_unit, rate_unit, total_amount)
     values ($1, $2, $3, $4, null, $5, 'pending', $6, 'website', $7, $8, 50000, $9, 100000)`,
    [id, tenantId, `CN-${id.slice(0, 8)}`, occupantId, categoryId, status, checkIn, checkOut, rateUnit]
  )
  return id
}

beforeAll(async () => {
  db = await startTestDb({
    beforeExtraMigrations: `
      alter type booking_status add value if not exists 'pending_confirmation' before 'confirmed';
      alter table bookings
        add column if not exists hold_expires_at timestamptz,
        add column if not exists self_checkin_submitted_at timestamptz;
    `,
    extraMigrationFiles: [
      '20240001000003_audit_log.sql',
      '20240001000023_rate_management.sql',
      '20240001000034_webhooks.sql',
      '20240001000147_webhook_event_outbox.sql',
      '20240001000140_booking_cancellation_workflow.sql',
      '20240001000156_beddilo_connect.sql',
    ],
  })
  client = db.client
  await client.query(`insert into tenants (id, name, slug) values ($1, 'Connect Test', 'connect-test')`, [tenantId])
  await client.query(
    `insert into room_categories (id, tenant_id, name, type, base_rate, rate_unit) values
       ($1, $3, 'Double', 'double', 50000, 'night'),
       ($2, $3, 'Shared', 'double', 450000, 'semester')`,
    [nightly, semester, tenantId]
  )
  await client.query(
    `insert into occupants (id, tenant_id, first_name, last_name, phone) values ($1, $2, 'Kofi', 'Boateng', '0244000001')`,
    [occupantId, tenantId]
  )
  await client.query(
    `insert into webhook_endpoints (id, tenant_id, url, events, is_active) values ($1, $2, 'https://pms.example/hook', '{*}', true)`,
    [endpointId, tenantId]
  )
}, 120_000)

afterAll(async () => {
  await db?.teardown()
})

describe('Connect bookings and the calendar', () => {
  it('allows a booking with no Beddilo room and counts the room type down on every night', async () => {
    await setCalendar(nightly, '2030-03-01', 5, 2)
    await book(nightly, '2030-03-01', '2030-03-04')
    expect(await units(nightly, '2030-03-01', 5)).toEqual([1, 1, 1, 2, 2])
  })

  it('refuses a stay when any night is sold out, closed or missing', async () => {
    await setCalendar(nightly, '2030-04-01', 3, 1)
    await client.query(`update category_inventory set units_available = 0 where category_id = $1 and stay_date = '2030-04-02'`, [nightly])
    await expect(book(nightly, '2030-04-01', '2030-04-04')).rejects.toThrow('connect_unavailable')

    await setCalendar(nightly, '2030-05-01', 3, 4)
    await client.query(`update category_inventory set closed = true where category_id = $1 and stay_date = '2030-05-03'`, [nightly])
    await expect(book(nightly, '2030-05-01', '2030-05-04')).rejects.toThrow('connect_unavailable')

    // 2030-06-04 has no row at all.
    await setCalendar(nightly, '2030-06-01', 3, 4)
    await expect(book(nightly, '2030-06-01', '2030-06-05')).rejects.toThrow('connect_unavailable')
    // Nothing was taken by the refused bookings.
    expect(await units(nightly, '2030-04-01', 1)).toEqual([1])
    expect(await units(nightly, '2030-06-01', 3)).toEqual([4, 4, 4])
  })

  it('sells the last unit once', async () => {
    await setCalendar(nightly, '2030-07-01', 2, 1)
    await book(nightly, '2030-07-01', '2030-07-03')
    await expect(book(nightly, '2030-07-01', '2030-07-02')).rejects.toThrow('connect_unavailable')
  })

  it('sells nights with no limit set without counting them down', async () => {
    await setCalendar(nightly, '2030-08-01', 2, null)
    await book(nightly, '2030-08-01', '2030-08-03')
    expect(await units(nightly, '2030-08-01', 2)).toEqual([null, null])
  })

  it('uses only the check-in date for semester rooms', async () => {
    await setCalendar(semester, '2030-09-01', 1, 3)
    await book(semester, '2030-09-01', '2031-01-15', 'semester')
    expect(await units(semester, '2030-09-01', 1)).toEqual([2])
  })

  it('gives the units back when the booking is cancelled', async () => {
    await setCalendar(nightly, '2030-10-01', 2, 3)
    const id = await book(nightly, '2030-10-01', '2030-10-03')
    expect(await units(nightly, '2030-10-01', 2)).toEqual([2, 2])
    await client.query(`update bookings set status = 'cancelled' where id = $1`, [id])
    expect(await units(nightly, '2030-10-01', 2)).toEqual([3, 3])
  })

  it('leaves ordinary Beddilo bookings alone', async () => {
    await setCalendar(nightly, '2030-11-01', 1, 1)
    await client.query(
      `insert into bookings (tenant_id, booking_ref, occupant_id, room_id, category_id, status, source,
                             check_in_date, check_out_date, rate_per_unit, rate_unit, total_amount)
       values ($1, 'PLAIN-1', $2, null, $3, 'confirmed', 'walk_in', '2030-11-01', '2030-11-02', 50000, 'night', 50000)`,
      [tenantId, occupantId, nightly]
    )
    expect(await units(nightly, '2030-11-01', 1)).toEqual([1])
  })

  it('tells the PMS which room type was sold', async () => {
    await setCalendar(nightly, '2030-12-01', 1, 1)
    const id = await book(nightly, '2030-12-01', '2030-12-02')
    const { rows } = await client.query(
      `select payload->'data'->>'category_id' as category_id from webhook_events
        where endpoint_id = $1 and event_type = 'booking.created' and payload->'data'->>'booking_id' = $2`,
      [endpointId, id]
    )
    expect(rows[0]?.category_id).toBe(nightly)
  })
})

describe('connect_apply_calendar', () => {
  const apply = (updates: unknown[]) =>
    client.query(`select connect_apply_calendar($1, $2::jsonb) as n`, [tenantId, JSON.stringify(updates)])

  it('changes only the fields an update names', async () => {
    const { rows } = await apply([{ category_id: nightly, from: '2031-01-01', to: '2031-01-03', units_available: 5, price: 60000 }])
    expect(rows[0].n).toBe(3)
    await apply([{ category_id: nightly, from: '2031-01-02', to: '2031-01-02', price: 70000 }])
    await apply([{ category_id: nightly, from: '2031-01-03', to: '2031-01-03', closed: true }])
    const { rows: days } = await client.query(
      `select stay_date::text as d, units_available as u, price as p, closed as c from category_inventory
        where category_id = $1 and stay_date between '2031-01-01' and '2031-01-03' order by stay_date`,
      [nightly]
    )
    expect(days).toEqual([
      { d: '2031-01-01', u: 5, p: 60000, c: false },
      { d: '2031-01-02', u: 5, p: 70000, c: false },
      { d: '2031-01-03', u: 5, p: 60000, c: true },
    ])
  })

  it('opens no rooms on new nights unless units are sent', async () => {
    await apply([{ category_id: nightly, from: '2031-02-01', to: '2031-02-01', price: 60000 }])
    expect(await units(nightly, '2031-02-01', 1)).toEqual([0])
    await apply([{ category_id: nightly, from: '2031-02-01', to: '2031-02-01', units_available: null }])
    expect(await units(nightly, '2031-02-01', 1)).toEqual([null])
  })

  it("refuses another property's room type", async () => {
    const other = randomUUID()
    const otherTenant = randomUUID()
    await client.query(`insert into tenants (id, name, slug) values ($1, 'Other', 'connect-other')`, [otherTenant])
    await client.query(`insert into room_categories (id, tenant_id, name, type, base_rate) values ($1, $2, 'X', 'double', 1)`, [other, otherTenant])
    await expect(apply([{ category_id: other, from: '2031-03-01', to: '2031-03-01', units_available: 1 }])).rejects.toThrow('is not this property')
  })
})

describe('cancelling from the property system', () => {
  it('cancels through cancel_booking with source connect and gives the units back', async () => {
    await setCalendar(nightly, '2031-04-01', 1, 1)
    const id = await book(nightly, '2031-04-01', '2031-04-02')
    const { rows } = await client.query(
      `select cancel_booking($1, $2, 'Cancelled in the hotel system', 'connect') as r`, [tenantId, id]
    )
    expect(rows[0].r).toMatchObject({ changed: true, status: 'cancelled', cancellation_source: 'connect' })
    expect(await units(nightly, '2031-04-01', 1)).toEqual([1])
  })
})

describe('Connect codes and keys', () => {
  it('keeps room type codes unique per property, ignoring case', async () => {
    await client.query(`update room_categories set external_code = 'DBL' where id = $1`, [nightly])
    await expect(
      client.query(`update room_categories set external_code = 'dbl' where id = $1`, [semester])
    ).rejects.toThrow()
  })

  it('keeps the new tables away from browser roles', async () => {
    const { rows } = await client.query(
      `select has_table_privilege('authenticated', 'connect_api_keys', 'select') as keys,
              has_table_privilege('anon', 'category_inventory', 'select') as calendar`
    )
    expect(rows[0]).toEqual({ keys: false, calendar: false })
  })
})
