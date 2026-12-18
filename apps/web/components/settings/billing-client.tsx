'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Check, CreditCard } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Alert } from '@/components/ui/feedback'
import { DescriptionList } from '@/components/ui/description-list'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { NativeSelect } from '@/components/ui/input'
import { Money } from '@/components/ui/money'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { formatDate, formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

type IntervalId = 'monthly' | 'quarterly' | 'biannual' | 'annual'

interface Plan {
  name: 'starter' | 'growth' | 'hotel_starter' | 'hotel_growth'
  displayName: string
  description: string
  baseMonthlyPesewas: number
  features: string[]
}

interface PriceCell {
  amountPesewas: number   // total charged per cycle
  monthlyPesewas: number  // discounted per-month (display)
  discountPercent: number
  available: boolean
}

interface IntervalOpt {
  id: IntervalId
  label: string
  months: number
  discountPercent: number
}

interface Subscription {
  id: string
  plan_name: string
  billing_interval: string | null
  amount: number
  currency: string
  status: 'trialing' | 'active' | 'past_due' | 'canceled' | 'incomplete'
  current_period_end: string | null
  next_payment_at: string | null
  canceled_at: string | null
}

interface Props {
  plans: Plan[]
  pricing: Record<string, Record<string, PriceCell>>
  intervals: IntervalOpt[]
  subscription: Subscription | null
  currentPlan: string       // from tenants.plan (starter/growth)
  tenantStatus: string      // from tenants.status (trial/active/suspended/cancelled)
  trialEndsAt: string | null
}

const INTERVAL_LABEL: Record<string, string> = {
  monthly: 'month', quarterly: 'quarter', biannual: '6 months', annual: 'year',
}

const PLAN_ORDER: Record<string, number> = { starter: 0, growth: 1, hotel_starter: 0, hotel_growth: 1 }

export function BillingClient({ plans, pricing, intervals, subscription, currentPlan, tenantStatus, trialEndsAt }: Props) {
  const router = useRouter()
  const search = useSearchParams()
  const flash  = search.get('sub')

  const [busy, setBusy]   = useState<string | null>(null)
  const confirm = useConfirm()
  const [error, setError] = useState<string | null>(null)

  // Selected billing interval. Seed from URL (?billing=) then the live sub.
  const liveInterval = (subscription?.billing_interval as IntervalId | undefined) ?? undefined
  const urlInterval  = search.get('billing') as IntervalId | null
  const validIds     = intervals.map((i) => i.id)
  const seedInterval: IntervalId =
    (urlInterval && validIds.includes(urlInterval) && urlInterval) ||
    (liveInterval && validIds.includes(liveInterval) && liveInterval) ||
    'monthly'
  const [interval, setInterval] = useState<IntervalId>(seedInterval)

  const priceFor = (tier: string): PriceCell =>
    pricing[tier]?.[interval] ?? { amountPesewas: 0, monthlyPesewas: 0, discountPercent: 0, available: false }

  // Auto-fire subscribe when user arrives with ?autosubscribe=<plan>
  const autosubscribeFired = useRef(false)
  useEffect(() => {
    if (autosubscribeFired.current) return
    const raw = search.get('autosubscribe')
    if (!raw) return
    if (subscription && ['trialing', 'active', 'past_due'].includes(subscription.status)) return
    const target = plans.find((p) => p.name === raw && priceFor(p.name).available)
    if (!target) return
    autosubscribeFired.current = true
    subscribe(target.name)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, subscription, plans])

  async function subscribe(plan: Plan['name']) {
    setBusy(`subscribe-${plan}`); setError(null)
    try {
      const res = await fetch('/api/billing/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan, interval }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(typeof json.error === 'string' ? json.error : 'Could not start subscription')
      window.location.href = json.authorization_url
    } catch (e: any) {
      setError(e.message); setBusy(null)
    }
  }

  async function switchPlan(plan: Plan['name']) {
    const target = plans.find((p) => p.name === plan)
    if (!target) return
    const isUpgrade = PLAN_ORDER[plan] > PLAN_ORDER[currentPlan]
    const action = isUpgrade ? 'upgrade' : 'downgrade'
    const cell = priceFor(plan)
    const cycle = INTERVAL_LABEL[interval] ?? 'month'

    if (!(await confirm({
      title: `${isUpgrade ? 'Upgrade' : 'Downgrade'} to ${target.displayName}?`,
      description:
        `Your current subscription will be cancelled and a new ${target.displayName} ` +
        `subscription (${formatMoney(cell.amountPesewas)} per ${cycle}) will be created. ` +
        `You’ll go to Paystack to complete the payment.`,
      confirmLabel: isUpgrade ? 'Upgrade' : 'Downgrade',
    }))) return

    setBusy(`switch-${plan}`); setError(null)
    try {
      const res = await fetch('/api/billing/switch-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan, interval }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(typeof json.error === 'string' ? json.error : `Could not ${action}`)
      window.location.href = json.authorization_url
    } catch (e: any) {
      setError(e.message); setBusy(null)
    }
  }

  async function cancel() {
    if (!(await confirm({
      title: 'Cancel your subscription?',
      description: 'Your access continues until the current period ends.',
      confirmLabel: 'Cancel subscription',
      cancelLabel: 'Keep subscription',
      tone: 'danger',
    }))) return
    setBusy('cancel'); setError(null)
    try {
      const res = await fetch('/api/billing/cancel', { method: 'POST' })
      const json = await res.json()
      if (!res.ok) throw new Error(typeof json.error === 'string' ? json.error : 'Cancel failed')
      router.refresh()
    } catch (e: any) {
      setError(e.message)
    } finally {
      setBusy(null)
    }
  }

  async function openManageLink() {
    setBusy('manage')
    try {
      const res = await fetch('/api/billing/manage-link')
      const json = await res.json()
      if (!res.ok) throw new Error(typeof json.error === 'string' ? json.error : 'Could not get link')
      window.open(json.link, '_blank', 'noopener')
    } catch (e: any) {
      setError(e.message)
    } finally {
      setBusy(null)
    }
  }

  const isLive = subscription && ['trialing', 'active', 'past_due'].includes(subscription.status)
  // Keep showing the trial banner through trial_expired too — that's
  // exactly when the "please subscribe" reminder matters most. Without
  // this, the banner silently disappears the moment the daily cron flips
  // tenants.status from 'trial' to 'trial_expired'.
  const isTrial = tenantStatus === 'trial' || tenantStatus === 'trial_expired'

  // Trial info
  const trialDaysLeft = trialEndsAt
    ? Math.ceil((new Date(trialEndsAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null
  const trialExpired = trialDaysLeft !== null && trialDaysLeft <= 0
  const trialUrgent = trialDaysLeft !== null && !trialExpired && trialDaysLeft <= 5

  // Active plan from subscription (if live) or tenant.plan
  const activePlanName = isLive ? subscription.plan_name : currentPlan

  const planName = (name: string) =>
    plans.find((p) => p.name === name)?.displayName ?? name.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
  const subStatus = subscription?.status === 'trialing' ? 'trialing' : subscription?.status === 'canceled' ? 'canceled' : subscription?.status

  return (
    <div className="flex flex-col gap-8">
      {flash === 'success' && (
        <Alert tone="success" title="Payment confirmed">Your subscription is being switched on. Refresh in a moment to see it.</Alert>
      )}
      {flash === 'failed' && (
        <Alert tone="danger" title="The payment didn’t go through">Nothing was charged. Please try again.</Alert>
      )}
      {error && <Alert tone="danger">{error}</Alert>}

      {/* ── Current plan ─────────────────────────────────────────────── */}
      {isTrial && !isLive && (
        <Card>
          <CardHeader actions={
            trialExpired
              ? <Badge tone="danger" dot>Ended</Badge>
              : trialDaysLeft !== null
                ? <Badge tone={trialUrgent ? 'warning' : 'info'} dot>{trialDaysLeft} day{trialDaysLeft === 1 ? '' : 's'} left</Badge>
                : undefined
          }>
            <CardTitle as="h2">{trialExpired ? 'Your free trial has ended' : 'Free trial'}</CardTitle>
            <CardDescription>
              {trialExpired
                ? 'Choose a plan below to keep everything running.'
                : `You’re on a free trial${trialEndsAt ? ` until ${formatDate(trialEndsAt)}` : ''}. Pick a plan below to carry on after it ends.`}
            </CardDescription>
          </CardHeader>
          <div className="pb-4 sm:pb-5" />
        </Card>
      )}

      {isLive && subscription && (
        <Card>
          <CardHeader actions={
            <Button variant="secondary" size="sm" leadingIcon={<CreditCard />} loading={busy === 'manage'} onClick={openManageLink}>
              Update card
            </Button>
          }>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle as="h2">{planName(subscription.plan_name)} plan</CardTitle>
              <StatusBadge status={subStatus ?? 'active'} />
            </div>
            <CardDescription>
              You pay <Money value={subscription.amount} className="font-medium text-text-primary" /> per {INTERVAL_LABEL[subscription.billing_interval ?? 'monthly'] ?? 'month'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DescriptionList
              layout="grid"
              items={[
                ...(subscription.next_payment_at ? [{ label: 'Next payment', value: formatDate(subscription.next_payment_at) }] : []),
                ...(subscription.current_period_end ? [{ label: 'Current period ends', value: formatDate(subscription.current_period_end) }] : []),
              ]}
            />
            {subscription.status === 'past_due' && (
              <Alert tone="warning" className="mt-4">Your last payment failed. Update your card to keep access.</Alert>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── Plans ────────────────────────────────────────────────────── */}
      <section aria-labelledby="plans-heading" className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="plans-heading" className="text-base font-semibold text-text-primary">
            {isLive ? 'Switch plan' : 'Choose a plan'}
          </h2>
          <NativeSelect
            aria-label="Billing cycle"
            className="sm:hidden"
            value={interval}
            onChange={(e) => setInterval(e.target.value as IntervalId)}
          >
            {intervals.map((iv) => (
              <option key={iv.id} value={iv.id}>
                {iv.label}{iv.discountPercent > 0 ? ` (save ${iv.discountPercent}%)` : ''}
              </option>
            ))}
          </NativeSelect>
          <div className="hidden sm:block">
          <SegmentedControl
            aria-label="Billing cycle"
            value={interval}
            onValueChange={(v) => setInterval(v as IntervalId)}
            options={intervals.map((iv) => ({
              value: iv.id,
              label: (
                <>
                  {iv.label}
                  {iv.discountPercent > 0 && <span className="text-text-secondary">−{iv.discountPercent}%</span>}
                </>
              ),
            }))}
          />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {plans.map((p) => {
            const cell      = priceFor(p.name)
            const sameTier  = p.name === activePlanName
            const liveIv    = (subscription?.billing_interval ?? 'monthly') as IntervalId
            const isActiveExact = !!isLive && sameTier && liveIv === interval
            const highlight = isActiveExact || (isTrial && sameTier)
            const isHigher  = PLAN_ORDER[p.name] > PLAN_ORDER[activePlanName]
            const planBusy  = busy === `subscribe-${p.name}` || busy === `switch-${p.name}`
            const months    = intervals.find((iv) => iv.id === interval)?.months ?? 1
            const cycleWord = INTERVAL_LABEL[interval] ?? 'month'

            let buttonLabel = 'Choose ' + p.displayName
            let buttonAction = () => subscribe(p.name)
            let primary = true

            if (isActiveExact) {
              buttonLabel = 'Your current plan'
            } else if (isLive) {
              // Has an active sub — switching tier and/or billing interval
              if (sameTier) {
                buttonLabel = `Switch to ${cycleWord === 'month' ? 'monthly' : `every ${cycleWord}`}`
                primary = false
              } else if (isHigher) {
                buttonLabel = `Upgrade to ${p.displayName}`
              } else {
                buttonLabel = `Downgrade to ${p.displayName}`
                primary = false
              }
              buttonAction = () => switchPlan(p.name)
            }

            return (
              <div
                key={p.name}
                className={cn(
                  'flex flex-col rounded-lg border bg-surface p-5',
                  highlight ? 'border-brand ring-1 ring-brand' : 'border-border',
                )}
              >
                <div className="flex items-center gap-2">
                  <h3 className="text-[15px] font-semibold text-text-primary">{p.displayName}</h3>
                  {highlight && <Badge tone="brand">{isActiveExact ? 'Current plan' : 'Your trial'}</Badge>}
                </div>
                <p className="mt-1 text-[13px] text-text-secondary">{p.description}</p>
                <p className="mt-4 flex items-baseline gap-1">
                  <Money value={cell.monthlyPesewas} className="text-2xl font-semibold tracking-[-0.015em] text-text-primary" />
                  <span className="text-sm text-text-secondary">/ month</span>
                </p>
                <p className="mt-1 text-[13px] text-text-secondary">
                  {months > 1 ? (
                    <>
                      <Money value={cell.amountPesewas} /> billed every {cycleWord}
                      {cell.discountPercent > 0 && <> · you save {cell.discountPercent}%</>}
                    </>
                  ) : (
                    'Billed monthly'
                  )}
                </p>
                {isActiveExact && subscription && subscription.amount !== cell.amountPesewas && (
                  <p className="mt-1 text-[13px] font-medium text-text-primary">
                    Your price: <Money value={subscription.amount} /> per {cycleWord}. The price above is today’s list price.
                  </p>
                )}

                <ul className="mt-4 flex flex-1 flex-col gap-2 text-sm text-text-secondary">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-text-secondary" aria-hidden="true" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-5">
                  {!cell.available ? (
                    <p className="flex min-h-11 items-center text-[13px] text-text-secondary md:min-h-9">
                      {isActiveExact ? 'This is your plan.' : 'You can’t switch to this plan online yet. Contact Beddilo support to change plans.'}
                    </p>
                  ) : (
                    <Button
                      block
                      variant={isActiveExact ? 'soft' : primary ? 'primary' : 'secondary'}
                      onClick={buttonAction}
                      disabled={isActiveExact || !!busy}
                      loading={planBusy}
                    >
                      {buttonLabel}
                    </Button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {isLive && subscription && subscription.status !== 'canceled' && (
        <div className="flex flex-col gap-1 border-t border-border-muted pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] text-text-secondary">Cancelling keeps your access until the current period ends.</p>
          <Button variant="danger-ghost" size="sm" loading={busy === 'cancel'} onClick={cancel} className="self-start sm:self-auto">
            Cancel subscription
          </Button>
        </div>
      )}
    </div>
  )
}
