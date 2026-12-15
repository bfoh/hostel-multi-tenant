/**
 * What owners see instead of the plan picker inside the Beddilo mobile app
 * (see lib/native/in-app.ts): their current plan, read-only. No prices, no
 * buttons and no link out — app store rules don't allow steering to an
 * outside purchase either.
 */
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

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function PlanStatusInApp({ planLabel, status, trialEndsAt, renewsAt }: Props) {
  const rows: Array<[string, string]> = [
    ['Plan', planLabel],
    ['Status', STATUS_TEXT[status] ?? status],
  ]
  if (status === 'trial' && trialEndsAt) rows.push(['Trial ends', formatDate(trialEndsAt)])
  if (status !== 'trial' && renewsAt) rows.push(['Next renewal', formatDate(renewsAt)])

  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <dl className="divide-y divide-border">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
            <dt className="text-sm text-text-secondary">{k}</dt>
            <dd className="text-sm font-medium text-text-primary">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-text-secondary">
        Your plan can’t be changed in the app.
      </p>
    </div>
  )
}
