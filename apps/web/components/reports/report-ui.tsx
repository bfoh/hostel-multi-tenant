import * as React from 'react'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

/**
 * Shared presentation pieces for the report pages (server-safe, no hooks).
 * Charts use the owner-app chart tokens (teal ramp, amber, neutral) —
 * never violet.
 */

export const REPORTS_CRUMB = { label: 'Reports', href: '/reports' }

/** Card with a title row and optional actions, for a chart or a table. */
export function ReportCard({
  title,
  description,
  actions,
  toolbar,
  flush,
  className,
  children,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  /** Controls under the title (e.g. a period picker); wraps cleanly on phones */
  toolbar?: React.ReactNode
  /** No body padding (tables) */
  flush?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <Card className={cn('overflow-hidden', className)}>
      <CardHeader actions={actions} className={flush ? 'pb-4' : undefined}>
        <CardTitle as="h2">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {toolbar && <div className="mt-3 flex flex-wrap items-center gap-2">{toolbar}</div>}
      </CardHeader>
      {flush ? <div className="border-t border-border-muted">{children}</div> : <CardContent>{children}</CardContent>}
    </Card>
  )
}

const TONE_FILL: Record<string, string> = {
  1: 'bg-chart-1',
  2: 'bg-chart-2',
  3: 'bg-chart-3',
  4: 'bg-chart-4',
  5: 'bg-chart-5',
  success: 'bg-success-solid',
  warning: 'bg-warning-solid',
  danger: 'bg-danger-solid',
  info: 'bg-info-solid',
  neutral: 'bg-neutral-solid',
  brand: 'bg-chart-1',
}

export type BarTone = 1 | 2 | 3 | 4 | 5 | 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'brand'

export interface BarListItem {
  key: string
  label: React.ReactNode
  /** Right-hand value text, e.g. <Money/> · 42% */
  value: React.ReactNode
  /** 0–100 bar length */
  pct: number
  tone?: BarTone
  /** Small dot before the label (status legends) */
  dot?: boolean
}

/** Horizontal bars with a label and a value on each row. */
export function BarList({ items, className }: { items: BarListItem[]; className?: string }) {
  return (
    <ul className={cn('flex flex-col gap-3.5', className)}>
      {items.map((it) => {
        const fill = TONE_FILL[String(it.tone ?? 1)] ?? TONE_FILL[1]
        return (
          <li key={it.key}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
              <span className="flex min-w-0 items-center gap-2 text-text-primary">
                {it.dot && <span className={cn('size-2 shrink-0 rounded-full', fill)} aria-hidden="true" />}
                <span className="truncate">{it.label}</span>
              </span>
              <span className="num shrink-0 text-text-secondary">{it.value}</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken" aria-hidden="true">
              <div className={cn('h-full rounded-full', fill)} style={{ width: `${Math.max(0, Math.min(100, it.pct))}%` }} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** Inline bar for a table cell. */
export function InlineBar({ pct, tone = 1, className }: { pct: number; tone?: BarTone; className?: string }) {
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken', className)} aria-hidden="true">
      <div className={cn('h-full rounded-full', TONE_FILL[String(tone)] ?? TONE_FILL[1])} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </div>
  )
}

export interface ColumnDatum {
  key: string
  label: string
  value: number
  /** Text above the bar (e.g. compact money) */
  display: React.ReactNode
}

/** Simple vertical column chart (monthly revenue). Accessible as a list. */
export function ColumnChart({ data, height = 160, caption }: { data: ColumnDatum[]; height?: number; caption?: string }) {
  const max = Math.max(...data.map((d) => d.value), 1)
  return (
    <figure>
      {caption && <figcaption className="sr-only">{caption}</figcaption>}
      <ul className="flex items-end gap-2 sm:gap-4" style={{ height }}>
        {data.map((d) => {
          const pct = (d.value / max) * 100
          return (
            <li key={d.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
              <span className="num hidden whitespace-nowrap text-xs text-text-secondary sm:block">{d.display}</span>
              <span className="num whitespace-nowrap text-xs text-text-secondary sm:hidden" aria-hidden="true">
                {typeof d.display === 'string' ? d.display.replace('GH₵', '') : d.display}
              </span>
              <div className="flex w-full max-w-14 flex-1 items-end">
                <div
                  className="w-full rounded-t-[4px] bg-chart-1"
                  style={{ height: `${Math.max(pct, d.value > 0 ? 3 : 0)}%` }}
                  aria-hidden="true"
                />
              </div>
              <span className="hidden whitespace-nowrap text-xs text-text-tertiary sm:block">{d.label}</span>
              <span className="whitespace-nowrap text-xs text-text-tertiary sm:hidden" aria-hidden="true">{d.label.split(' ')[0]}</span>
            </li>
          )
        })}
      </ul>
    </figure>
  )
}

/** Small legend chip row under a chart. */
export function Legend({ items }: { items: { label: React.ReactNode; tone: BarTone }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-text-secondary">
      {items.map((it, i) => (
        <li key={i} className="flex items-center gap-1.5">
          <span className={cn('size-2 rounded-full', TONE_FILL[String(it.tone)])} aria-hidden="true" />
          {it.label}
        </li>
      ))}
    </ul>
  )
}
