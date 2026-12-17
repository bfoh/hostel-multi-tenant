import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'

import { getServerTenantId } from '@/lib/auth/tenant'
import { requireOwner } from '@/lib/auth/tenant-role'
import {
  announcePayoutEvent,
  cancelPayoutChange,
  requestPayoutChange,
  saveBankTransferDetails,
} from '@/lib/payouts/change'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'

// The bank details shown to guests who pay by bank transfer (migration 055).
const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null)
const schema = z.object({
  bank_name:             text(120),
  bank_branch:           text(120),
  bank_account_name:     text(120),
  bank_account_number:   text(40).refine((v) => !v || (/^[0-9 -]+$/.test(v) && v.replace(/\D/g, '').length >= 6), 'Account number must be 6+ digits'),
  bank_swift_code:       text(11).refine((v) => !v || /^[A-Z0-9]{8}([A-Z0-9]{3})?$/.test(v), 'Invalid SWIFT/BIC'),
  bank_instructions:     text(280),
  // Sent only when the owner used the switch.
  bank_deposits_enabled: z.boolean().optional(),
})

const DETAIL_FIELDS = [
  'bank_name', 'bank_branch', 'bank_account_name', 'bank_account_number', 'bank_swift_code', 'bank_instructions',
] as const

const OWNER_ONLY = 'Only the owner can change bank deposit details.'

/**
 * PUT /api/settings/bank-transfer → save the details, or ask to change them
 *
 * Switching deposits on or off works at once. The details work at once only
 * as the property's first account of any kind; otherwise they wait 72 hours
 * (lib/payouts/change.ts), including the free-text instructions, which can
 * carry an account number too.
 */
export async function PUT(req: NextRequest) {
  const tenantId = await getServerTenantId()
  if (!tenantId) return NextResponse.json({ error: 'No tenant context' }, { status: 401 })

  const caller = await requireOwner(tenantId, OWNER_ONLY)
  if (caller instanceof NextResponse) return caller

  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Check the details and try again.' }, { status: 422 })
  }
  const { bank_deposits_enabled: enabled, ...input } = parsed.data

  const admin = (await createTenantAdminClientFromHeaders()) as any
  const { data: current } = await admin
    .from('tenants')
    .select(`${DETAIL_FIELDS.join(', ')}, bank_deposits_enabled, paystack_subaccount_code`)
    .eq('id', tenantId)
    .single()
  if (!current) return NextResponse.json({ error: 'Property not found' }, { status: 404 })

  const changed = DETAIL_FIELDS.some((f) => (current[f] || null) !== input[f])
  if ((changed || enabled) && !(input.bank_name && input.bank_account_name && input.bank_account_number)) {
    return NextResponse.json(
      { error: 'Fill in the bank name, account name and account number. To stop bank deposits, switch them off.' },
      { status: 422 },
    )
  }

  try {
    if (enabled !== undefined && enabled !== current.bank_deposits_enabled && current.bank_account_number) {
      const { error } = await admin.from('tenants').update({ bank_deposits_enabled: enabled }).eq('id', tenantId)
      if (error) throw new Error(error.message)
    }
    if (!changed) return NextResponse.json({ ok: true, pending: null })

    const account = {
      settlement_bank: input.bank_name!,
      account_name:    input.bank_account_name!,
      account_number:  input.bank_account_number!,
      details: {
        bank_branch:       input.bank_branch,
        bank_swift_code:   input.bank_swift_code,
        bank_instructions: input.bank_instructions,
        // New details switch deposits on unless the owner chose off.
        ...(current.bank_account_number ? {} : { enable: enabled !== false }),
      },
    }

    if (!current.bank_account_number && !current.paystack_subaccount_code) {
      await saveBankTransferDetails(admin, tenantId, account)
      await announcePayoutEvent(admin, tenantId, caller.userId, 'bank_transfer', 'connected', account)
      return NextResponse.json({ ok: true, pending: null })
    }

    const result = await requestPayoutChange(admin, tenantId, caller.userId, 'bank_transfer', account)
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json({ ok: true, ...result }, { status: 202 })
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? 'Failed to save bank details' }, { status: 500 })
  }
}

// DELETE /api/settings/bank-transfer → cancel the waiting change
export async function DELETE() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return NextResponse.json({ error: 'No tenant context' }, { status: 401 })

  const caller = await requireOwner(tenantId, OWNER_ONLY)
  if (caller instanceof NextResponse) return caller

  const admin = (await createTenantAdminClientFromHeaders()) as any
  if (!(await cancelPayoutChange(admin, tenantId, caller.userId, 'bank_transfer'))) {
    return NextResponse.json({ error: 'There is no waiting change to cancel.' }, { status: 409 })
  }
  return NextResponse.json({ ok: true })
}
