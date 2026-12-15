/**
 * Migration 152: anonymous marketplace funnel events. Only the service role
 * (POST /api/public/events and the platform admin page) may touch them, so
 * the public anon key can neither read the counts nor forge events, and
 * marketplace_funnel() adds public-form bookings from the bookings table.
 * Migration 153 adds real-user page speed (web_vital) and the search count.
 */
import type { Client } from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { startTestDb, type TestDb } from './harness'

let db: TestDb
let client: Client

// Supabase's default privileges grant every new public table to anon and
// authenticated; the plain test cluster has to be told to do the same, or
// "no grants" would pass without the migration doing anything.
const SUPABASE_DEFAULT_GRANTS = `
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`

beforeAll(async () => {
  db = await startTestDb({
    beforeExtraMigrations: SUPABASE_DEFAULT_GRANTS,
    extraMigrationFiles: ['20240001000152_marketplace_events.sql', '20240001000153_marketplace_web_vitals.sql'],
  })
  client = db.client
}, 60_000)

afterAll(async () => {
  await db.teardown()
})

const privileges = async (role: string) =>
  (await client.query(
    `select array_remove(array[
       case when has_table_privilege($1, 'marketplace_events', 'select') then 'select' end,
       case when has_table_privilege($1, 'marketplace_events', 'insert') then 'insert' end,
       case when has_table_privilege($1, 'marketplace_events', 'update') then 'update' end,
       case when has_table_privilege($1, 'marketplace_events', 'delete') then 'delete' end], null) as p`, [role])).rows[0].p

const canRunFunnel = async (role: string) =>
  (await client.query(
    `select has_function_privilege($1, 'marketplace_funnel(timestamptz, timestamptz)', 'execute') as ok`, [role])).rows[0].ok

describe('marketplace_events (migration 152)', () => {
  it('has RLS on', async () => {
    const r = await client.query(`select relrowsecurity from pg_class where relname = 'marketplace_events'`)
    expect(r.rows[0].relrowsecurity).toBe(true)
  })

  it.each(['anon', 'authenticated'])('%s has no privileges on it', async (role) => {
    expect(await privileges(role)).toEqual([])
  })

  it('the service role can read and add, but not rewrite or delete', async () => {
    expect(await privileges('service_role')).toEqual(['select', 'insert'])
  })

  it('the service role can actually insert a row and run the funnel', async () => {
    await client.query('begin')
    try {
      await client.query('set local role service_role')
      await client.query(`insert into marketplace_events (event, device) values ('home_view', 'mobile')`)
      const { rows } = await client.query(`select step, total::int from marketplace_funnel(now() - interval '1 hour', now() + interval '1 hour')`)
      expect(rows).toContainEqual({ step: 'home_view', total: 1 })
    } finally {
      await client.query('rollback')
    }
  })

  it.each(['anon', 'authenticated'])('%s cannot run marketplace_funnel', async (role) => {
    expect(await canRunFunnel(role)).toBe(false)
  })

  it('rejects an event name or device outside the list', async () => {
    await expect(client.query(`insert into marketplace_events (event) values ('made_up')`)).rejects.toThrow()
    await expect(client.query(`insert into marketplace_events (event, device) values ('home_view', 'fridge')`)).rejects.toThrow()
  })

  it('counts each screen and the public-form bookings, paid or not, in the period', async () => {
    await client.query('begin')
    try {
      const { rows: [t] } = await client.query(
        `insert into tenants (name, slug) values ('Unity Hall', 'unity-hall-funnel') returning id`)
      const { rows: [cat] } = await client.query(
        `insert into room_categories (tenant_id, name, type, base_rate) values ($1, 'Single', 'single', 80000) returning id`, [t.id])
      const { rows: [room] } = await client.query(
        `insert into rooms (tenant_id, category_id, room_number) values ($1, $2, '101') returning id`, [t.id, cat.id])
      const { rows: [occ] } = await client.query(
        `insert into occupants (tenant_id, first_name, last_name, phone) values ($1, 'Ama', 'Mensah', '0244000000') returning id`, [t.id])

      await client.query(`
        insert into marketplace_events (event, occurred_at) values
          ('home_view', '2026-12-01'), ('home_view', '2026-12-02'), ('results_view', '2026-12-02'),
          ('listing_view', '2026-12-03'), ('home_view', '2026-11-01')`)

      const booking = (ref: string, source: string, paid: string) => client.query(
        `insert into bookings (tenant_id, occupant_id, room_id, booking_ref, check_in_date, check_out_date,
                               rate_per_unit, total_amount, source, payment_status, created_at)
         values ($1, $2, $3, $4, '2027-01-10', '2027-05-10', 80000, 80000, $5, $6, '2026-12-05')`,
        [t.id, occ.id, room.id, ref, source, paid])
      await booking('BK-1', 'website', 'unpaid')
      await booking('BK-2', 'website', 'partial')
      await booking('BK-3', 'walk_in', 'paid')

      const { rows } = await client.query(
        `select step, total::int from marketplace_funnel('2026-12-01', '2027-01-01') order by step`)
      expect(Object.fromEntries(rows.map((r) => [r.step, r.total]))).toEqual({
        home_view: 2,
        results_view: 1,
        results_search: 0,
        listing_view: 1,
        booking_created: 2,
        booking_paid: 1,
      })
    } finally {
      await client.query('rollback')
    }
  })
})

describe('web vitals and searches (migration 153)', () => {
  const PERIOD = `'2026-12-01', '2027-01-01'`

  it('accepts a web_vital event, still nothing outside the list', async () => {
    await client.query('begin')
    try {
      await client.query(`insert into marketplace_events (event, props) values ('web_vital', '{"metric":"LCP","route":"home","value":1200,"rating":"good"}')`)
      await expect(client.query(`insert into marketplace_events (event) values ('made_up')`)).rejects.toThrow()
    } finally {
      await client.query('rollback')
    }
  })

  it('counts first-page searches (a typed phrase or a chosen town), not browsing or later pages', async () => {
    await client.query('begin')
    try {
      await client.query(`
        insert into marketplace_events (event, occurred_at, props) values
          ('results_view', '2026-12-02', '{"has_query":true,"results":2,"page":1}'),
          ('results_view', '2026-12-02', '{"has_query":false,"town":"Accra","results":2,"page":1}'),
          ('results_view', '2026-12-02', '{"has_query":false,"results":6,"page":1}'),
          ('results_view', '2026-12-02', '{"has_query":true,"results":40,"page":2}'),
          ('web_vital', '2026-12-02', '{"metric":"LCP","route":"browse","value":900,"rating":"good"}')`)
      const { rows } = await client.query(`select step, total::int from marketplace_funnel(${PERIOD})`)
      const totals = Object.fromEntries(rows.map((r) => [r.step, r.total]))
      expect(totals.results_search).toBe(2)
      expect(totals.results_view).toBe(4)
      // Speed measurements are not a funnel step.
      expect(totals.web_vital).toBeUndefined()
    } finally {
      await client.query('rollback')
    }
  })

  it('reports p75 and ratings per page type, metric and device', async () => {
    await client.query('begin')
    try {
      await client.query(`
        insert into marketplace_events (event, device, occurred_at, props)
        select 'web_vital', 'mobile', '2026-12-03',
               jsonb_build_object('metric', 'LCP', 'route', 'home', 'value', v,
                                  'rating', case when v <= 2500 then 'good' when v <= 4000 then 'needs-improvement' else 'poor' end)
          from unnest(array[1000, 1500, 2000, 2600, 5000]) v`)
      await client.query(`insert into marketplace_events (event, device, occurred_at, props)
        values ('web_vital', 'desktop', '2026-12-03', '{"metric":"LCP","route":"home","value":700,"rating":"good"}')`)
      const { rows } = await client.query(
        `select route, metric, device, samples::int, p75, good::int, needs_improvement::int, poor::int
           from marketplace_web_vitals(${PERIOD}) order by device`)
      expect(rows).toEqual([
        { route: 'home', metric: 'LCP', device: 'desktop', samples: 1, p75: 700, good: 1, needs_improvement: 0, poor: 0 },
        { route: 'home', metric: 'LCP', device: 'mobile', samples: 5, p75: 2600, good: 3, needs_improvement: 1, poor: 1 },
      ])
    } finally {
      await client.query('rollback')
    }
  })

  it.each(['anon', 'authenticated'])('%s cannot run marketplace_web_vitals', async (role) => {
    const { rows } = await client.query(
      `select has_function_privilege($1, 'marketplace_web_vitals(timestamptz, timestamptz)', 'execute') as ok`, [role])
    expect(rows[0].ok).toBe(false)
  })

  it('the service role can run marketplace_web_vitals', async () => {
    await client.query('begin')
    try {
      await client.query('set local role service_role')
      await expect(client.query(`select * from marketplace_web_vitals(${PERIOD})`)).resolves.toBeTruthy()
    } finally {
      await client.query('rollback')
    }
  })
})
