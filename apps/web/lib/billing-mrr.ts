import { BILLING_INTERVALS } from '@/lib/platform-plans'

/**
 * Monthly recurring income from platform subscriptions, in pesewas.
 * Only paying (active) subscriptions count: trials pay nothing yet. Each
 * charge is spread over its billing period, so a yearly plan adds a twelfth
 * of its price, not the whole of it.
 */
export function monthlyRecurringIncome(
  subs: { status: string; amount: number; billing_interval?: string | null }[],
): number {
  return Math.round(
    subs
      .filter((s) => s.status === 'active')
      .reduce((sum, s) => {
        const months = BILLING_INTERVALS.find((i) => i.id === s.billing_interval)?.months ?? 1
        return sum + s.amount / months
      }, 0),
  )
}
