import { formatMoney } from '@/lib/format'

/**
 * A rate with its billing unit, the same way everywhere on the
 * marketplace: "From GH₵5,500.00 / semester" (the shared money format). Amounts are pesewas; the unit is
 * room_categories.rate_unit and is always shown, so a semester price never
 * reads as nightly. With `was`, the usual price is shown crossed out before
 * a discounted one (Settings → Rates).
 */
export function Price({
  amount,
  unit,
  was = null,
  from = false,
  size = 'md',
  className = '',
}: {
  amount: number
  unit: string | null | undefined
  /** The usual price, when `amount` is a discount. */
  was?: number | null
  from?: boolean
  size?: 'md' | 'lg'
  className?: string
}) {
  const discounted = was !== null && was > amount
  return (
    <p className={`leading-tight text-bd-slate ${size === 'lg' ? 'text-[15px]' : 'text-[14px]'} ${className}`}>
      {/* nowrap keeps "From" with the amount: no break at its trailing space */}
      {from && <span className="whitespace-nowrap">From </span>}
      {discounted && (
        <>
          <s className="whitespace-nowrap tabular-nums decoration-bd-slate/70">
            <span className="sr-only">usually </span>
            {formatMoney(was)}
          </s>{' '}
          <span className="sr-only">now </span>
        </>
      )}
      <span className={`whitespace-nowrap font-semibold tabular-nums text-bd-ink ${size === 'lg' ? 'text-[22px] tracking-[-0.01em]' : 'text-[16px]'}`}>
        {formatMoney(amount)}
      </span>
      {/* A real space before the unit, so a narrow card wraps "/ semester" to its own line */}
      {unit && ' '}
      {unit && (
        <span className="whitespace-nowrap">
          <span aria-hidden="true">/ </span>
          <span className="sr-only"> per </span>
          {unit}
        </span>
      )}
    </p>
  )
}

/** "31 Dec" — when an offer ends, said plainly (no countdown). */
export function offerEndLabel(endsOn: string): string {
  return new Date(`${endsOn}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
}

/**
 * A discount from Settings → Rates: "20% off · Christmas offer · until
 * 31 Dec". Peach, the brand's warmth, not availability green; calm, with
 * the end date as a fact rather than a countdown.
 */
export function DealTag({
  deal,
  compact = false,
  className = '',
}: {
  deal: { name: string; percent: number; ends_on: string }
  /** Just the percentage, for small cards. */
  compact?: boolean
  className?: string
}) {
  const parts = compact
    ? [`${deal.percent}% off`]
    : [`${deal.percent}% off`, deal.name.trim() || null, `until ${offerEndLabel(deal.ends_on)}`]
  return (
    <span
      className={`inline-flex max-w-full items-center rounded-full bg-bd-peach-100 px-2.5 py-1 text-[13px] font-semibold leading-tight text-bd-peach-700 ${className}`}
    >
      <span className="truncate">{parts.filter(Boolean).join(' · ')}</span>
    </span>
  )
}
