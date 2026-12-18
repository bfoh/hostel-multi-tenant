'use client'

import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts'
import { formatDate, formatMoney } from '@/lib/format'

interface Point {
  month:     string  // YYYY-MM
  label:     string
  revenue:   number  // pesewas
  expenses:  number  // pesewas
  netProfit: number  // pesewas
}

const SERIES = [
  { key: 'revenue',   label: 'Revenue',    color: 'hsl(var(--chart-2))', kind: 'bar' },
  { key: 'expenses',  label: 'Expenses',   color: 'hsl(var(--chart-5))', kind: 'bar' },
  { key: 'netProfit', label: 'Net profit', color: 'hsl(var(--chart-4))', kind: 'line' },
] as const

/**
 * Six-month revenue vs expenses (bars) with net profit (line).
 * Owner-app chart tokens only: teal, warm grey, amber. The legend is
 * plain HTML so it stays readable at 12 px and doesn't rely on colour
 * alone (bars vs line marker).
 */
export function TrendChart({ data: raw }: { data: Point[] }) {
  // Axis labels in the app's date style ("Sep", not "Sept 26"); the year shows on the first month and on January.
  const data = raw.map((d, i) => {
    const [mon, year] = formatDate(`${d.month}-01T12:00:00`, 'month').split(' ')
    return { ...d, label: i === 0 || mon === 'Jan' ? `${mon} ${year}` : mon }
  })
  const empty = data.every((d) => !d.revenue && !d.expenses && !d.netProfit)
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-secondary" aria-label="Legend">
        {SERIES.map((s) => (
          <li key={s.key} className="inline-flex items-center gap-1.5">
            {s.kind === 'bar' ? (
              <span className="size-2.5 rounded-[2px]" style={{ background: s.color }} aria-hidden="true" />
            ) : (
              <span className="h-0.5 w-3.5 rounded-full" style={{ background: s.color }} aria-hidden="true" />
            )}
            {s.label}
          </li>
        ))}
      </ul>
      <div className="relative h-60 w-full min-w-0 text-text-tertiary">
        {empty && (
          <p className="absolute inset-0 z-[1] flex items-center justify-center text-sm text-text-secondary">
            No posted activity in the last six months.
          </p>
        )}
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ComposedChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="hsl(var(--chart-grid))" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 12, fill: 'currentColor' }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              tickFormatter={(v: number) => formatMoney(v, { compact: true, trimZeros: true })}
              tick={{ fontSize: 12, fill: 'currentColor' }}
              tickLine={false}
              axisLine={false}
              width={64}
            />
            <Tooltip
              formatter={(value: number, name: string) => [formatMoney(value), name]}
              cursor={{ fill: 'hsl(var(--chart-grid) / 0.5)' }}
              contentStyle={{
                borderRadius: 8,
                border: '1px solid hsl(var(--chart-grid))',
                fontSize: 12,
                boxShadow: '0 4px 16px rgb(0 0 0 / 0.08)',
              }}
            />
            <Bar dataKey="revenue"  name="Revenue"  fill={SERIES[0].color} radius={[3, 3, 0, 0]} maxBarSize={24} isAnimationActive={false} />
            <Bar dataKey="expenses" name="Expenses" fill={SERIES[1].color} radius={[3, 3, 0, 0]} maxBarSize={24} isAnimationActive={false} />
            <Line dataKey="netProfit" name="Net profit" stroke={SERIES[2].color} strokeWidth={2} dot={{ r: 3, strokeWidth: 0, fill: SERIES[2].color }} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
