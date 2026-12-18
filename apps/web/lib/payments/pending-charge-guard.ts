import { isStillProcessing } from '@/lib/payments/verified-charge'

/**
 * Stops a guest starting a second online charge while their last one is
 * still waiting for approval (mobile money sits "pending" until the payer
 * approves the prompt on their phone). Without this, tapping Pay again and
 * approving both prompts charged the guest twice.
 *
 * The last charge this browser started is kept in a short-lived httpOnly
 * cookie scoped to /api/occupant/pay, so no database change is needed. Before
 * starting a new charge, the pay route asks Paystack about that one.
 */
export const PENDING_CHARGE_COOKIE = 'bd_pending_charge'
export const PENDING_CHARGE_MAX_AGE_S = 30 * 60
export const PENDING_CHARGE_COOKIE_PATH = '/api/occupant/pay'

export type PendingCharge = { ref: string; bookingId: string; at: number }

export type EarlierChargeState =
  | 'none'     // nothing to wait for: start a new charge
  | 'pending'  // still waiting for the payer's approval
  | 'paid'     // went through; our records may not show it yet
  | 'unknown'  // couldn't ask Paystack: don't risk a second charge

export function encodePendingCharge(c: PendingCharge): string {
  return Buffer.from(JSON.stringify(c)).toString('base64url')
}

export function decodePendingCharge(raw: string | undefined | null): PendingCharge | null {
  if (!raw) return null
  try {
    const c = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'))
    if (typeof c?.ref !== 'string' || typeof c?.bookingId !== 'string' || typeof c?.at !== 'number') return null
    return { ref: c.ref, bookingId: c.bookingId, at: c.at }
  } catch {
    return null
  }
}

type Verify = (reference: string) => Promise<unknown>

export async function checkEarlierCharge(
  raw: string | undefined | null,
  bookingId: string,
  verify: Verify,
  now = Date.now(),
): Promise<EarlierChargeState> {
  const c = decodePendingCharge(raw)
  if (!c || c.bookingId !== bookingId) return 'none'
  if (now - c.at > PENDING_CHARGE_MAX_AGE_S * 1000) return 'none'

  let res: unknown
  try {
    res = await verify(c.ref)
  } catch {
    return 'unknown'
  }
  if (isStillProcessing(res)) return 'pending'
  const r = res as { status?: unknown; data?: { status?: unknown } } | null
  if (r?.status && r.data?.status === 'success') return 'paid'
  // A response without a status means Paystack couldn't tell us; play safe.
  if (!r || typeof r !== 'object' || !('status' in r)) return 'unknown'
  return 'none' // failed, abandoned, reversed or unknown reference
}

export async function verifyWithPaystack(reference: string, secretKey: string): Promise<unknown> {
  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secretKey}` },
    cache: 'no-store',
  })
  if (res.status >= 500) throw new Error(`Paystack ${res.status}`)
  return res.json()
}

export const EARLIER_CHARGE_MESSAGES: Record<Exclude<EarlierChargeState, 'none'>, string> = {
  pending:
    'Your last payment is still waiting for approval. Approve the prompt on your phone; it shows here once it goes through, so there’s no need to pay again.',
  paid: 'Your last payment went through. It can take a minute to show here, so there’s no need to pay again.',
  unknown: 'We couldn’t check your last payment just now. Please try again in a minute.',
}
