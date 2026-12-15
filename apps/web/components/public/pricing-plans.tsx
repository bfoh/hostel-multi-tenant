'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Check } from 'lucide-react'

export type Plan = {
  name: string
  /**
   * URL-safe plan identifier for /signup?plan=<slug> — must match a
   * PlatformPlanName in lib/platform-plans.ts. Kept separate from `name`
   * (the display heading) since name.toLowerCase() only happened to work
   * for hostel's single-word "Starter"/"Growth"; it breaks for multi-word
   * names like "Hotel Starter" (produces "hotel starter", not the actual
   * "hotel_starter" slug the backend expects).
   */
  slug: string
  price: string
  interval: string
  desc: string
  features: string[]
  cta: string
  highlight: boolean
}

type Period = {
  id: string
  label: string
  months: number
  discount: number // 0–1
}

const PERIODS: Period[] = [
  { id: 'monthly', label: 'Monthly', months: 1, discount: 0 },
  { id: 'quarterly', label: 'Quarterly', months: 3, discount: 0.05 },
  { id: 'biannual', label: '6 months', months: 6, discount: 0.1 },
  { id: 'annual', label: 'Yearly', months: 12, discount: 0.15 },
]

const fmt = (n: number) => n.toLocaleString('en-US')

export function PricingPlans({
  plans,
  isHotel,
  lead,
}: {
  plans: Plan[]
  isHotel?: boolean
  /** A card shown before the plans in the same grid (the free trial). */
  lead?: ReactNode
}) {
  const [periodId, setPeriodId] = useState('monthly')
  const period = PERIODS.find((p) => p.id === periodId) ?? PERIODS[0]

  return (
    <>
      {/* Billing-period toggle. Plain pressed buttons: it changes the
          prices below rather than switching panels, so it isn't a tablist. */}
      <div
        className="mt-8 grid max-w-sm grid-cols-2 gap-1 rounded-[22px] bg-bd-lilac p-1 sm:mt-10 sm:inline-flex sm:max-w-none sm:rounded-full"
        role="group"
        aria-label="Billing period"
      >
        {PERIODS.map((p) => {
          const active = p.id === period.id
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={active}
              onClick={() => setPeriodId(p.id)}
              className={[
                'bd-focus min-h-[44px] whitespace-nowrap rounded-full px-4 text-[14px] font-semibold transition-colors',
                active ? 'bg-bd-violet text-white' : 'text-bd-ink hover:bg-bd-violet-100',
              ].join(' ')}
            >
              {p.label}
              {p.discount > 0 && (
                <span className={`ml-1.5 text-[13px] font-semibold ${active ? 'text-white/80' : 'text-bd-violet'}`}>
                  −{Math.round(p.discount * 100)}%
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div className={`mt-6 grid gap-4 sm:mt-8 sm:gap-5 ${lead ? 'sm:grid-cols-2 lg:grid-cols-3' : 'md:grid-cols-2 lg:max-w-4xl'}`}>
        {lead}
        {plans.map((plan) => {
          const base = Number(plan.price.replace(/[^0-9.]/g, ''))
          const monthly = Math.round(base * (1 - period.discount))
          const total = monthly * period.months
          const saved = base * period.months - total

          return (
            <div
              key={plan.name}
              className={[
                'flex flex-col rounded-[24px] bg-white p-6 sm:p-7',
                plan.highlight ? 'ring-2 ring-bd-violet' : 'ring-1 ring-bd-ink/[0.08]',
              ].join(' ')}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-[18px] font-bold tracking-[-0.02em] text-bd-ink">{plan.name}</h3>
                {plan.highlight && (
                  <span className="rounded-full bg-bd-peach px-2.5 py-1 text-[13px] font-semibold text-bd-ink">
                    Recommended
                  </span>
                )}
              </div>
              <p className="mt-1 text-[14px] text-bd-slate">{plan.desc}</p>
              <p className="mt-6 flex items-baseline gap-1">
                <span className="text-[15px] font-medium text-bd-slate">GH₵</span>
                <span className="font-display text-[44px] font-bold leading-none tracking-[-0.04em] tabular-nums text-bd-ink">
                  {fmt(monthly)}
                </span>
                <span className="text-[15px] text-bd-slate">/month</span>
              </p>
              <p className="mt-2 min-h-[40px] text-[13px] text-bd-slate">
                {period.months > 1 ? (
                  <>
                    <span className="line-through">GH₵{fmt(base * period.months)}</span>{' '}
                    GH₵{fmt(total)} billed every {period.months} months ·{' '}
                    <span className="font-semibold text-bd-violet">save GH₵{fmt(saved)}</span>
                  </>
                ) : (
                  'Billed monthly'
                )}
              </p>
              <ul className="mt-6 flex-1 space-y-3">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-[15px] text-bd-ink">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-bd-violet" strokeWidth={2.5} aria-hidden="true" />
                    {f}
                  </li>
                ))}
              </ul>
              <Link
                href={`/signup?plan=${plan.slug}&billing=${period.id}${isHotel ? '&type=hotel' : ''}`}
                className={`bd-focus mt-8 ${plan.highlight ? 'bd-btn-primary' : 'bd-btn-secondary'}`}
              >
                {plan.cta}
                <span className="sr-only"> to {plan.name}</span>
              </Link>
            </div>
          )
        })}
      </div>
    </>
  )
}
