/**
 * Migration 164, parts 1 and 2: a pending payment is logged as submitted,
 * not recorded; conversations remember who sent the last message.
 * (Part 3 rebuilds compute_daily_report, which needs the whole reporting
 * stack, so it is not replayed here.)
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

const SQL = readFileSync(
  join(__dirname, '../../../../supabase/migrations/20240001000164_pending_payment_audit_inbox_sender_maintenance_open.sql'),
  'utf8',
)
const part = (from: string, to: string) => SQL.slice(SQL.indexOf(from), SQL.indexOf(to))

beforeAll(async () => {
  db = await startTestDb()
  client = db.client
  // Stand-ins: audit_log as the trigger writes it, and a payments-shaped table.
  await client.query(`
    create table audit_log (
      id bigserial primary key, tenant_id uuid, action text, entity_type text, entity_id uuid,
      description text, old_values jsonb, new_values jsonb
    );
    create table pay_stub (id uuid primary key default gen_random_uuid(), tenant_id uuid, amount int, method text, status text);
  `)
  tenantId = randomUUID()
  await client.query(`insert into tenants (id, name, slug) values ($1, 'Test', $2)`, [tenantId, `t-${tenantId.slice(0, 8)}`])

  // Messages written before the migration, so the backfill has work to do.
  const u1 = randomUUID(), u2 = randomUUID()
  await client.query(`insert into auth.users (id) values ($1), ($2)`, [u1, u2])
  const conv = randomUUID()
  await client.query(`insert into conversations (id, tenant_id, type) values ($1, $2, 'group')`, [conv, tenantId])
  await client.query(`insert into messages (conversation_id, tenant_id, sender_id, body, created_at) values ($1, $2, $3, 'first', now() - interval '2 minutes')`, [conv, tenantId, u1])
  await client.query(`insert into messages (conversation_id, tenant_id, sender_id, body, created_at) values ($1, $2, $3, 'second', now() - interval '1 minute')`, [conv, tenantId, u2])
  Object.assign(globalThis, { __conv: conv, __u1: u1, __u2: u2 })

  await client.query(part('-- ── 1. Payment audit trigger', '-- ── 2. Inbox'))
  await client.query(`create trigger t after insert or update on pay_stub for each row execute function trg_audit_payment()`)
  await client.query(part('-- ── 2. Inbox', '-- ── 3. Daily report'))
}, 120_000)

afterAll(async () => { await db?.teardown() })

describe('migration 164', () => {
  it('logs a pending bank transfer as submitted, waiting for approval', async () => {
    const { rows } = await client.query(
      `insert into pay_stub (tenant_id, amount, method, status) values ($1, 650000, 'bank_draft', 'pending') returning id`, [tenantId])
    const log = await client.query(`select action, description from audit_log where entity_id = $1`, [rows[0].id])
    expect(log.rows).toEqual([{ action: 'payment.submitted', description: 'Bank transfer of GHS 6500.00 submitted, waiting for approval' }])
  })

  it('logs a pending mobile money charge as started, not confirmed', async () => {
    const { rows } = await client.query(
      `insert into pay_stub (tenant_id, amount, method, status) values ($1, 1000, 'momo_mtn', 'pending') returning id`, [tenantId])
    const log = await client.query(`select action, description from audit_log where entity_id = $1`, [rows[0].id])
    expect(log.rows[0]).toEqual({ action: 'payment.submitted', description: 'Payment of GHS 10.00 started via momo_mtn, not yet confirmed' })
  })

  it('still logs a paid payment as recorded, and status changes as before', async () => {
    const { rows } = await client.query(
      `insert into pay_stub (tenant_id, amount, method, status) values ($1, 5000, 'cash', 'success') returning id`, [tenantId])
    await client.query(`update pay_stub set status = 'reversed' where id = $1`, [rows[0].id])
    const log = await client.query(`select action, description from audit_log where entity_id = $1 order by id`, [rows[0].id])
    expect(log.rows).toEqual([
      { action: 'payment.recorded', description: 'Payment of GHS 50.00 recorded via cash' },
      { action: 'payment.status_changed', description: 'Payment status changed from success to reversed' },
    ])
  })

  it('backfills and then keeps the last sender of each conversation', async () => {
    const g = globalThis as any
    const before = await client.query(`select last_message_sender_id from conversations where id = $1`, [g.__conv])
    expect(before.rows[0].last_message_sender_id).toBe(g.__u2)
    await client.query(`insert into messages (conversation_id, tenant_id, sender_id, body) values ($1, $2, $3, 'third')`, [g.__conv, tenantId, g.__u1])
    const after = await client.query(`select last_message_sender_id, last_message_preview from conversations where id = $1`, [g.__conv])
    expect(after.rows[0]).toEqual({ last_message_sender_id: g.__u1, last_message_preview: 'third' })
  })
})
