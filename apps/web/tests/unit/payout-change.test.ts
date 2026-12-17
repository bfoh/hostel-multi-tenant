/**
 * Changing where a property's guest payments go, by payout account or by
 * bank-transfer details: owner only, at once for the property's first
 * account and after 72 hours for any other, every owner told straight away,
 * and a cancel that works. The wait itself is enforced by migration 159
 * (tests/db/payout-change-protection.test.ts). Paystack, email, SMS and
 * Supabase are mocked.
 */
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const TENANT = 'a0000000-0000-4000-8000-00000000000a'
const OLD = { bank_code: 'GCB', account_number: '1111111111' }
const NEW = { bank_code: 'ECO', account_number: '2222222222', account_name: 'Ama B', settlement_bank: 'GCB Bank (your current bank)' }

const NO_BANK = {
  bank_name: null, bank_branch: null, bank_account_name: null, bank_account_number: null,
  bank_swift_code: null, bank_instructions: null, bank_deposits_enabled: false,
}
const SAVED = { ...NO_BANK, bank_name: 'GCB Bank', bank_account_name: 'Test Hotel', bank_account_number: '111 222 3333', bank_deposits_enabled: true }
const TRANSFER = { ...NO_BANK, bank_name: 'Ecobank', bank_account_name: 'Ama B', bank_account_number: '444 555 6666', bank_deposits_enabled: undefined }

let role = 'owner'
let connected = true
let bank: Record<string, unknown> = {}
let changes: any[] = []
let emailOk = true
let paystackFails = false
let emails: { to: string; subject: string; html: string }[] = []
let texts: { to: string[]; message: string }[] = []
let tenantWrites: any[] = []

vi.mock('next/headers', () => ({
  headers: async () => ({ get: (k: string) => (k === 'x-tenant-id' ? TENANT : null) }),
  cookies: async () => ({ get: () => undefined }),
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'u-owner' } } }) } }),
}))
vi.mock('@/lib/email', () => ({
  adminAlertHtml: (o: any) => JSON.stringify(o),
  sendEmail: async (m: any) => { emails.push(m); return { ok: emailOk } },
}))
vi.mock('@/lib/sms', () => ({ sendBulkSms: async (to: string[], message: string) => { texts.push({ to, message }) } }))
const paystack = {
  fetchBanks: vi.fn(async () => [{ name: 'GCB Bank', code: 'GCB' }, { name: 'Ecobank Ghana', code: 'ECO' }]),
  fetchSubaccount: vi.fn(async () => ({ active: true })),
  createSubaccount: vi.fn(async () => ({ subaccount_code: 'ACCT_new' })),
  updateSubaccount: vi.fn(async () => {
    if (paystackFails) throw new Error('Account details are invalid')
    return { subaccount_code: 'ACCT_old' }
  }),
}
vi.mock('@/lib/paystack', () => paystack)

// Enough of supabase-js for these tables: filters apply, updates change rows.
function query(table: string) {
  const tests: ((r: any) => boolean)[] = []
  let patch: any = null
  let inserted: any = null
  const source = (): any[] =>
    table === 'payout_account_changes' ? changes
    : table === 'tenants' ? [{
        id: TENANT, name: 'Test Hotel', slug: 'test-hotel', contact_email: 'desk@example.com', contact_phone: '0200000000',
        paystack_subaccount_code: connected ? 'ACCT_old' : null,
        paystack_bank_code: connected ? OLD.bank_code : null,
        paystack_bank_account_no: connected ? OLD.account_number : null,
        ...NO_BANK, ...bank,
      }]
    : table === 'tenant_members' ? [{ user_id: 'u-owner', role, is_active: true, tenant_id: TENANT, staff_profiles: [{ phone: '0244111111' }] }]
    : []
  const run = () => {
    if (inserted) return inserted
    const rows = source().filter((r) => tests.every((t) => t(r)))
    if (patch) {
      if (table === 'tenants') tenantWrites.push(patch)
      rows.forEach((r) => Object.assign(r, patch))
    }
    return { data: rows, error: null }
  }
  const one = async () => { const r = run(); return { data: Array.isArray(r.data) ? r.data[0] ?? null : r.data, error: r.error } }
  const b: any = {
    select: () => b, order: () => b, limit: () => b,
    eq: (k: string, v: unknown) => { if (k !== 'id' || table !== 'tenants') tests.push((r) => r[k] === undefined || r[k] === v); return b },
    in: (k: string, v: unknown[]) => { tests.push((r) => v.includes(r[k])); return b },
    lte: (k: string, v: string) => { tests.push((r) => r[k] <= v); return b },
    maybeSingle: one, single: one,
    update: (row: any) => { patch = row; return b },
    insert: (row: any) => {
      if (table === 'payout_account_changes') {
        if (changes.some((c) => c.kind === row.kind && ['pending', 'applying'].includes(c.status))) inserted = { data: null, error: { code: '23505', message: 'duplicate' } }
        else {
          const at = new Date(Date.now() + 72 * 3_600_000).toISOString()
          const full = { id: `c${changes.length + 1}`, tenant_id: TENANT, status: 'pending', attempts: 0, requested_at: new Date().toISOString(), apply_after: at, next_attempt_at: at, ...row }
          changes.push(full)
          inserted = { data: full, error: null }
        }
      } else inserted = { data: row, error: null }
      return b
    },
    then: (res: any, rej: any) => Promise.resolve(run()).then(res, rej),
  }
  return b
}
const client = { from: query, auth: { admin: { getUserById: async () => ({ data: { user: { email: 'owner@example.com' } } }) } } }
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => client }))
vi.mock('@/lib/supabase/tenant-admin', () => ({ createTenantAdminClientFromHeaders: async () => client }))

const route = () => import('@/app/api/settings/payouts/subaccount/route')
const ask = async (body: any = NEW) =>
  (await route()).POST(new NextRequest('https://t.test/api', { method: 'POST', body: JSON.stringify(body) }))
const bankRoute = () => import('@/app/api/settings/bank-transfer/route')
const askBank = async (body: any = TRANSFER) =>
  (await bankRoute()).PUT(new NextRequest('https://t.test/api', { method: 'PUT', body: JSON.stringify(body) }))
const runJob = async () => (await import('@/lib/payouts/change')).applyDuePayoutChanges()
const makeDue = () => changes.forEach((c) => { c.next_attempt_at = new Date(Date.now() - 1000).toISOString() })

beforeEach(() => {
  role = 'owner'; connected = true; bank = {}; changes = []; emailOk = true; paystackFails = false
  emails = []; texts = []; tenantWrites = []
  Object.values(paystack).forEach((f) => f.mockClear())
})

describe('asking for a different account', () => {
  it('waits, and leaves Paystack and the current account alone', async () => {
    const res = await ask()
    expect(res.status).toBe(202)
    expect((await res.json()).pending).toMatchObject({ settlement_bank: 'Ecobank Ghana', account_last4: '2222' })
    expect(paystack.updateSubaccount).not.toHaveBeenCalled()
    expect(tenantWrites).toEqual([])
  })

  it("tells the owner's own sign-in email and the property, by email and SMS, with the real bank name", async () => {
    await ask()
    expect(emails.map((e) => e.to).sort()).toEqual(['desk@example.com', 'owner@example.com'])
    expect(texts[0].to.sort()).toEqual(['0200000000', '0244111111'])
    for (const text of [emails[0].html, texts[0].message]) {
      expect(text).toContain('Ecobank Ghana, ending 2222')
      expect(text).not.toContain('your current bank')
      expect(text).not.toContain(NEW.account_number)
    }
  })

  it('goes no further when no owner could be emailed', async () => {
    emailOk = false
    expect((await ask()).status).toBe(502)
    expect(changes[0].status).toBe('cancelled')
  })

  it('refuses a second change while one waits', async () => {
    await ask()
    expect((await ask({ ...NEW, account_number: '3333333333' })).status).toBe(409)
    expect(changes).toHaveLength(1)
  })

  it('refuses a bank that Paystack does not list', async () => {
    expect((await ask({ ...NEW, bank_code: 'XXX' })).status).toBe(422)
    expect(changes).toEqual([])
  })

  it('refuses a manager, who can still see the account', async () => {
    role = 'manager'
    expect((await ask()).status).toBe(403)
    expect((await (await route()).DELETE()).status).toBe(403)
    expect((await (await route()).GET()).status).toBe(200)
    expect(changes).toEqual([])
  })
})

describe('no wait is needed', () => {
  it('for the first account, which the owner is still told about', async () => {
    connected = false
    expect((await ask()).status).toBe(200)
    expect(paystack.createSubaccount).toHaveBeenCalledOnce()
    expect(changes).toEqual([])
    expect(emails).toHaveLength(2)
  })

  it('but a first payout account waits when guests already pay by bank transfer', async () => {
    connected = false
    bank = SAVED
    expect((await ask()).status).toBe(202)
    expect(paystack.createSubaccount).not.toHaveBeenCalled()
  })

  it('for saving the same account again', async () => {
    expect((await ask({ ...NEW, ...OLD })).status).toBe(200)
    expect(paystack.updateSubaccount).toHaveBeenCalledOnce()
    expect(changes).toEqual([])
    expect(emails).toEqual([])
  })
})

describe('after asking', () => {
  it('an owner can cancel, and it is never applied', async () => {
    await ask()
    expect((await (await route()).DELETE()).status).toBe(200)
    makeDue()
    expect(await runJob()).toEqual({ applied: 0, failed: 0 })
    expect(paystack.updateSubaccount).not.toHaveBeenCalled()
    expect((await (await route()).DELETE()).status).toBe(409)
  })

  it('nothing is applied before the 72 hours are over', async () => {
    await ask()
    expect(await runJob()).toEqual({ applied: 0, failed: 0 })
    expect(tenantWrites).toEqual([])
  })

  it('it is applied once when due, and the owner is told again', async () => {
    await ask(); makeDue(); emails = []
    expect(await runJob()).toEqual({ applied: 1, failed: 0 })
    expect(tenantWrites[0]).toMatchObject({ paystack_bank_account_no: '2222222222', paystack_settlement_bank: 'Ecobank Ghana' })
    expect(emails[0].subject).toContain('has changed')
    makeDue()
    expect(await runJob()).toEqual({ applied: 0, failed: 0 })
  })

  it('retries when Paystack refuses, then gives up and says so', async () => {
    await ask(); emails = []; paystackFails = true
    for (let i = 0; i < 4; i++) { makeDue(); expect(await runJob()).toEqual({ applied: 0, failed: 0 }) }
    expect(emails).toEqual([])
    makeDue()
    expect(await runJob()).toEqual({ applied: 0, failed: 1 })
    expect(changes[0]).toMatchObject({ status: 'failed', last_error: 'Account details are invalid' })
    expect(emails[0].subject).toContain("couldn't be changed")
    expect(tenantWrites).toEqual([])
  })
})

describe('bank-transfer details', () => {
  it("work at once as the property's first account, and deposits switch on", async () => {
    connected = false
    expect((await askBank()).status).toBe(200)
    expect(tenantWrites).toEqual([expect.objectContaining({ bank_account_number: '444 555 6666', bank_deposits_enabled: true })])
    expect(emails).toHaveLength(2)
  })

  it("wait when there is already a payout account, so they can't be used to get round its wait", async () => {
    const res = await askBank()
    expect(res.status).toBe(202)
    expect((await res.json()).pending).toMatchObject({ settlement_bank: 'Ecobank', account_last4: '6666' })
    expect(tenantWrites).toEqual([])
    makeDue()
    expect(await runJob()).toEqual({ applied: 1, failed: 0 })
    expect(tenantWrites).toEqual([expect.objectContaining({ bank_name: 'Ecobank', bank_deposits_enabled: true })])
    expect(paystack.updateSubaccount).not.toHaveBeenCalled()
  })

  it.each([
    ['the account number', { bank_account_number: '999 999 9999' }],
    ['the account name', { bank_account_name: 'Someone Else' }],
    ['only the instructions', { bank_instructions: 'Send to 024 000 0000 instead' }],
  ])('wait when %s changes', async (_what, change) => {
    bank = SAVED
    expect((await askBank({ ...SAVED, bank_deposits_enabled: undefined, ...change })).status).toBe(202)
    expect(tenantWrites).toEqual([])
    makeDue()
    await runJob()
    expect(tenantWrites[0]).toMatchObject(change)
    expect(tenantWrites[0]).not.toHaveProperty('bank_deposits_enabled')
  })

  it("can't be cleared first to look like a new property", async () => {
    bank = SAVED
    expect((await askBank(NO_BANK)).status).toBe(422)
    expect(tenantWrites).toEqual([])
  })

  it('switch off at once, with nothing else to wait for', async () => {
    bank = SAVED
    expect((await askBank({ ...SAVED, bank_deposits_enabled: false })).status).toBe(200)
    expect(tenantWrites).toEqual([{ bank_deposits_enabled: false }])
    expect(changes).toEqual([])
  })

  it("stay off when the owner asked for them to be off", async () => {
    connected = false
    await askBank({ ...TRANSFER, bank_deposits_enabled: false })
    expect(tenantWrites[0]).not.toHaveProperty('bank_deposits_enabled')
  })

  it('refuse anyone but the owner', async () => {
    for (const r of ['manager', 'receptionist', 'accountant']) {
      role = r
      expect((await askBank()).status).toBe(403)
      expect((await (await bankRoute()).DELETE()).status).toBe(403)
    }
    expect(changes).toEqual([])
  })

  it('cancel separately from a payout change', async () => {
    await ask()
    await askBank()
    expect((await (await bankRoute()).DELETE()).status).toBe(200)
    expect(changes.map((c) => [c.kind, c.status])).toEqual([['payout', 'pending'], ['bank_transfer', 'cancelled']])
  })

  it('show a typed bank name as text in the alert, never as HTML', async () => {
    await askBank({ ...TRANSFER, bank_name: '<b>Ecobank</b>' })
    expect(emails[0].html).toContain('&lt;b&gt;Ecobank&lt;/b&gt;, ending 6666')
    expect(emails[0].html).not.toContain('<b>')
  })

  it("can't be changed through the general settings save any more", async () => {
    const { PATCH } = await import('@/app/api/settings/branding/route')
    await PATCH(new NextRequest('https://t.test/api', { method: 'PATCH', body: JSON.stringify({ ...TRANSFER, currency: 'GHS' }) }))
    expect(tenantWrites).toEqual([{ currency: 'GHS' }])
  })
})
