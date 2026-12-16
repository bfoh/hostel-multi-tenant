/**
 * Migration 157 (calendar sync): rooms are picked by date, rooms blocked by
 * another site's calendar are left out, online bookings can't take a
 * blocked room (staff still can), and each fetch replaces the blocks and
 * reports likely double bookings.
 */
import { randomUUID } from 'node:crypto'

import type { Client } from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { startTestDb, type TestDb } from './harness'

let db: TestDb
let client: Client

const hotel = randomUUID()
const hostel = randomUUID()
const hotelType = randomUUID()
const dormType = randomUUID()
const room1 = randomUUID()
const room2 = randomUUID()
const dorm = randomUUID()
const occupantId = randomUUID()
let feedId = ''

async function book(tenantId: string, roomId: string, checkIn: string, checkOut: string, source = 'website', status = 'confirmed'): Promise<string> {
  const id = randomUUID()
  await client.query(
    `insert into bookings (id, tenant_id, booking_ref, occupant_id, room_id, status, source,
                           check_in_date, check_out_date, rate_per_unit, rate_unit, total_amount)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, 50000, 'night', 100000)`,
    [id, tenantId, `IC-${id.slice(0, 8)}`, occupantId, roomId, status, source, checkIn, checkOut]
  )
  return id
}

async function free(tenantId: string, categoryId: string, checkIn: string, checkOut: string) {
  const { rows } = await client.query(`select room_id, free_beds from room_free_for_dates($1, $2, $3, $4)`, [tenantId, categoryId, checkIn, checkOut])
  return rows.map((r) => [r.room_id === room1 ? 'room1' : r.room_id === room2 ? 'room2' : 'dorm', r.free_beds])
}

async function sync(events: Array<{ uid: string; starts_on: string; ends_on: string; summary?: string }>) {
  const { rows } = await client.query(`select * from ical_record_sync($1, $2::jsonb)`, [feedId, JSON.stringify(events)])
  return rows
}

beforeAll(async () => {
  db = await startTestDb({
    // tenants.business_type (migration 122 needs directory columns this
    // harness doesn't load).
    beforeExtraMigrations: `alter table tenants add column if not exists business_type text not null default 'hostel';`,
    extraMigrationFiles: [
      '20240001000157_room_calendar_sync.sql',
    ],
  })
  client = db.client
  await client.query(`insert into tenants (id, name, slug, business_type) values ($1, 'Sync Hotel', 'sync-hotel', 'hotel'), ($2, 'Sync Hostel', 'sync-hostel', 'hostel')`, [hotel, hostel])
  await client.query(
    `insert into room_categories (id, tenant_id, name, type, base_rate, rate_unit, capacity) values
       ($1, $3, 'Double', 'double', 50000, 'night', 2),
       ($2, $4, 'Dorm', 'quad', 450000, 'semester', 4)`,
    [hotelType, dormType, hotel, hostel]
  )
  await client.query(
    `insert into rooms (id, tenant_id, category_id, room_number) values ($1, $4, $5, '101'), ($2, $4, $5, '102'), ($3, $6, $7, 'D1')`,
    [room1, room2, dorm, hotel, hotelType, hostel, dormType]
  )
  await client.query(`insert into occupants (id, tenant_id, first_name, last_name, phone) values ($1, $2, 'Esi', 'Owusu', '0244000002')`, [occupantId, hotel])
  const { rows } = await client.query(
    `insert into room_calendar_feeds (tenant_id, room_id, name, url) values ($1, $2, 'Airbnb', 'https://www.airbnb.com/calendar/ical/1.ics') returning id`,
    [hotel, room1]
  )
  feedId = rows[0].id
}, 120_000)

afterAll(async () => {
  await db?.teardown()
})

describe('room_free_for_dates', () => {
  it('picks hotel rooms by the dates asked for, one booking per room', async () => {
    await book(hotel, room1, '2031-01-10', '2031-01-12')
    // Booked from the 10th to the 12th: free again from check-out day.
    expect(await free(hotel, hotelType, '2031-01-11', '2031-01-13')).toEqual([['room2', 1]])
    expect(await free(hotel, hotelType, '2031-01-12', '2031-01-14')).toEqual([['room1', 1], ['room2', 1]])
  })

  it('counts beds in a hostel room and offers the fullest room first', async () => {
    await book(hostel, dorm, '2031-02-01', '2031-05-31')
    expect(await free(hostel, dormType, '2031-03-01', '2031-04-01')).toEqual([['dorm', 3]])
    // The next semester is not affected by this one.
    expect(await free(hostel, dormType, '2031-09-01', '2031-12-20')).toEqual([['dorm', 4]])
  })

  it('leaves out rooms on hold and rooms blocked by another site', async () => {
    await client.query(`update rooms set status = 'maintenance' where id = $1`, [room2])
    await sync([{ uid: 'a1@airbnb', starts_on: '2031-03-05', ends_on: '2031-03-08' }])
    expect(await free(hotel, hotelType, '2031-03-07', '2031-03-09')).toEqual([])
    expect(await free(hotel, hotelType, '2031-03-08', '2031-03-09')).toEqual([['room1', 1]])
    await client.query(`update rooms set status = 'available' where id = $1`, [room2])
  })
})

describe('blocked rooms', () => {
  it('refuses an online booking on a blocked room, and lets staff book it', async () => {
    await sync([{ uid: 'a2@airbnb', starts_on: '2031-04-01', ends_on: '2031-04-04' }])
    await expect(book(hotel, room1, '2031-04-03', '2031-04-05', 'website')).rejects.toThrow('room_blocked')
    await expect(book(hotel, room1, '2031-04-03', '2031-04-05', 'widget')).rejects.toThrow('room_blocked')
    // Staff entering the guest who booked on the other site.
    await expect(book(hotel, room1, '2031-04-01', '2031-04-04', 'phone')).resolves.toBeTruthy()
    // The day the block ends is free.
    await expect(book(hotel, room1, '2031-04-04', '2031-04-06', 'website')).resolves.toBeTruthy()
  })
})

describe('ical_record_sync', () => {
  it('replaces the blocks on every fetch and marks the link as working', async () => {
    await sync([
      { uid: 'x1', starts_on: '2031-06-01', ends_on: '2031-06-03', summary: 'Reserved' },
      { uid: 'x2', starts_on: '2031-06-10', ends_on: '2031-06-12' },
    ])
    await sync([{ uid: 'x2', starts_on: '2031-06-10', ends_on: '2031-06-12' }])
    const { rows } = await client.query(`select uid from room_blocks where feed_id = $1`, [feedId])
    expect(rows.map((r) => r.uid)).toEqual(['x2'])
    const { rows: [feed] } = await client.query(`select last_status, event_count, failures, next_sync_at > now() as later from room_calendar_feeds where id = $1`, [feedId])
    expect(feed).toEqual({ last_status: 'ok', event_count: 1, failures: 0, later: true })
  })

  it('reports an online booking that a new block overlaps, but not its own echo', async () => {
    const ours = await book(hotel, room1, '2031-07-01', '2031-07-04')
    const echoed = await book(hotel, room1, '2031-07-10', '2031-07-12')
    const conflicts = await sync([
      { uid: 'n1', starts_on: '2031-07-02', ends_on: '2031-07-05' },
      { uid: 'n2', starts_on: '2031-07-10', ends_on: '2031-07-12' },
    ])
    expect(conflicts.map((c) => c.booking_id)).toEqual([ours])
    expect(conflicts.map((c) => c.booking_id)).not.toContain(echoed)
    // Reported once: the same block on the next fetch isn't new.
    expect(await sync([
      { uid: 'n1', starts_on: '2031-07-02', ends_on: '2031-07-05' },
      { uid: 'n2', starts_on: '2031-07-10', ends_on: '2031-07-12' },
    ])).toEqual([])
  })

  it('keeps the last good blocks when a fetch fails, and backs off', async () => {
    await client.query(`select ical_record_failure($1, 'HTTP 500')`, [feedId])
    await client.query(`select ical_record_failure($1, 'HTTP 500')`, [feedId])
    const { rows: [feed] } = await client.query(
      `select last_status, last_error, failures, event_count, next_sync_at > now() + interval '29 minutes' as backed_off from room_calendar_feeds where id = $1`,
      [feedId]
    )
    expect(feed).toEqual({ last_status: 'error', last_error: 'HTTP 500', failures: 2, event_count: 2, backed_off: true })
    const { rows } = await client.query(`select count(*)::int as n from room_blocks where feed_id = $1`, [feedId])
    expect(rows[0].n).toBe(2)
  })

  it('hands each due link to one sync run', async () => {
    await client.query(`update room_calendar_feeds set next_sync_at = now() - interval '1 minute'`)
    const first = await client.query(`select id from ical_claim_due_feeds(5)`)
    const second = await client.query(`select id from ical_claim_due_feeds(5)`)
    expect(first.rows).toHaveLength(1)
    expect(second.rows).toHaveLength(0)
  })
})

describe('access', () => {
  it('gives browser roles nothing', async () => {
    for (const table of ['room_calendar_feeds', 'room_blocks', 'room_ical_exports']) {
      for (const role of ['anon', 'authenticated']) {
        const { rows } = await client.query(`select has_table_privilege($1, $2, 'select') as ok`, [role, table])
        expect(rows[0].ok, `${role} on ${table}`).toBe(false)
      }
    }
    const { rows } = await client.query(`select has_function_privilege('anon', 'room_free_for_dates(uuid, uuid, date, date)', 'execute') as ok`)
    expect(rows[0].ok).toBe(false)
  })
})
