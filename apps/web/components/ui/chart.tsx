'use client'

import * as React from 'react'
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts'
import { cn } from '@/lib/utils'
import { formatMoney } from '@/lib/format'

/**
 * Shared chart kit for the owner app (Recharts, already a dependency).
 * Owner-app chart tokens only (--chart-1…5: deep teal, teal, pale teal,
 * amber, warm grey); never violet. Everything is static (no entry
 * animation), so reduced motion needs no special case.
 *
 *   <ComboChart
 *     data={months}                       // [{ label: 'Dec', revenue: 1200000, expenses: 800000, net: 400000 }]
 *     series={[
 *       { key: 'revenue',  label: 'Revenue',    kind: 'bar',  tone: 2 },
 *       { key: 'expenses', label: 'Expenses',   kind: 'bar',  tone: 5 },
 *       { key: 'net',      label: 'Net profit', kind: 'line', tone: 4 },
 *     ]}
 *     format="money"                      // pesewas → GH₵ on the axis and in the tooltip
 *     empty="No posted activity in the last six months."
 *   />
 *
 * The legend is plain HTML (12 px, readable) and marks bars with a square and
 * lines with a stroke, so colour is never the only difference. For a single
 * series of monthly columns with value labels, use ColumnChart in
 * components/reports/report-ui (server, no JS).
 */

export type ChartTone = 1 | 2 | 3 | 4 | 5

export const chartColor = (tone: ChartTone) => `hsl(var(--chart-${tone}))`

export const CHART = {
  grid: 'hsl(var(--chart-grid))',
  tick: { fontSize: 12, fill: 'currentColor' },
  tooltip: {
    borderRadius: 8,
    border: '1px solid hsl(var(--chart-grid))',
    fontSize: 12,
    boxShadow: '0 4px 16px rgb(0 0 0 / 0.08)',
  } as React.CSSProperties,
  cursor: { fill: 'hsl(var(--chart-grid) / 0.5)' },
} as const

export interface ChartSeries {
  key: string
  label: string
  kind: 'bar' | 'line' | 'area'
  tone: ChartTone
}

type Format = 'money' | 'number' | 'percent' | ((v: number) => string)

function formatter(format: Format, compact: boolean) {
  if (typeof format === 'function') return format
  if (format === 'money') return (v: number) => formatMoney(v, compact ? { compact: true, trimZeros: true } : undefined)
  if (format === 'percent') return (v: number) => `${Math.round(v)}%`
  return (v: number) => new Intl.NumberFormat('en-GB', compact ? { notation: 'compact' } : undefined).format(v)
}

export function ChartLegend({ series, className }: { series: ChartSeries[]; className?: string }) {
  return (
    <ul className={cn('flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-secondary', className)} aria-label="Legend">
      {series.map((s) => (
        <li key={s.key} className="inline-flex items-center gap-1.5">
          {s.kind === 'line' ? (
            <span className="h-0.5 w-3.5 rounded-full" style={{ background: chartColor(s.tone) }} aria-hidden="true" />
          ) : (
            <span className="size-2.5 rounded-[2px]" style={{ background: chartColor(s.tone) }} aria-hidden="true" />
          )}
          {s.label}
        </li>
      ))}
    </ul>
  )
}

export function ComboChart<T extends Record<string, unknown>>({
  data,
  series,
  xKey = 'label',
  format = 'number',
  height = 240,
  empty,
  legend = true,
  caption,
  className,
}: {
  data: T[]
  series: ChartSeries[]
  /** Field holding the x-axis label */
  xKey?: string
  format?: Format
  height?: number
  /** Shown over the empty plot when every value is 0 */
  empty?: React.ReactNode
  legend?: boolean
  /** Read by screen readers instead of the drawing */
  caption?: string
  className?: string
}) {
  const isEmpty = data.every((d) => series.every((s) => !Number(d[s.key] ?? 0)))
  const axis = formatter(format, true)
  const full = formatter(format, false)
  return (
    <figure className={cn('flex flex-col gap-3', className)}>
      {caption && <figcaption className="sr-only">{caption}</figcaption>}
      {legend && <ChartLegend series={series} />}
      <div className="relative w-full min-w-0 text-text-tertiary" style={{ height }} aria-hidden={caption ? true : undefined}>
        {isEmpty && empty && (
          <p className="absolute inset-0 z-[1] flex items-center justify-center text-sm text-text-secondary">{empty}</p>
        )}
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ComposedChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={CHART.grid} vertical={false} />
            <XAxis dataKey={xKey} tick={CHART.tick} tickLine={false} axisLine={false} />
            <YAxis tickFormatter={axis} tick={CHART.tick} tickLine={false} axisLine={false} width={64} />
            <Tooltip formatter={(v: number, name: string) => [full(v), name]} cursor={CHART.cursor} contentStyle={CHART.tooltip} />
            {series.map((s) =>
              s.kind === 'bar' ? (
                <Bar key={s.key} dataKey={s.key} name={s.label} fill={chartColor(s.tone)} radius={[3, 3, 0, 0]} maxBarSize={24} isAnimationActive={false} />
              ) : s.kind === 'area' ? (
                <Area key={s.key} dataKey={s.key} name={s.label} type="monotone" stroke={chartColor(s.tone)} strokeWidth={2} fill={chartColor(s.tone)} fillOpacity={0.08} isAnimationActive={false} />
              ) : (
                <Line key={s.key} dataKey={s.key} name={s.label} type="monotone" stroke={chartColor(s.tone)} strokeWidth={2} dot={{ r: 3, strokeWidth: 0, fill: chartColor(s.tone) }} isAnimationActive={false} />
              ),
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </figure>
  )
}
