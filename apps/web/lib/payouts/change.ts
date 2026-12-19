import type { SupabaseClient } from '@supabase/supabase-js'

import { BRAND_NAME, CONTACT_EMAIL } from '@/lib/brand'
import { adminAlertHtml, sendEmail } from '@/lib/email'
import { createSubaccount, updateSubaccount } from '@/lib/paystack'
import { sendBulkSms } from '@/lib/sms'
import { createAdminClient } from '@/lib/supabase/admin'
import { bareRootDomain, platformDomainEnv } from '@/lib/tenant/host-classification'

/**
 * Changes to where a property's guest payments go: the payout account that
 * online payments settle to, and the bank details shown to guests who pay by
 * bank transfer.
 *
 * A stolen login must not be able to redirect payments before the owner
 * notices. So a property's first account, of either kind, works at once;
 * after that every new or different one waits 72 hours (enforced by
 * migration 159), every owner is told straight away, and any owner can
 * cancel it. Nothing changes for guests until then.
 */

type Admin = SupabaseClient<any>

export type ChangeKind = 'payout' | 'bank_transfer'

export interface PayoutAccount {
  bank_code: string
  account_number: string
  account_name: string
  settlement_bank: string
}

/** What a bank transfer needs beyond the bank, account name and number. */
export interface BankTransferDetails {
  bank_branch: string | null
  bank_swift_code: string | null
  bank_instructions: string | null
  /** Switch bank deposits on when the change is applied. */
  enable?: boolean
}

export interface BankTransferAccount {
  account_number: string
  account_name: string
  settlement_bank: string
  details: BankTransferDetails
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

const SUBJECT: Record<ChangeKind, { log: string; name: string }> = {
  payout:        { log: 'payout_account', name: 'Payout account' },
  bank_transfer: { log: 'bank_transfer',  name: 'Bank-transfer details' },
}

const last4 = (accountNumber: string) => accountNumber.replace(/\D/g, '').slice(-4)

/** "Sun 20 December 2026, 19:24", in Ghana time. */
export function formatPayoutTime(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short', day: 'numeric', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra',
  }).format(new Date(iso))
}

/** The change of this kind waiting for this property, if any. */
export async function getOpenPayoutChange(
  admin: Admin, tenantId: string, kind: ChangeKind = 'payout',
): Promise<OpenPayoutChange | null> {
  const { data, error } = await admin
    .from('payout_account_changes')
    .select('id, settlement_bank, account_number, requested_at, apply_after')
    .eq('tenant_id', tenantId)
    .eq('kind', kind)
    .in('status', ['pending', 'applying'])
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return null
  const { account_number, ...change } = data
  return { ...change, account_last4: last4(account_number) }
}

/** Record a change that starts in 72 hours, and tell every owner now. */
export async function requestPayoutChange(
  admin: Admin, tenantId: string, actorId: string, kind: ChangeKind,
  account: PayoutAccount | BankTransferAccount,
): Promise<{ pending: OpenPayoutChange | null } | { error: string; status: 409 | 502 }> {
  const { data: change, error } = await admin
    .from('payout_account_changes')
    .insert({
      tenant_id:       tenantId,
      kind,
      requested_by:    actorId,
      bank_code:       'bank_code' in account ? account.bank_code : null,
      account_number:  account.account_number,
      account_name:    account.account_name,
      settlement_bank: account.settlement_bank,
      details:         'details' in account ? account.details : {},
    })
    .select('id, apply_after')
    .single()
  if (error?.code === '23505') return { error: 'A change is already waiting. Cancel it first.', status: 409 }
  if (error) throw new Error(error.message)

  // The wait only protects an owner who hears about it, so a change nobody
  // could be told about doesn't go ahead.
  const told = await notifyPayoutOwners(admin, tenantId, kind, 'requested', account, change.apply_after).catch(() => 0)
  if (told === 0) {
    await admin
      .from('payout_account_changes')
      .update({ status: 'cancelled', closed_at: new Date().toISOString(), last_error: 'No owner could be emailed' })
      .eq('id', change.id)
      .eq('tenant_id', tenantId)
    return { error: "We couldn't email you about this change, so nothing was changed. Please try again later.", status: 502 }
  }

  await logPayoutEvent(admin, tenantId, actorId, kind, 'requested', account)
  return { pending: await getOpenPayoutChange(admin, tenantId, kind) }
}

/** Cancel the waiting change. False when there is none to cancel. */
export async function cancelPayoutChange(admin: Admin, tenantId: string, actorId: string, kind: ChangeKind): Promise<boolean> {
  const { data: cancelled, error } = await admin
    .from('payout_account_changes')
    .update({ status: 'cancelled', closed_at: new Date().toISOString(), closed_by: actorId })
    .eq('tenant_id', tenantId)
    .eq('kind', kind)
    .eq('status', 'pending')
    .select('settlement_bank, account_number')
  if (error) throw new Error(error.message)
  if (!cancelled?.length) return false
  await announcePayoutEvent(admin, tenantId, actorId, kind, 'cancelled', cancelled[0])
  return true
}

/** Log something that has already happened and tell the owners. Never throws. */
export async function announcePayoutEvent(
  admin: Admin, tenantId: string, actorId: string | null, kind: ChangeKind,
  notice: Exclude<Notice, 'requested'>, account: { settlement_bank: string; account_number: string },
) {
  await logPayoutEvent(admin, tenantId, actorId, kind, notice, account)
  await notifyPayoutOwners(admin, tenantId, kind, notice, account)
    .catch((err) => console.error('[payouts] owner alert failed', tenantId, notice, err))
}

/** Put these bank-transfer details in front of guests, now. */
export async function saveBankTransferDetails(admin: Admin, tenantId: string, account: BankTransferAccount): Promise<void> {
  const { error } = await admin
    .from('tenants')
    .update({
      bank_name:           account.settlement_bank,
      bank_account_name:   account.account_name,
      bank_account_number: account.account_number,
      bank_branch:         account.details.bank_branch,
      bank_swift_code:     account.details.bank_swift_code,
      bank_instructions:   account.details.bank_instructions,
      ...(account.details.enable ? { bank_deposits_enabled: true } : {}),
    })
    .eq('id', tenantId)
  if (error) throw new Error(error.message)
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
async function logPayoutEvent(
  admin: Admin, tenantId: string, actorId: string | null, kind: ChangeKind, notice: Notice,
  account: { settlement_bank: string; account_number: string },
) {
  const { log, name } = SUBJECT[kind]
  const { error } = await admin.from('audit_log').insert({
    tenant_id:   tenantId,
    actor_id:    actorId,
    action:      `${log}.${notice}`,
    entity_type: log,
    description: `${name} ${notice}: ${account.settlement_bank} ending ${last4(account.account_number)}`,
  })
  if (error) console.error('[payouts] audit log failed', log, notice, error.message)
}

type Notice = 'connected' | 'requested' | 'cancelled' | 'applied' | 'failed'

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/**
 * Tell every owner, by email and SMS. Goes to each owner's own sign-in email
 * as well as the property's contact details, and ignores the property's
 * notification switches: anyone who got into the dashboard could have
 * changed those first. Returns how many emails were accepted.
 */
async function notifyPayoutOwners(
  admin: Admin,
  tenantId: string,
  kind: ChangeKind,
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
  const support = CONTACT_EMAIL.support

  // The two kinds differ only in what moves and where it is changed.
  const words = kind === 'payout'
    ? {
        thing: 'payout account', page: 'Settings → Payouts', path: '/settings/payouts',
        unchanged: 'Payments keep going to your current account.',
        smsMoves: `payouts for ${name}`,
      }
    : {
        thing: 'bank-transfer account', page: 'Settings → Branding', path: '/settings?tab=branding',
        unchanged: 'Guests see no new bank details.',
        smsMoves: `bank transfers to ${name}`,
      }
  const smsPage = words.page.replace('→', '>')
  const contactUs = `Change your password now and write to ${support}.`

  const copy: Record<Notice, { title: string; lines: { label: string; value: string }[]; sms: string }> = {
    connected: {
      title: `A ${words.thing} was added`,
      lines: [{ label: 'Account', value: bank }, { label: 'Not you?', value: contactUs }],
      sms: `${words.smsMoves} now go to ${bank}. Not you? Change your password and write to ${support}.`,
    },
    requested: {
      title: `A new ${words.thing} was requested`,
      lines: [
        { label: 'New account', value: bank },
        { label: 'Starts', value: when },
        { label: 'Until then', value: words.unchanged },
        { label: 'Not you?', value: `Cancel it in ${words.page}, then change your password. If you can't sign in, write to ${support}.` },
      ],
      sms: `someone asked to move ${words.smsMoves} to ${bank}, from ${when}. Not you? Cancel it in ${smsPage}.`,
    },
    cancelled: {
      title: `The new ${words.thing} was cancelled`,
      lines: [{ label: 'Cancelled', value: bank }, { label: 'Now', value: words.unchanged }],
      sms: `the request to move ${words.smsMoves} to ${bank} was cancelled. Nothing changes.`,
    },
    applied: {
      title: `Your ${words.thing} has changed`,
      lines: [{ label: 'Account', value: bank }, { label: 'Not you?', value: contactUs }],
      sms: `${words.smsMoves} now go to ${bank}. Not you? Write to ${support} now.`,
    },
    failed: {
      title: `Your ${words.thing} couldn't be changed`,
      lines: [
        { label: 'New account', value: bank },
        { label: 'Now', value: words.unchanged },
        { label: 'What to do', value: `Check the account number in ${words.page} and ask for the change again.` },
      ],
      sms: `we couldn't move ${words.smsMoves} to ${bank}. Nothing changes. Check the number in ${smsPage}.`,
    },
  }
  const { title, lines, sms } = copy[notice]

  const appDomain = platformDomainEnv() ? bareRootDomain(platformDomainEnv()) : undefined
  const host = tenant?.custom_domain || (tenant?.slug && appDomain ? `${tenant.slug}.${appDomain}` : null)
  const html = adminAlertHtml({
    hostelName:   escapeHtml(name),
    primaryColor: tenant?.primary_color ?? '#173B42',
    logoUrl:      tenant?.logo_url ?? null,
    title,
    // A bank-transfer bank name is whatever was typed in.
    lines:        lines.map((l) => ({ ...l, value: escapeHtml(l.value) })),
    ctaUrl:       host ? `https://${host}${words.path}` : undefined,
    ctaLabel:     'Review it',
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
    .select('id, tenant_id, kind, bank_code, account_number, account_name, settlement_bank, details, attempts')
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
    let notice: 'applied' | 'failed' | null
    try {
      if (change.kind === 'payout') await savePayoutAccount(admin, change.tenant_id, change)
      else await saveBankTransferDetails(admin, change.tenant_id, change)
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
    if (notice) await announcePayoutEvent(admin, change.tenant_id, null, change.kind, notice, change)
  }
  return { applied, failed }
}
