import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { getServerTenantId } from '@/lib/auth/tenant'
import { requireTenantRole } from '@/lib/auth/tenant-role'
import { fetchBanks, fetchSubaccount } from '@/lib/paystack'
import {
  getOpenPayoutChange,
  logPayoutEvent,
  notifyPayoutOwners,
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

/** Only an owner decides where the property's booking money goes. */
async function requireOwner(tenantId: string) {
  const caller = await requireTenantRole(tenantId, ['owner', 'manager'])
  if (caller instanceof NextResponse) return caller
  if (caller.role !== 'owner') {
    return NextResponse.json({ error: 'Only the owner can change the payout account.' }, { status: 403 })
  }
  return caller
}

// POST /api/settings/payouts/subaccount → connect a bank account, or ask to change it
//
// The first account connects at once: no payments go anywhere yet. After
// that, a different account waits 72 hours (lib/payouts/change.ts).
export async function POST(req: NextRequest) {
  const tenantId = await getServerTenantId()
  if (!tenantId) return NextResponse.json({ error: 'No tenant context' }, { status: 401 })

  const caller = await requireOwner(tenantId)
  if (caller instanceof NextResponse) return caller

  const body = await req.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 422 })
  }

  const admin = (await createTenantAdminClientFromHeaders()) as any

  const { data: tenant } = await admin
    .from('tenants')
    .select('id, paystack_subaccount_code, paystack_bank_code, paystack_bank_account_no')
    .eq('id', tenantId)
    .single()
  if (!tenant) return NextResponse.json({ error: 'Tenant not found' }, { status: 404 })

  try {
    // The bank's real name, from Paystack: the alert must not repeat
    // whatever name the request came with.
    const bank = (await fetchBanks({ country: 'ghana', currency: 'GHS' })).find((b) => b.code === parsed.data.bank_code)
    if (!bank) return NextResponse.json({ error: 'Choose a bank from the list.' }, { status: 422 })
    const account = { ...parsed.data, settlement_bank: bank.name }
    const label = `${bank.name} ending ${account.account_number.slice(-4)}`

    const sameAccount =
      tenant.paystack_bank_code === account.bank_code && tenant.paystack_bank_account_no === account.account_number

    if (!tenant.paystack_subaccount_code || sameAccount) {
      const code = await savePayoutAccount(admin, tenantId, account)
      if (!sameAccount) {
        await logPayoutEvent(admin, tenantId, caller.userId, 'payout_account.connected', `Payout account connected: ${label}`)
        await notifyPayoutOwners(admin, tenantId, 'connected', account)
          .catch((err) => console.error('[payouts] owner alert failed', err))
      }
      return NextResponse.json({ ok: true, subaccount_code: code, pending: null })
    }

    const { data: change, error } = await admin
      .from('payout_account_changes')
      .insert({
        requested_by:    caller.userId,
        bank_code:       account.bank_code,
        account_number:  account.account_number,
        account_name:    account.account_name,
        settlement_bank: account.settlement_bank,
      })
      .select('id, apply_after')
      .single()
    if (error?.code === '23505') {
      return NextResponse.json({ error: 'A change is already waiting. Cancel it first.' }, { status: 409 })
    }
    if (error) throw new Error(error.message)

    // The wait only protects an owner who hears about it, so a change
    // nobody could be told about doesn't go ahead.
    const told = await notifyPayoutOwners(admin, tenantId, 'requested', account, change.apply_after).catch(() => 0)
    if (told === 0) {
      await admin
        .from('payout_account_changes')
        .update({ status: 'cancelled', closed_at: new Date().toISOString(), last_error: 'No owner could be emailed' })
        .eq('id', change.id)
      return NextResponse.json(
        { error: "We couldn't email you about this change, so nothing was changed. Please try again later." },
        { status: 502 },
      )
    }

    await logPayoutEvent(admin, tenantId, caller.userId, 'payout_account.requested', `Payout account change requested: ${label}`)
    return NextResponse.json({ ok: true, pending: await getOpenPayoutChange(admin, tenantId) }, { status: 202 })
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? 'Failed to save payout account' }, { status: 502 })
  }
}

// DELETE /api/settings/payouts/subaccount → cancel the waiting change
export async function DELETE() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return NextResponse.json({ error: 'No tenant context' }, { status: 401 })

  const caller = await requireOwner(tenantId)
  if (caller instanceof NextResponse) return caller

  const admin = (await createTenantAdminClientFromHeaders()) as any
  const { data: cancelled, error } = await admin
    .from('payout_account_changes')
    .update({ status: 'cancelled', closed_at: new Date().toISOString(), closed_by: caller.userId })
    .eq('status', 'pending')
    .select('settlement_bank, account_number')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!cancelled?.length) {
    return NextResponse.json({ error: 'There is no waiting change to cancel.' }, { status: 409 })
  }

  const account = cancelled[0]
  await logPayoutEvent(admin, tenantId, caller.userId, 'payout_account.cancelled',
    `Payout account change cancelled: ${account.settlement_bank} ending ${account.account_number.slice(-4)}`)
  await notifyPayoutOwners(admin, tenantId, 'cancelled', account)
    .catch((err) => console.error('[payouts] owner alert failed', err))
  return NextResponse.json({ ok: true })
}
