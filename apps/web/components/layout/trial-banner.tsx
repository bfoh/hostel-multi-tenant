import Link from 'next/link'
import { headers } from 'next/headers'
import { Gift, Clock } from 'lucide-react'

import { createAdminClient } from '@/lib/supabase/admin'

/**
 * Shows a soft-nudge when the tenant is on the trial clock, and a distinct
 * persistent banner once the trial has expired without a subscription
 * (status='trial_expired') — access enforcement itself lives in
 * middleware.ts's minimal-dashboard allow-list; this component is purely
 * informational.
 */
export async function TrialBanner() {
  const headersList = await headers()
  const tenantId = headersList.get('x-tenant-id')
  if (!tenantId) return null

  const admin = createAdminClient()

  const { data: tenant } = await admin
    .from('tenants')
    .select('status, trial_ends_at')
    .eq('id', tenantId)
    .maybeSingle()

  if (!tenant || !['trial', 'trial_expired'].includes(tenant.status)) return null

  // Suppress if a live subscription already exists.
  const { data: liveSub } = await admin
    .from('tenant_subscriptions')
    .select('id')
    .eq('tenant_id', tenantId)
    .in('status', ['trialing', 'active', 'past_due'])
    .limit(1)
    .maybeSingle()
  if (liveSub) return null

  const bar = 'flex items-center justify-between gap-3 border-b px-4 py-2 text-[13px] sm:px-6 lg:px-8'
  const btn = 'hide-in-app inline-flex h-8 shrink-0 items-center rounded-md px-3 text-[13px] font-medium transition-colors'

  if (tenant.status === 'trial_expired') {
    return (
      <div role="status" className={`${bar} border-danger-border bg-danger-subtle text-text-primary`}>
        <div className="flex min-w-0 items-center gap-2.5">
          <Clock className="size-4 shrink-0 text-danger" aria-hidden="true" />
          <p className="min-w-0">
            <span className="font-medium">Your trial has ended.</span> You&apos;re on the free listing plan.
            <span className="hide-in-app hidden sm:inline"> Subscribe to get the full management tools back.</span>
          </p>
        </div>
        <Link href="/settings/billing" className={`${btn} bg-danger text-white hover:bg-danger-hover`}>
          Choose a plan
        </Link>
      </div>
    )
  }

  if (!tenant.trial_ends_at) return null

  const endsAt = new Date(tenant.trial_ends_at)
  const now    = Date.now()
  const msLeft = endsAt.getTime() - now
  const daysLeft = Math.ceil(msLeft / (1000 * 60 * 60 * 24))
  const urgent = msLeft > 0 && daysLeft <= 5

  return (
    <div role="status" className={`${bar} ${urgent ? 'border-warning-border bg-warning-subtle' : 'border-border bg-surface'} text-text-primary`}>
      <div className="flex min-w-0 items-center gap-2.5">
        {urgent ? (
          <Clock className="size-4 shrink-0 text-warning" aria-hidden="true" />
        ) : (
          <Gift className="size-4 shrink-0 text-text-tertiary" aria-hidden="true" />
        )}
        <p className="min-w-0">
          {urgent ? (
            <>
              <span className="font-medium">{daysLeft} day{daysLeft === 1 ? '' : 's'} left</span> on your free trial.
              <span className="hidden sm:inline"> Pick a plan before it ends.</span>
            </>
          ) : (
            <>
              Free trial: <span className="num font-medium">{daysLeft} days</span> left.
            </>
          )}
        </p>
      </div>
      <Link
        href="/settings/billing"
        className={`${btn} ${urgent ? 'bg-brand text-brand-fg hover:bg-brand-hover' : 'border border-border-strong text-text-primary hover:bg-surface-raised'}`}
      >
        {urgent ? 'Choose a plan' : 'Upgrade'}
      </Link>
    </div>
  )
}
