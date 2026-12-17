/**
 * Migrations 159 and 160: a payout account change waits 72 hours in the database
 * itself, only one can be open, and a signed-in browser session can neither
 * write its tenants row (payout columns, plan, trial) nor make itself an
 * owner. The service role, which the app uses, still can.
 */
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'

import type { Client } from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { startTestDb, type TestDb } from './harness'

let db: TestDb
let client: Client

const tenant = randomUUID()
const owner = randomUUID()
const manager = randomUUID()
const newcomer = randomUUID()
const claims = (sub: string, role: string) => ({ sub, role: 'authenticated', tenant_id: tenant, tenant_role: role })

const addChange = (extra = '', values = '') =>
  client.query(
    `insert into payout_account_changes (tenant_id, bank_code, account_number, account_name, settlement_bank${extra})
     values ($1, 'GCB', '1234567890', 'New Name', 'GCB Bank'${values}) returning *`,
    [tenant],
  )

beforeAll(async () => {
  db = await startTestDb({
    // Payout columns and the live database's owner policy come from
    // migrations this harness doesn't replay.
    beforeExtraMigrations: `
      alter table tenants
        add column if not exists paystack_subaccount_code text,
        add column if not exists paystack_bank_code text,
        add column if not exists paystack_bank_account_no text,
        add column if not exists paystack_settlement_bank text,
        add column if not exists paystack_account_name text;
      create policy "owners_can_update_own_tenant" on tenants for update
        using (id = tenant_id() and tenant_role() = 'owner') with check (id = tenant_id());`,
    extraMigrationFiles: ['20240001000159_payout_change_protection.sql'],
  })
  client = db.client
  await client.query(`insert into auth.users (id) values ($1), ($2), ($3)`, [owner, manager, newcomer])
  await client.query(`insert into tenants (id, name, slug, paystack_subaccount_code) values ($1, 'Test Hotel', 'test-hotel', 'ACCT_old')`, [tenant])
  await client.query(`insert into tenant_members (tenant_id, user_id, role) values ($1, $2, 'owner'), ($1, $3, 'manager')`, [tenant, owner, manager])
})
afterAll(async () => { await db?.teardown() })

describe('payout_account_changes', () => {
  it('waits 72 hours by default and refuses anything shorter', async () => {
    await expect(addChange(', apply_after', `, now() + interval '71 hours'`)).rejects.toThrow(/payout_change_waits_72_hours/)
    await expect(addChange(', next_attempt_at', ', now()')).rejects.toThrow(/payout_change_waits_72_hours/)
    const { rows: [row] } = await addChange()
    expect(+row.apply_after - +row.requested_at).toBe(72 * 3_600_000)
    expect(row.status).toBe('pending')
  })

  it('allows one open change, and a new one after a cancel', async () => {
    await expect(addChange()).rejects.toThrow(/payout_account_changes_one_open/)
    await client.query(`update payout_account_changes set status = 'cancelled'`)
    await expect(addChange()).resolves.toBeTruthy()
  })

  it("can't be read or shortened from a browser session, even the owner's", async () => {
    for (const sql of ['select * from payout_account_changes', `update payout_account_changes set status = 'cancelled'`]) {
      await expect(db.asUser(claims(owner, 'owner'), async (c) => { await c.query(sql) })).rejects.toThrow(/permission denied/)
    }
  })
})

describe('direct database access with a stolen session', () => {
  it.each(['paystack_subaccount_code', 'paystack_bank_code', 'paystack_bank_account_no', 'paystack_settlement_bank', 'paystack_account_name'])(
    "can't write tenants.%s", async (column) => {
      await expect(db.asUser(claims(owner, 'owner'), async (c) => {
        await c.query(`update tenants set ${column} = 'attacker' where id = $1`, [tenant])
      })).rejects.toThrow(/Settings → Payouts/)
    })

  it('leaves other owner edits and the app itself alone', async () => {
    await db.asUser(claims(owner, 'owner'), async (c) => {
      expect((await c.query(`update tenants set name = 'Renamed' where id = $1`, [tenant])).rowCount).toBe(1)
    })
    await client.query('begin; set local role service_role')
    expect((await client.query(`update tenants set paystack_subaccount_code = 'ACCT_new' where id = $1`, [tenant])).rowCount).toBe(1)
    await client.query('rollback')
  })

  it.each([
    ['make itself owner', `update tenant_members set role = 'owner' where user_id = '${manager}'`],
    ['add another owner', `insert into tenant_members (tenant_id, user_id, role) values ('${tenant}', '${newcomer}', 'owner')`],
    ['demote the owner', `update tenant_members set role = 'receptionist' where user_id = '${owner}'`],
    ['switch the owner off', `update tenant_members set is_active = false where user_id = '${owner}'`],
    ['remove the owner', `delete from tenant_members where user_id = '${owner}'`],
  ])("a manager can't %s", async (_what, sql) => {
    await expect(db.asUser(claims(manager, 'manager'), async (c) => { await c.query(sql) })).rejects.toThrow(/Only an owner/)
    // A forged role claim changes nothing: the check reads the table.
    await expect(db.asUser(claims(manager, 'owner'), async (c) => { await c.query(sql) })).rejects.toThrow(/Only an owner/)
  })

  it('a manager can still add staff, and an owner another owner', async () => {
    const add = (role: string) => `insert into tenant_members (tenant_id, user_id, role) values ('${tenant}', '${newcomer}', '${role}')`
    await db.asUser(claims(manager, 'manager'), async (c) => { expect((await c.query(add('receptionist'))).rowCount).toBe(1) })
    await db.asUser(claims(owner, 'owner'), async (c) => { expect((await c.query(add('owner'))).rowCount).toBe(1) })
  })
})

describe('after migration 160', () => {
  beforeAll(async () => {
    await client.query(readFileSync(path.resolve(__dirname, '../../../../supabase/migrations/20240001000160_tenant_writes_and_bank_transfer_wait.sql'), 'utf8'))
  })

  it.each([
    ['plan', `plan = 'pro'`], ['status', `status = 'active'`], ['trial end', `trial_ends_at = now() + interval '10 years'`],
    ['name', `name = 'Renamed'`], ['payout account', `paystack_subaccount_code = 'attacker'`],
  ])("an owner's browser session can't write its %s directly", async (_what, set) => {
    await expect(db.asUser(claims(owner, 'owner'), async (c) => {
      await c.query(`update tenants set ${set} where id = $1`, [tenant])
    })).rejects.toThrow(/permission denied/)
  })

  it('but can still read its property, and the app can still write it', async () => {
    await db.asUser(claims(owner, 'owner'), async (c) => {
      expect((await c.query('select id from tenants')).rowCount).toBe(1)
    })
    await client.query('begin; set local role service_role')
    expect((await client.query(`update tenants set name = 'Renamed' where id = $1`, [tenant])).rowCount).toBe(1)
    await client.query('rollback')
  })

  it('a bank-transfer change waits too, beside a payout change, one of each', async () => {
    await client.query('delete from payout_account_changes')
    const add = (kind: string, bankCode: string | null) => client.query(
      `insert into payout_account_changes (tenant_id, kind, bank_code, account_number, account_name, settlement_bank)
       values ($1, $2, $3, '1234567890', 'Name', 'Bank') returning *`, [tenant, kind, bankCode])
    await add('payout', 'GCB')
    const { rows: [row] } = await add('bank_transfer', null)
    expect(+row.apply_after - +row.requested_at).toBe(72 * 3_600_000)
    await expect(add('bank_transfer', null)).rejects.toThrow(/payout_account_changes_one_open/)
    await expect(add('payout', null)).rejects.toThrow(/payout_change_has_bank_code/)
  })
})
