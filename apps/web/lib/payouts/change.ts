import type { SupabaseClient } from '@supabase/supabase-js'

import { BRAND_NAME, CONTACT_EMAIL } from '@/lib/brand'
import { adminAlertHtml, sendEmail } from '@/lib/email'
import { createSubaccount, updateSubaccount } from '@/lib/paystack'
import { sendBulkSms } from '@/lib/sms'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * Changes to the bank account that receives a property's guest payments.
 *
 * A stolen login must not be able to redirect payments before the owner
 * notices, so a change waits 72 hours (enforced by migration 159), every
 * owner is told at once, and any owner can cancel it. The old account keeps
 * receiving payments until the change is applied.
 */

type Admin = SupabaseClient<any>

export interface PayoutAccount {
  bank_code: string
  account_number: string
  account_name: string
  settlement_bank: string
}

export interface OpenPayoutChange {
  id: string
  settlement_bank: string
  account_last4: string
  requested_at: string
  apply_after: string
}

const MAX_ATTEMPTS = 5
const RETRY_MINUTES = 15

const last4 = (accountNumber: string) => accountNumber.slice(-4)

/** "Sun 20 December 2026, 19:24", in Ghana time. */
export function formatPayoutTime(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short', day: 'numeric', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra',
  }).format(new Date(iso))
}

/** The change waiting for this property, if any. */
export async function getOpenPayoutChange(admin: Admin, tenantId: string): Promise<OpenPayoutChange | null> {
  const { data, error } = await admin
    .from('payout_account_changes')
    .select('id, settlement_bank, account_number, requested_at, apply_after')
    .eq('tenant_id', tenantId)
    .in('status', ['pending', 'applying'])
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return null
  const { account_number, ...change } = data
  return { ...change, account_last4: last4(account_number) }
}

/** Point the property's Paystack subaccount at this bank account, now. */
export async function savePayoutAccount(admin: Admin, tenantId: string, account: PayoutAccount): Promise<string> {
  const { data: tenant, error } = await admin
    .from('tenants')
    .select('name, contact_email, contact_phone, paystack_subaccount_code')
    .eq('id', tenantId)
    .single()
  if (error || !tenant) throw new Error(error?.message ?? 'Property not found')

  const createFresh = async () => (await createSubaccount({
    businessName:         tenant.name,
    bankCode:             account.bank_code,
    accountNumber:        account.account_number,
    percentageCharge:     0,
    primaryContactEmail:  tenant.contact_email ?? undefined,
    primaryContactPhone:  tenant.contact_phone ?? undefined,
    primaryContactName:   tenant.name,
    description:          `GH Hostels payouts for ${tenant.name}`,
    metadata:             { tenant_id: tenantId },
  })).subaccount_code

  let subaccountCode: string
  if (tenant.paystack_subaccount_code) {
    // Subaccount codes are key-scoped in Paystack: a code minted with
    // sk_test_ doesn't exist under sk_live_ and vice versa. If the stored
    // code isn't recognised by the current key, create a fresh subaccount.
    try {
      subaccountCode = (await updateSubaccount(tenant.paystack_subaccount_code, {
        bankCode:         account.bank_code,
        accountNumber:    account.account_number,
        percentageCharge: 0,
        active:           true,
      })).subaccount_code
    } catch (err: any) {
      const msg = String(err?.message ?? '').toLowerCase()
      const stale = ['not found', 'invalid subaccount', 'does not exist', 'no record'].some((s) => msg.includes(s))
      if (!stale) throw err
      subaccountCode = await createFresh()
    }
  } else {
    subaccountCode = await createFresh()
  }

  const { error: updateErr } = await admin
    .from('tenants')
    .update({
      paystack_subaccount_code:  subaccountCode,
      paystack_bank_code:        account.bank_code,
      paystack_bank_account_no:  account.account_number,
      paystack_settlement_bank:  account.settlement_bank,
      paystack_account_name:     account.account_name,
      paystack_connected_at:     new Date().toISOString(),
    })
    .eq('id', tenantId)
  if (updateErr) throw new Error(updateErr.message)
  return subaccountCode
}

/** Audit-log entry. Never holds a full account number. */
export async function logPayoutEvent(admin: Admin, tenantId: string, actorId: string | null, action: string, description: string) {
  const { error } = await admin.from('audit_log').insert({
    tenant_id: tenantId, actor_id: actorId, action, entity_type: 'payout_account', description,
  })
  if (error) console.error('[payouts] audit log failed', action, error.message)
}

type Notice = 'connected' | 'requested' | 'cancelled' | 'applied' | 'failed'

/**
 * Tell every owner, by email and SMS. Goes to each owner's own sign-in email
 * as well as the property's contact details, and ignores the property's
 * notification switches: anyone who got into the dashboard could have
 * changed those first. Returns how many emails were accepted.
 */
export async function notifyPayoutOwners(
  admin: Admin,
  tenantId: string,
  notice: Notice,
  account: { settlement_bank: string; account_number: string },
  applyAfter?: string,
): Promise<number> {
  const [{ data: tenant }, { data: owners }] = await Promise.all([
    admin.from('tenants')
      .select('name, slug, custom_domain, primary_color, logo_url, contact_email, contact_phone')
      .eq('id', tenantId).maybeSingle(),
    admin.from('tenant_members')
      .select('user_id, staff_profiles(phone)')
      .eq('tenant_id', tenantId).eq('role', 'owner').eq('is_active', true),
  ])

  const emails = new Set<string>()
  const phones = new Set<string>()
  if (tenant?.contact_email) emails.add(tenant.contact_email.toLowerCase())
  if (tenant?.contact_phone) phones.add(tenant.contact_phone)
  for (const owner of (owners ?? []) as any[]) {
    const { data } = await admin.auth.admin.getUserById(owner.user_id)
    if (data?.user?.email) emails.add(data.user.email.toLowerCase())
    for (const p of [owner.staff_profiles].flat()) if (p?.phone) phones.add(p.phone)
  }

  const name = tenant?.name ?? 'your property'
  const bank = `${account.settlement_bank}, ending ${last4(account.account_number)}`
  const when = applyAfter ? formatPayoutTime(applyAfter) : ''
  const notYou = `Cancel it in Settings → Payouts, then change your password. If you can't sign in, write to ${CONTACT_EMAIL.support}.`
  const contactUs = `Change your password now and write to ${CONTACT_EMAIL.support}.`

  const copy: Record<Notice, { title: string; lines: { label: string; value: string }[]; sms: string }> = {
    connected: {
      title: 'A payout account was connected',
      lines: [{ label: 'Account', value: bank }, { label: 'Not you?', value: contactUs }],
      sms: `payouts for ${name} now go to ${bank}. Not you? Change your password and write to ${CONTACT_EMAIL.support}.`,
    },
    requested: {
      title: 'A payout account change was requested',
      lines: [
        { label: 'New account', value: bank },
        { label: 'Starts', value: when },
        { label: 'Until then', value: 'Payments keep going to your current account.' },
        { label: 'Not you?', value: notYou },
      ],
      sms: `someone asked to move payouts for ${name} to ${bank}, from ${when}. Not you? Cancel it in Settings > Payouts.`,
    },
    cancelled: {
      title: 'The payout account change was cancelled',
      lines: [{ label: 'Cancelled', value: bank }, { label: 'Now', value: 'Payments keep going to your current account.' }],
      sms: `the payout change for ${name} to ${bank} was cancelled. Your account stays the same.`,
    },
    applied: {
      title: 'Your payout account has changed',
      lines: [{ label: 'Account', value: bank }, { label: 'Not you?', value: contactUs }],
      sms: `payouts for ${name} now go to ${bank}. Not you? Write to ${CONTACT_EMAIL.support} now.`,
    },
    failed: {
      title: "Your payout account couldn't be changed",
      lines: [
        { label: 'New account', value: bank },
        { label: 'Now', value: 'Payments keep going to your current account.' },
        { label: 'What to do', value: 'Check the account number in Settings → Payouts and ask for the change again.' },
      ],
      sms: `we couldn't move payouts for ${name} to ${bank}. Your account stays the same. Check the number in Settings > Payouts.`,
    },
  }
  const { title, lines, sms } = copy[notice]

  const appDomain = process.env.APP_DOMAIN ?? process.env.NEXT_PUBLIC_APP_DOMAIN
  const host = tenant?.custom_domain || (tenant?.slug && appDomain ? `${tenant.slug}.${appDomain}` : null)
  const html = adminAlertHtml({
    hostelName:   name,
    primaryColor: tenant?.primary_color ?? '#173B42',
    logoUrl:      tenant?.logo_url ?? null,
    title,
    lines,
    ctaUrl:       host ? `https://${host}/settings/payouts` : undefined,
    ctaLabel:     'Open payouts',
  })

  // One email each, so one bad address can't stop the others.
  const [results] = await Promise.all([
    Promise.all([...emails].map((to) => sendEmail({ to, senderName: BRAND_NAME, subject: `${title} — ${name}`, html }))),
    phones.size
      ? sendBulkSms([...phones], `${BRAND_NAME}: ${sms}`).catch((err) => console.error('[payouts] SMS failed', err))
      : undefined,
  ])
  return results.filter((r) => r.ok).length
}

/**
 * Apply changes whose 72 hours are over. Runs from the webhook-deliveries
 * cron (migration 159 wakes it when one is due); cross-tenant by design.
 * Claiming a row moves its next attempt forward, so overlapping runs apply
 * it once and a crashed run is retried. Repeating one is harmless: it sets
 * the same bank account again.
 */
export async function applyDuePayoutChanges(): Promise<{ applied: number; failed: number }> {
  const admin = createAdminClient() as unknown as Admin
  const { data: due, error } = await admin
    .from('payout_account_changes')
    .select('id, tenant_id, bank_code, account_number, account_name, settlement_bank, attempts')
    .in('status', ['pending', 'applying'])
    .lte('next_attempt_at', new Date().toISOString())
    .order('next_attempt_at')
    .limit(5)
  if (error) throw new Error(error.message)

  let applied = 0
  let failed = 0
  for (const change of (due ?? []) as any[]) {
    const attempt = change.attempts + 1
    const retryAt = new Date(Date.now() + RETRY_MINUTES * 2 ** change.attempts * 60_000).toISOString()
    const { data: claimed } = await admin
      .from('payout_account_changes')
      .update({ status: 'applying', attempts: attempt, next_attempt_at: retryAt })
      .eq('id', change.id)
      .eq('tenant_id', change.tenant_id)
      .eq('attempts', change.attempts)
      .in('status', ['pending', 'applying'])
      .select('id')
    if (!claimed?.length) continue

    let result: Record<string, unknown>
    let notice: Notice | null
    try {
      await savePayoutAccount(admin, change.tenant_id, change)
      result = { status: 'applied', closed_at: new Date().toISOString(), last_error: null }
      notice = 'applied'
    } catch (err) {
      const giveUp = attempt >= MAX_ATTEMPTS
      const message = err instanceof Error ? err.message : String(err)
      console.error('[payouts] change not applied', change.id, message)
      result = giveUp
        ? { status: 'failed', closed_at: new Date().toISOString(), last_error: message }
        : { status: 'pending', last_error: message }
      notice = giveUp ? 'failed' : null
    }

    const { error: closeErr } = await admin
      .from('payout_account_changes')
      .update(result)
      .eq('id', change.id)
      .eq('tenant_id', change.tenant_id)
    if (closeErr) {
      console.error('[payouts] change not recorded', change.id, closeErr.message)
      continue // Retried after the claim runs out.
    }
    if (notice === 'applied') applied++
    if (notice === 'failed') failed++
    if (notice) {
      await logPayoutEvent(admin, change.tenant_id, null, `payout_account.${notice}`,
        `Payout account change to ${change.settlement_bank} ending ${last4(change.account_number)} ${notice}`)
      await notifyPayoutOwners(admin, change.tenant_id, notice, change)
        .catch((err) => console.error('[payouts] owner alert failed', change.id, err))
    }
  }
  return { applied, failed }
}
