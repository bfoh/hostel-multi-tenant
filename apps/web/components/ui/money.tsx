import * as React from 'react'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatMoney, type FormatMoneyOptions } from '@/lib/format'

/**
 * Money — every amount on screen (decision 7): "GH₵1,234.00", true minus,
 * Inter with even-width digits, never wraps. Input is PESEWAS.
 *
 *   <Money value={booking.total_pesewas} />
 *   <Money value={-2000} tone="auto" />           red only because it's negative
 *   <Money value={balance} compact />             GH₵12.4K for tiles and charts
 *   <MoneyDelta value={+1250000} />               ↑ +GH₵12,500.00 (green with an arrow)
 *
 * No green/red by default: colour is opt-in (tone) and is never the only
 * signal (the sign and the arrow carry the meaning too).
 */
export interface MoneyProps extends FormatMoneyOptions, Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> {
  value: number | null | undefined
  tone?: 'default' | 'muted' | 'positive' | 'negative' | 'auto'
}

export function Money({ value, tone = 'default', sign, compact, currency, negative, trimZeros, className, ...props }: MoneyProps) {
  const v = Number(value ?? 0)
  const resolved = tone === 'auto' ? (v < 0 ? 'negative' : 'default') : tone
  return (
    <span
      className={cn(
        'num',
        resolved === 'muted' && 'text-text-tertiary',
        resolved === 'positive' && 'text-success',
        resolved === 'negative' && 'text-danger',
        className,
      )}
      {...props}
    >
      {formatMoney(v, { sign, compact, currency, negative, trimZeros })}
    </span>
  )
}

export function MoneyDelta({
  value,
  className,
  invert = false,
  ...opts
}: { value: number; className?: string; /** true when a rise is bad (costs) */ invert?: boolean } & FormatMoneyOptions) {
  const up = value > 0
  const good = invert ? value < 0 : value > 0
  const Icon = up ? ArrowUpRight : ArrowDownRight
  if (value === 0) {
    return <span className={cn('num text-text-tertiary', className)}>{formatMoney(0, opts)}</span>
  }
  return (
    <span className={cn('num inline-flex items-center gap-0.5', good ? 'text-success' : 'text-danger', className)}>
      <Icon className="size-3.5" aria-hidden="true" />
      {formatMoney(value, { sign: 'always', ...opts })}
    </span>
  )
}

/** Percent change: "↑ 12%" with the same colour rules as MoneyDelta. */
export function PercentDelta({ value, invert = false, className }: { value: number; invert?: boolean; className?: string }) {
  if (!Number.isFinite(value) || value === 0) return <span className={cn('num text-text-tertiary', className)}>0%</span>
  const up = value > 0
  const good = invert ? !up : up
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cn('num inline-flex items-center gap-0.5', good ? 'text-success' : 'text-danger', className)}>
      <Icon className="size-3.5" aria-hidden="true" />
      <span className="sr-only">{up ? 'up' : 'down'} </span>
      {Math.abs(value).toLocaleString('en-GB', { maximumFractionDigits: 1 })}%
    </span>
  )
}
