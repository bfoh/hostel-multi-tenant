import * as React from 'react'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/format'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

/**
 * Shared presentation pieces for the report pages (server-safe, no hooks).
 * Charts use the owner-app chart tokens (teal ramp, amber, neutral) —
 * never violet.
 */

export const REPORTS_CRUMB = { label: 'Reports', href: '/reports' }

/**
 * Flush card bodies (tables, lists) share the card header's 20 px inset on
 * sm+, so titles and the first/last cells line up on one edge.
 */
export const FLUSH_INSET =
  'sm:[&_td:first-child]:pl-5 sm:[&_th:first-child]:pl-5 sm:[&_td:last-child]:pr-5 sm:[&_th:last-child]:pr-5 ' +
  // Only rows that pad themselves 16 px (ListRow and friends) widen to 20 px; list items that
  // set their own padding, and their inner blocks, are left alone.
  'sm:[&_li>.px-4]:px-5'

/** Empty value placeholder: one glyph everywhere. */
export const EMPTY = '—'

/**
 * Display label for an archive period (lib labels are "This Week", "Dec 1 – Dec 7").
 * Sentence case and the app's date format; `inline` lower-cases "this …" for mid-sentence use.
 */
export function periodLabel(p: { idx: number; label: string; from: string; to: string }, mode: 'week' | 'month' | 'year', inline = false) {
  let text: string
  if (p.idx === 0) text = mode === 'week' ? 'This week' : mode === 'month' ? 'This month' : 'This year'
  else if (mode === 'week') text = `${formatDate(p.from, 'dayMonth')} – ${formatDate(p.to, 'short')}`
  else if (mode === 'month') text = formatDate(p.from, 'month')
  else text = p.from.slice(0, 4)
  return inline && p.idx === 0 ? text.toLowerCase() : text
}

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
      <CardHeader actions={actions} className={cn('items-baseline [&>div:last-child]:my-0', flush && 'pb-4')}>
        <CardTitle as="h2">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {toolbar && <div className="mt-3 flex flex-wrap items-center gap-2">{toolbar}</div>}
      </CardHeader>
      {flush ? <div className={cn('border-t border-border-muted', FLUSH_INSET)}>{children}</div> : <CardContent>{children}</CardContent>}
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
  /** Text above the bar, e.g. formatMoney(v, { compact: true }) — keep the currency */
  display: React.ReactNode
  /** Emphasise this column (the current period) */
  current?: boolean
}

/**
 * Vertical column chart (monthly figures). Hairline baseline, three light
 * gridlines, 32 px bars, the current period in the full brand colour and the
 * rest a step lighter. Read by screen readers as a list of label + value.
 */
export function ColumnChart({ data, height = 168, caption }: { data: ColumnDatum[]; height?: number; caption?: string }) {
  const max = Math.max(...data.map((d) => d.value), 1)
  const hasCurrent = data.some((d) => d.current)
  return (
    <figure>
      {caption && <figcaption className="sr-only">{caption}</figcaption>}
      <div className="relative" style={{ height }}>
        {/* gridlines at 1/3 and 2/3, baseline at the bottom */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 top-6 flex max-sm:top-9 flex-col justify-between" aria-hidden="true">
          <span className="border-t border-dashed border-border-muted" />
          <span className="border-t border-dashed border-border-muted" />
          <span className="border-t border-dashed border-border-muted" />
          <span className="border-t border-border-strong" />
        </div>
        <ul className="relative flex h-full items-end gap-1 sm:gap-3">
          {data.map((d) => {
            const pct = (d.value / max) * 100
            const strong = hasCurrent ? d.current : true
            return (
              <li key={d.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
                {/* Every bar keeps its value. Below 640 px the currency moves to its own line above the
                    number, so six values fit side by side without colliding. */}
                <span
                  className={cn(
                    'num mb-1.5 whitespace-nowrap text-center text-xs max-sm:leading-tight',
                    strong ? 'font-medium text-text-primary' : 'text-text-secondary',
                  )}
                >
                  <span className="sr-only">{d.label}: </span>
                  {splitCurrency(d.display)}
                </span>
                <div className="flex h-[calc(100%-1.5rem)] w-8 max-w-full items-end max-sm:h-[calc(100%-2.25rem)]">
                  <div
                    className={cn('w-full rounded-t-[3px]', strong ? 'bg-chart-1' : 'bg-chart-3')}
                    style={{ height: `${Math.max(pct, d.value > 0 ? 2 : 0)}%` }}
                    aria-hidden="true"
                  />
                </div>
              </li>
            )
          })}
        </ul>
      </div>
      <ul className="mt-2 flex gap-1 sm:gap-3" aria-hidden="true">
        {data.map((d) => (
          <li key={d.key} className={cn('flex-1 text-center text-xs', d.current ? 'font-medium text-text-primary' : 'text-text-tertiary')}>
            {d.label}
          </li>
        ))}
      </ul>
    </figure>
  )
}

/** "GH₵14.3K" → currency on its own line on phones, inline from 640 px. Other values pass through. */
function splitCurrency(display: React.ReactNode) {
  if (typeof display !== 'string') return display
  const m = /^(-?GH₵)(.+)$/.exec(display)
  if (!m) return display
  return (
    <>
      <span className="max-sm:block max-sm:text-[11px] max-sm:font-normal max-sm:text-text-tertiary">{m[1]}</span>
      {m[2]}
    </>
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
