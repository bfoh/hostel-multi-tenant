import * as React from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { MetricLabel } from './info-tip'

/**
 * StatStrip and StatCard — key numbers. No icon tiles, no colour blocks:
 * a quiet label, a big number, an optional comparison line.
 *
 *   <StatStrip>
 *     <Stat label="Occupancy" value="84%" hint="21 of 25 beds" info="Beds occupied tonight ÷ all beds." />
 *     <Stat label="Collected this month" value={<Money value={1234500} />} delta={<PercentDelta value={12} />} hint="vs Nov" />
 *     <Stat label="Overdue" value={<Money value={56000} />} tone="danger" href="/invoices?status=overdue" />
 *   </StatStrip>
 *
 * StatStrip is one bordered panel split by hairlines. Columns follow the
 * strip's own width: 2 on phones, then 3, then all of them (up to 6) once
 * each cell gets about 200 px, so amounts never clip in narrow columns.
 * With 3 or 5 stats the first spans the row while they sit two across, so
 * no cell is ever left empty. StatCard is the same content as a stand-alone
 * card, for grids that mix stats with other cards.
 */

export interface StatProps {
  label: React.ReactNode
  value: React.ReactNode
  /** Definition and date range, shown from an (i) after the label */
  info?: React.ReactNode
  /** Small line under the value: "21 of 25 beds", "vs last month" */
  hint?: React.ReactNode
  /** <PercentDelta/> or <MoneyDelta/> shown before the hint */
  delta?: React.ReactNode
  /** Colours the value: only for states that need attention */
  tone?: 'default' | 'danger' | 'warning' | 'success'
  /** Makes the whole stat a link */
  href?: string
  /** A small icon in a tinted circle before the label */
  icon?: React.ReactNode
  className?: string
}

function StatBody({ label, value, hint, delta, info, tone = 'default', icon }: StatProps) {
  return (
    <>
      <dt className={cn('text-[13px] font-medium leading-[18px] text-text-secondary', icon && 'flex items-center gap-2 max-sm:flex-col max-sm:items-start max-sm:gap-2')}>
        {icon && (
          <span
            aria-hidden="true"
            className={cn(
              'flex size-6 shrink-0 items-center justify-center rounded-full [&>svg]:size-3.5',
              tone === 'danger' ? 'bg-danger-subtle text-danger' : 'bg-brand-subtle text-brand-text',
            )}
          >
            {icon}
          </span>
        )}
        <MetricLabel label={label} info={info} />
      </dt>
      <dd
        className={cn(
          // Clamped so long amounts (GH₵35,050.00) fit a half-width phone tile
          'num mt-1 text-[clamp(1.0625rem,5.2vw,1.25rem)] font-semibold leading-7 tracking-[-0.015em] text-text-primary sm:text-2xl sm:leading-8',
          tone === 'danger' && 'text-danger',
          tone === 'warning' && 'text-warning',
          tone === 'success' && 'text-success',
        )}
      >
        {value}
      </dd>
      {(hint || delta) && (
        // Phones: one line, so tiles in a row stay the same height
        <dd className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[13px] leading-[18px] text-text-tertiary max-sm:flex-nowrap">
          {delta}
          {hint && <span className="max-sm:min-w-0 max-sm:truncate">{hint}</span>}
        </dd>
      )}
    </>
  )
}

export function Stat(props: StatProps) {
  const { href, className } = props
  const inner = (
    <dl className="min-w-0">
      <StatBody {...props} />
    </dl>
  )
  const base = 'relative min-w-0 bg-surface px-4 py-3.5 sm:px-5 sm:py-4'
  if (href) {
    // A stretched link covers the tile, and the (i) button sits above it, so
    // the tile opens its list without nesting a button inside a link.
    return (
      <div className={cn(base, 'pr-8 transition-colors duration-fast has-[>a:hover]:bg-surface-raised sm:pr-9', className)}>
        <Link
          href={href}
          className="absolute inset-0 z-0 rounded-[inherit] focus-visible:-outline-offset-2"
        >
          <span className="sr-only">{typeof props.label === 'string' ? `Open ${props.label.toLowerCase()}` : 'Open list'}</span>
        </Link>
        <ChevronRight className="pointer-events-none absolute right-3 top-3.5 size-4 text-text-tertiary sm:right-4 sm:top-4" aria-hidden="true" />
        <div className="pointer-events-none relative [&_button]:pointer-events-auto">{inner}</div>
      </div>
    )
  }
  return <div className={cn(base, className)}>{inner}</div>
}

export function StatStrip({
  className,
  children,
  columns,
  stackNarrow,
}: {
  className?: string
  children: React.ReactNode
  columns?: 2 | 3 | 4 | 5 | 6
  /** One stat per row when the strip is under 380 px (long amounts on small phones) */
  stackNarrow?: boolean
}) {
  const count = columns ?? Math.min(6, Math.max(2, React.Children.count(children))) as 2 | 3 | 4 | 5 | 6
  // Columns follow the strip's own width (container queries), not the window,
  // so 5-6 stats in a 900 px content column step down to 3 per row instead of
  // clipping amounts. Roughly 200 px per cell before a row widens.
  // Odd counts never leave an empty cell: while two to a row, the first stat
  // (the headline) spans the full width.
  const cols = {
    2: '',
    3: '[@container(max-width:599px)]:[&>*:first-child]:col-span-2 [@container(min-width:600px)]:grid-cols-3',
    4: '[@container(min-width:760px)]:grid-cols-4',
    5: '[@container(max-width:1039px)]:[&>*:first-child]:col-span-2 [@container(min-width:1040px)]:grid-cols-5',
    6: '[@container(min-width:600px)]:grid-cols-3 [@container(min-width:1200px)]:grid-cols-6',
  }[count]
  return (
    <div className={cn('overflow-hidden rounded-lg border border-border bg-surface [container-type:inline-size]', className)}>
      {/* Hairlines are inset shadows on each cell; the -1px margins push the
          outer right/bottom lines under the clipped edge, so incomplete
          rows never show grey blocks. */}
      <div
        className={cn(
          '-mb-px -mr-px grid grid-cols-2 [&>*]:min-w-0 [&>*]:shadow-[inset_-1px_-1px_0_hsl(var(--color-border))]',
          cols,
          stackNarrow && '[@container(max-width:379px)]:grid-cols-1',
        )}
      >
        {children}
      </div>
    </div>
  )
}

export function StatCard({ className, ...props }: StatProps) {
  return <Stat {...props} className={cn('rounded-lg border border-border', className)} />
}
