import * as React from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'

/**
 * StatStrip and StatCard — key numbers. No icon tiles, no colour blocks:
 * a quiet label, a big number, an optional comparison line.
 *
 *   <StatStrip>
 *     <Stat label="Occupancy" value="84%" hint="21 of 25 beds" />
 *     <Stat label="Collected this month" value={<Money value={1234500} />} delta={<PercentDelta value={12} />} hint="vs Nov" />
 *     <Stat label="Overdue" value={<Money value={56000} />} tone="danger" href="/invoices?status=overdue" />
 *   </StatStrip>
 *
 * StatStrip is one bordered panel split by hairlines (2 columns on phone,
 * up to 6 across on desktop). StatCard is the same content as a stand-alone
 * card, for grids that mix stats with other cards.
 */

export interface StatProps {
  label: React.ReactNode
  value: React.ReactNode
  /** Small line under the value: "21 of 25 beds", "vs last month" */
  hint?: React.ReactNode
  /** <PercentDelta/> or <MoneyDelta/> shown before the hint */
  delta?: React.ReactNode
  /** Colours the value: only for states that need attention */
  tone?: 'default' | 'danger' | 'warning' | 'success'
  /** Makes the whole stat a link */
  href?: string
  className?: string
}

function StatBody({ label, value, hint, delta, tone = 'default' }: StatProps) {
  return (
    <>
      <dt className="text-[13px] font-medium leading-[18px] text-text-secondary">{label}</dt>
      <dd
        className={cn(
          'num mt-1 text-xl font-semibold leading-7 tracking-[-0.015em] text-text-primary sm:text-2xl sm:leading-8',
          tone === 'danger' && 'text-danger',
          tone === 'warning' && 'text-warning',
          tone === 'success' && 'text-success',
        )}
      >
        {value}
      </dd>
      {(hint || delta) && (
        <dd className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[13px] leading-[18px] text-text-tertiary">
          {delta}
          {hint && <span>{hint}</span>}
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
    return (
      <Link href={href} className={cn(base, 'transition-colors duration-fast hover:bg-surface-raised', className)}>
        {inner}
      </Link>
    )
  }
  return <div className={cn(base, className)}>{inner}</div>
}

export function StatStrip({ className, children, columns }: { className?: string; children: React.ReactNode; columns?: 2 | 3 | 4 | 5 | 6 }) {
  const count = columns ?? Math.min(6, Math.max(2, React.Children.count(children))) as 2 | 3 | 4 | 5 | 6
  const lg = { 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5', 6: 'lg:grid-cols-6' }[count]
  const md = { 2: 'md:grid-cols-2', 3: 'md:grid-cols-3', 4: 'md:grid-cols-4', 5: 'md:grid-cols-3', 6: 'md:grid-cols-3' }[count]
  return (
    <div className={cn('overflow-hidden rounded-lg border border-border bg-surface', className)}>
      {/* Hairlines are inset shadows on each cell; the -1px margins push the
          outer right/bottom lines under the clipped edge, so incomplete
          rows never show grey blocks. */}
      <div className={cn('-mb-px -mr-px grid grid-cols-2 [&>*]:shadow-[inset_-1px_-1px_0_hsl(var(--color-border))]', md, lg)}>
        {children}
      </div>
    </div>
  )
}

export function StatCard({ className, ...props }: StatProps) {
  return <Stat {...props} className={cn('rounded-lg border border-border', className)} />
}
