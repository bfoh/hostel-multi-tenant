import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { getServerTenantId } from '@/lib/auth/tenant'
import { requireOwner, requireTenantRole } from '@/lib/auth/tenant-role'
import { fetchBanks, fetchSubaccount } from '@/lib/paystack'
import {
  announcePayoutEvent,
  cancelPayoutChange,
  getOpenPayoutChange,
  requestPayoutChange,
  savePayoutAccount,
} from '@/lib/payouts/change'

const schema = z.object({
  bank_code:       z.string().min(1),
  account_number:  z.string().min(5).max(20),
  account_name:    z.string().min(2).max(200),
  settlement_bank: z.string().min(1).max(200),  // bank name (display)
})

// GET /api/settings/payouts/subaccount → current subaccount state
export async function GET() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return NextResponse.json({ error: 'No tenant context' }, { status: 401 })

  const role = await requireTenantRole(tenantId, ['owner', 'manager'])
  if (role instanceof NextResponse) return role

  const admin = await createTenantAdminClientFromHeaders()
  const { data: tenant, error } = await admin
    .from('tenants')
    .select(`
      paystack_subaccount_code,
      paystack_bank_code,
      paystack_bank_account_no,
      paystack_settlement_bank,
      paystack_account_name,
      paystack_connected_at
    `)
    .eq('id', tenantId)
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // If connected, fetch live status from Paystack to detect disabled/inactive subaccounts
  let paystackStatus: { active: boolean } | null = null
  if (tenant?.paystack_subaccount_code) {
    try {
      const sa = await fetchSubaccount(tenant.paystack_subaccount_code)
      paystackStatus = { active: sa.active }
    } catch {
      paystackStatus = null
    }
  }

  return NextResponse.json({
    connected:          !!tenant?.paystack_subaccount_code,
    subaccount_code:    tenant?.paystack_subaccount_code ?? null,
    bank_code:          tenant?.paystack_bank_code ?? null,
    account_number:     tenant?.paystack_bank_account_no ?? null,
    settlement_bank:    tenant?.paystack_settlement_bank ?? null,
    account_name:       tenant?.paystack_account_name ?? null,
    connected_at:       tenant?.paystack_connected_at ?? null,
    paystack_status:    paystackStatus,
    pending:            await getOpenPayoutChange(admin as any, tenantId).catch(() => null),
  })
}

const OWNER_ONLY = 'Only the owner can change the payout account.'

// POST /api/settings/payouts/subaccount → connect a bank account, or ask to change it
//
// A property's first account works at once. Once guests can already pay it,
// online or by bank transfer, a new payout account waits 72 hours
// (lib/payouts/change.ts).
export async function POST(req: NextRequest) {
  const tenantId = await getServerTenantId()
  if (!tenantId) return NextResponse.json({ error: 'No tenant context' }, { status: 401 })

  const caller = await requireOwner(tenantId, OWNER_ONLY)
  if (caller instanceof NextResponse) return caller

  const body = await req.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 422 })
  }

  const admin = (await createTenantAdminClientFromHeaders()) as any

  const { data: tenant } = await admin
    .from('tenants')
    .select('id, paystack_subaccount_code, paystack_bank_code, paystack_bank_account_no, bank_account_number')
    .eq('id', tenantId)
    .single()
  if (!tenant) return NextResponse.json({ error: 'Tenant not found' }, { status: 404 })

  try {
    // The bank's real name, from Paystack: the alert must not repeat
    // whatever name the request came with.
    const bank = (await fetchBanks({ country: 'ghana', currency: 'GHS' })).find((b) => b.code === parsed.data.bank_code)
    if (!bank) return NextResponse.json({ error: 'Choose a bank from the list.' }, { status: 422 })
    const account = { ...parsed.data, settlement_bank: bank.name }

    const firstAccount = !tenant.paystack_subaccount_code && !tenant.bank_account_number
    const sameAccount =
      tenant.paystack_bank_code === account.bank_code && tenant.paystack_bank_account_no === account.account_number

    if (firstAccount || sameAccount) {
      const code = await savePayoutAccount(admin, tenantId, account)
      if (!sameAccount) await announcePayoutEvent(admin, tenantId, caller.userId, 'payout', 'connected', account)
      return NextResponse.json({ ok: true, subaccount_code: code, pending: null })
    }

    const result = await requestPayoutChange(admin, tenantId, caller.userId, 'payout', account)
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json({ ok: true, ...result }, { status: 202 })
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? 'Failed to save payout account' }, { status: 502 })
  }
}

// DELETE /api/settings/payouts/subaccount → cancel the waiting change
export async function DELETE() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return NextResponse.json({ error: 'No tenant context' }, { status: 401 })

  const caller = await requireOwner(tenantId, OWNER_ONLY)
  if (caller instanceof NextResponse) return caller

  const admin = (await createTenantAdminClientFromHeaders()) as any
  if (!(await cancelPayoutChange(admin, tenantId, caller.userId, 'payout'))) {
    return NextResponse.json({ error: 'There is no waiting change to cancel.' }, { status: 409 })
  }
  return NextResponse.json({ ok: true })
}
