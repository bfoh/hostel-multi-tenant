/**
 * What owners see instead of the plan picker inside the Beddilo mobile app
 * (see lib/native/in-app.ts): their current plan, read-only. No prices, no
 * buttons and no link out — app store rules don't allow steering to an
 * outside purchase either.
 */
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { DescriptionList } from '@/components/ui/description-list'
import { StatusBadge } from '@/components/ui/badge'
import { formatDate } from '@/lib/format'

interface Props {
  planLabel: string
  status: string
  trialEndsAt: string | null
  renewsAt: string | null
}

const STATUS_TEXT: Record<string, string> = {
  trial: 'Free trial',
  trial_expired: 'Trial ended',
  active: 'Active',
  past_due: 'Payment overdue',
  canceled: 'Cancelled',
  suspended: 'Suspended',
}

export function PlanStatusInApp({ planLabel, status, trialEndsAt, renewsAt }: Props) {
  const items = [
    { label: 'Plan', value: planLabel },
    { label: 'Status', value: <StatusBadge status={status} label={STATUS_TEXT[status] ?? undefined} /> },
  ]
  if (status === 'trial' && trialEndsAt) items.push({ label: 'Trial ends', value: formatDate(trialEndsAt) })
  if (status !== 'trial' && renewsAt) items.push({ label: 'Next renewal', value: formatDate(renewsAt) })

  return (
    <Card>
      <CardContent>
        <DescriptionList items={items} />
      </CardContent>
      <CardFooter className="text-[13px] text-text-secondary">Your plan can’t be changed in the app.</CardFooter>
    </Card>
  )
}
