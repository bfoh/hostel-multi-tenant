/**
 * Migration 162: an active subscription turns the property back on from
 * 'trial', 'trial_expired' or 'suspended', and leaves 'cancelled' alone.
 * Before 162 a lapsed trial ('trial_expired') stayed locked after paying.
 */
import { randomUUID } from 'node:crypto'

import type { Client } from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { startTestDb, type TestDb } from './harness'

let db: TestDb
let client: Client

beforeAll(async () => {
  db = await startTestDb({
    extraMigrationFiles: [
      '20240001000048_paystack_multitenancy.sql',
      '20240001000049_tenant_trial_and_plan_selection.sql',
      '20240001000118_tenant_status_trial_expired.sql',
      '20240001000162_reactivate_lapsed_trial_on_payment.sql',
    ],
  })
  client = db.client
}, 60_000)

afterAll(async () => {
  await db.teardown()
})

async function propertyWithStatus(status: string) {
  const id = randomUUID()
  await client.query(`insert into tenants (id, name, slug) values ($1, 'Test', $2)`, [id, `t-${id.slice(0, 8)}`])
  await client.query(`update tenants set status = $2::tenant_status where id = $1`, [id, status])
  return id
}

async function subscribe(tenantId: string) {
  // Inserted as pending, then made active, like the Paystack flow.
  const { rows } = await client.query(
    `insert into tenant_subscriptions
       (tenant_id, paystack_customer_code, paystack_plan_code, paystack_subscription_code, plan_name, amount, status)
     values ($1, 'CUS_x', 'PLN_x', $2, 'growth', 29900, 'incomplete') returning id`,
    [tenantId, `SUB_${tenantId.slice(0, 8)}`],
  )
  await client.query(`update tenant_subscriptions set status = 'active' where id = $1`, [rows[0].id])
}

async function statusOf(tenantId: string) {
  const { rows } = await client.query(`select status::text, is_active from tenants where id = $1`, [tenantId])
  return rows[0]
}

describe('paying turns a property back on', () => {
  it.each(['trial', 'trial_expired', 'suspended'])('from %s', async (from) => {
    const id = await propertyWithStatus(from)
    await subscribe(id)
    expect(await statusOf(id)).toEqual({ status: 'active', is_active: true })
  })

  it('but not a cancelled one', async () => {
    const id = await propertyWithStatus('cancelled')
    await subscribe(id)
    expect((await statusOf(id)).status).toBe('cancelled')
  })
})
