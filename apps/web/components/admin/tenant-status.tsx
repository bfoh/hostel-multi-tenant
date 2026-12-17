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
  hotel_starter: 'Hotel starter',
  hotel_growth: 'Hotel growth',
  free: 'Free',
}

export function planLabel(plan: string | null | undefined) {
  if (!plan) return '—'
  return PLAN_LABEL[plan] ?? plan.charAt(0).toUpperCase() + plan.slice(1).replace(/_/g, ' ')
}

export function businessTypeLabel(type: string | null | undefined) {
  return type === 'hotel' ? 'Hotel' : type === 'hostel' ? 'Hostel' : type ?? '—'
}
