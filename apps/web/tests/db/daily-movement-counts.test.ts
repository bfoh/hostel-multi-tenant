/**
 * Migration 163: the daily report's arrivals match the bookings page, and a
 * guest due today who hasn't paid is not a no-show until the day is over.
 */
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import type { Client } from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { startTestDb, type TestDb } from './harness'

let db: TestDb
let client: Client
let tenantId: string
let occupantId: string

const DAY = '2031-04-10'

beforeAll(async () => {
  db = await startTestDb({
    beforeExtraMigrations: `alter type booking_status add value if not exists 'pending_confirmation' after 'pending_payment';`,
  })
  client = db.client
  // Only the helper: the rest of 163 rebuilds compute_daily_report, which
  // needs the whole reporting stack.
  const sql = readFileSync(
    join(__dirname, '../../../../supabase/migrations/20240001000163_daily_report_arrivals_and_no_shows.sql'),
    'utf8',
  )
  const start = sql.indexOf('create or replace function public.daily_movement_counts')
  const end = sql.indexOf('from public, anon, authenticated;', start) + 'from public, anon, authenticated;'.length
  await client.query(sql.slice(start, end))

  tenantId = randomUUID()
  occupantId = randomUUID()
  const categoryId = randomUUID()
  await client.query(`insert into tenants (id, name, slug) values ($1, 'Test', $2)`, [tenantId, `t-${tenantId.slice(0, 8)}`])
  await client.query(`insert into room_categories (id, tenant_id, name, type, base_rate) values ($1, $2, 'Double', 'double', 50000)`, [categoryId, tenantId])
  // One room per booking: a room can't be double-booked.
  const room = async () => {
    const id = randomUUID()
    await client.query(`insert into rooms (id, tenant_id, category_id, room_number) values ($1, $2, $3, $4)`, [id, tenantId, categoryId, id.slice(0, 6)])
    return id
  }
  await client.query(`insert into occupants (id, tenant_id, first_name, last_name, phone) values ($1, $2, 'Ama', 'Mensah', '0244000001')`, [occupantId, tenantId])

  const statuses = ['checked_in', 'confirmed', 'pending_payment', 'pending_confirmation', 'checked_out', 'cancelled', 'no_show']
  for (const [i, status] of statuses.entries()) {
    await client.query(
      `insert into bookings (tenant_id, booking_ref, occupant_id, room_id, status, source,
                             check_in_date, check_out_date, rate_per_unit, rate_unit, total_amount)
       values ($1, $2, $3, $4, $5, 'walk_in', $6, '2031-04-12', 50000, 'night', 100000)`,
      [tenantId, `DM-${i}`, occupantId, await room(), status, DAY],
    )
  }
  // Another day's arrival never counts.
  await client.query(
    `insert into bookings (tenant_id, booking_ref, occupant_id, room_id, status, source,
                           check_in_date, check_out_date, rate_per_unit, rate_unit, total_amount)
     values ($1, 'DM-other', $2, $3, 'confirmed', 'walk_in', '2031-04-11', '2031-04-12', 50000, 'night', 50000)`,
    [tenantId, occupantId, await room()],
  )
}, 60_000)

afterAll(async () => {
  await db.teardown()
})

async function counts(today: string) {
  const { rows } = await client.query(`select * from daily_movement_counts($1, $2, $3)`, [tenantId, DAY, today])
  return rows[0]
}

describe('daily_movement_counts', () => {
  it('counts every expected or arrived guest as an arrival', async () => {
    expect((await counts(DAY)).arrivals).toBe(5)
  })

  it('during the day, only guests marked no-show are no-shows', async () => {
    expect((await counts(DAY)).noshows).toBe(1)
  })

  it('once the day is over, guests who never checked in are no-shows too', async () => {
    expect((await counts('2031-04-11')).noshows).toBe(4)
  })

  it('cannot be called by signed-in users or the public', async () => {
    const { rows } = await client.query(
      `select has_function_privilege('anon', 'daily_movement_counts(uuid,date,date)', 'execute') as anon,
              has_function_privilege('authenticated', 'daily_movement_counts(uuid,date,date)', 'execute') as auth`,
    )
    expect(rows[0]).toEqual({ anon: false, auth: false })
  })
})
