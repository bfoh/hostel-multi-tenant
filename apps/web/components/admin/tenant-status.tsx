import { Badge, StatusBadge } from '@/components/ui/badge'

/**
 * Tenant (property) status and plan display shared by the admin pages.
 * `trial_expired` has no entry in lib/status.ts yet, so it is mapped here
 * to the warning tone (lapsed trial, still listed).
 */
export function TenantStatusBadge({ status }: { status: string }) {
  if (status === 'trial_expired') {
    return (
      <Badge tone="warning" dot>
        Trial expired
      </Badge>
    )
  }
  return <StatusBadge status={status} />
}

const PLAN_LABEL: Record<string, string> = {
  starter: 'Starter',
  growth: 'Growth',
  hotel_starter: 'Hotel Starter',
  hotel_growth: 'Hotel Growth',
  free: 'Free',
}

/**
 * Plan name as owners see it. Hotels on "starter"/"growth" are billed on the
 * Hotel Starter / Hotel Growth plans, so pass the business type when known and
 * every admin page names the plan the same way as Plans (subscriptions).
 */
export function planLabel(plan: string | null | undefined, businessType?: string | null) {
  if (!plan) return '—'
  if (businessType === 'hotel' && (plan === 'starter' || plan === 'growth')) plan = `hotel_${plan}`
  // Plan names are product names: every word capitalised ("Hotel Growth").
  return PLAN_LABEL[plan] ?? plan.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
}

export function businessTypeLabel(type: string | null | undefined) {
  return type === 'hotel' ? 'Hotel' : type === 'hostel' ? 'Hostel' : type ?? '—'
}
