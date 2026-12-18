/**
 * Wording for activity-log entries whose stored text says more than happened.
 *
 * The database writes "payment.recorded" / "Payment of GHS … recorded via …"
 * for every new booking payment row, including a guest's bank transfer that
 * is only waiting for staff approval, and a mobile money charge that the
 * guest has not approved yet. Until that trigger is changed, read such rows
 * as what they are.
 */

export interface AuditEntryLike {
  action: string
  description: string | null
  new_values?: unknown
}

const METHOD_WORD: Record<string, string> = {
  momo: 'mobile money',
  mobile_money: 'mobile money',
  card: 'card',
  cash: 'cash',
  bank_transfer: 'bank transfer',
  bank_draft: 'bank transfer',
}

function ghs(pesewas: number) {
  return `GHS ${(pesewas / 100).toFixed(2)}`
}

/** A label and description to show, or null to keep the stored ones. */
export function pendingPaymentWording(
  entry: AuditEntryLike,
): { label: string; description: string } | null {
  if (entry.action !== 'payment.recorded') return null
  const v = (entry.new_values ?? {}) as { status?: unknown; method?: unknown; amount?: unknown }
  if (v.status !== 'pending') return null
  const amount = Number(v.amount)
  const method = typeof v.method === 'string' ? v.method : ''
  const amountText = Number.isFinite(amount) ? ` of ${ghs(amount)}` : ''
  if (method === 'bank_draft') {
    return {
      label: 'Bank transfer submitted',
      description: `Bank transfer${amountText} submitted, waiting for approval`,
    }
  }
  return {
    label: 'Payment started',
    description: `Payment${amountText} started${method ? ` by ${METHOD_WORD[method] ?? method.replace(/_/g, ' ')}` : ''}, not yet confirmed`,
  }
}
