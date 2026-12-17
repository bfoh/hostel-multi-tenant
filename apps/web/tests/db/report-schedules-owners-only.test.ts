/**
 * Migration 161: only owners and managers may create, see or change report
 * schedules. Before it, any staff member could, and so could have guest
 * lists emailed to any address once schedules started sending. Runs the
 * real migrations on a throwaway Postgres.
 */
import { randomUUID } from 'node:crypto'

import type { Client } from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { startTestDb, type TestDb } from './harness'

let db: TestDb
let client: Client

const tenantA = randomUUID()
const tenantB = randomUUID()
const owner = randomUUID()
const manager = randomUUID()
const housekeeper = randomUUID()
const otherOwner = randomUUID()

const INSERT = `insert into report_schedules (tenant_id, name, report_type, frequency, recipients, next_run_at)
                values ($1, 'Weekly', 'occupants', 'weekly', array['someone@example.com'], now())`

beforeAll(async () => {
  db = await startTestDb({
    beforeExtraMigrations: 'create schema if not exists private;',
    extraMigrationFiles: [
      '20240001000040_report_schedules.sql',
      '20240001000161_run_reports_and_unusual_activity.sql',
    ],
  })
  client = db.client
  await client.query(`insert into auth.users (id) values ($1), ($2), ($3), ($4)`, [owner, manager, housekeeper, otherOwner])
  for (const [id, slug] of [[tenantA, 'rs-a'], [tenantB, 'rs-b']]) {
    await client.query(`insert into tenants (id, name, slug, status) values ($1, $2, $2, 'active')`, [id, slug])
  }
  await client.query(
    `insert into tenant_members (tenant_id, user_id, role, is_active)
     values ($1, $3, 'owner', true), ($1, $4, 'manager', true), ($1, $5, 'housekeeper', true), ($2, $6, 'owner', true)`,
    [tenantA, tenantB, owner, manager, housekeeper, otherOwner],
  )
  await client.query(INSERT, [tenantA])
}, 120_000)

afterAll(async () => {
  await db?.teardown()
})

const claims = (sub: string, tenant_id: string, tenant_role: string) =>
  ({ sub, role: 'authenticated', tenant_id, tenant_role, portal_role: 'staff' })

describe('report schedules', () => {
  it('owners and managers can see and add them', async () => {
    for (const [sub, role] of [[owner, 'owner'], [manager, 'manager']]) {
      await db.asUser(claims(sub, tenantA, role), async (c) => {
        expect((await c.query('select id from report_schedules')).rowCount).toBe(1)
        await c.query(INSERT, [tenantA])
      })
    }
  })

  it('other staff can neither see, add nor change them', async () => {
    await db.asUser(claims(housekeeper, tenantA, 'housekeeper'), async (c) => {
      expect((await c.query('select id from report_schedules')).rowCount).toBe(0)
      const changed = await c.query(`update report_schedules set recipients = array['outsider@example.com']`)
      expect(changed.rowCount).toBe(0)
    })
    await expect(
      db.asUser(claims(housekeeper, tenantA, 'housekeeper'), async (c) => { await c.query(INSERT, [tenantA]) }),
    ).rejects.toThrow(/row-level security/)
  })

  it('another property\'s owner cannot see or add them', async () => {
    await db.asUser(claims(otherOwner, tenantB, 'owner'), async (c) => {
      expect((await c.query('select id from report_schedules')).rowCount).toBe(0)
    })
    await expect(
      db.asUser(claims(otherOwner, tenantB, 'owner'), async (c) => { await c.query(INSERT, [tenantA]) }),
    ).rejects.toThrow(/row-level security/)
  })
})
