'use client'

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { useEffect, useState } from 'react'
import { formatDate } from '@/lib/format'

interface DataPoint {
  date: string
  occupied: number
  total: number
  pct: number
}

/** "Thu" on the axis; the tooltip gives the full day. */
function shortDay(dateStr: string) {
  return formatDate(dateStr, 'weekday').split(' ')[0]
}

/**
 * The chart drawn as plain HTML + SVG at the chart's exact height. It is the
 * first paint (server render, slow phones) and the loading skeleton, so the
 * card is never an empty box while Recharts measures itself. With `data` it
 * already shows the real line; without, a soft pulsing placeholder.
 */
export function OccupancyChartFrame({ data, pulse = false }: { data?: DataPoint[]; pulse?: boolean }) {
  const pts = data && data.length > 1
    ? data.map((d, i) => [(i / (data.length - 1)) * 100, 100 - Math.max(0, Math.min(100, d.pct))] as const)
    : null
  const line = pts?.map(([x, y]) => `${x},${y}`).join(' ')
  return (
    <div className="relative h-full w-full" aria-hidden="true">
      {/* y axis + gridlines: plot area is top 10 px, bottom 30 px, left 44 px */}
      <div className="absolute inset-x-0 bottom-[30px] top-[10px] flex flex-col justify-between">
        {[100, 75, 50, 25, 0].map((t) => (
          <div key={t} className="relative h-0">
            <span className="num absolute -top-2 left-0 w-[38px] text-right text-xs leading-4 text-text-tertiary">{t}%</span>
            <span className="absolute left-[44px] right-2 top-0 h-px bg-[hsl(var(--chart-grid))]" />
          </div>
        ))}
      </div>
      <div className="absolute bottom-[30px] left-[44px] right-2 top-[10px]">
        {pts ? (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full overflow-visible">
            <polygon points={`0,100 ${line} 100,100`} fill="hsl(var(--chart-2) / 0.14)" />
            <polyline points={line} fill="none" stroke="hsl(var(--chart-1))" strokeWidth={2} vectorEffect="non-scaling-stroke" />
          </svg>
        ) : (
          <div className={`absolute inset-x-0 bottom-0 top-[45%] rounded-sm bg-gradient-to-b from-[hsl(var(--chart-2)/0.14)] to-transparent ${pulse ? 'animate-pulse motion-reduce:animate-none' : ''}`} />
        )}
      </div>
      {data && data.length > 1 && (
        <div className="absolute bottom-0 left-[44px] right-2 flex h-[22px] justify-between">
          {data.map((d) => (
            <span key={d.date} className="flex w-0 justify-center whitespace-nowrap text-xs text-text-tertiary">
              {shortDay(d.date)}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export function OccupancyAreaChart({ data }: { data: DataPoint[] }) {
  // Recharts measures in the browser; until then show the frame, not a blank.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  return (
    <div className="h-52 w-full min-w-0 text-text-tertiary sm:h-56">
      {!mounted ? (
        <OccupancyChartFrame data={data} />
      ) : (
      <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 560, height: 224 }}>
        <AreaChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="occupancyFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(var(--chart-2))" stopOpacity={0.22} />
              <stop offset="100%" stopColor="hsl(var(--chart-2))" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="hsl(var(--chart-grid))" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={shortDay}
            tick={{ fontSize: 12, fill: 'currentColor' }}
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
            minTickGap={8}
          />
          <YAxis
            domain={[0, 100]}
            allowDataOverflow
            ticks={[0, 25, 50, 75, 100]}
            tickFormatter={(v: number) => `${v}%`}
            tick={{ fontSize: 12, fill: 'currentColor' }}
            axisLine={false}
            tickLine={false}
            width={44}
          />
          <Tooltip
            formatter={(value: number, _name: string, item: { payload?: DataPoint }) => [
              `${value}%${item.payload ? ` · ${item.payload.occupied} of ${item.payload.total} rooms` : ''}`,
              'Occupancy',
            ]}
            labelFormatter={(d: string) => formatDate(d, 'weekday')}
            cursor={{ stroke: 'hsl(var(--chart-grid))' }}
            contentStyle={{
              borderRadius: 8,
              border: '1px solid hsl(var(--chart-grid))',
              fontSize: 12,
              boxShadow: '0 4px 16px rgb(0 0 0 / 0.08)',
            }}
          />
          <Area
            type="monotone"
            dataKey="pct"
            stroke="hsl(var(--chart-1))"
            strokeWidth={2}
            fill="url(#occupancyFill)"
            dot={{ r: 3, strokeWidth: 0, fill: 'hsl(var(--chart-1))' }}
            activeDot={{ r: 4.5, strokeWidth: 2, stroke: 'hsl(var(--color-surface))', fill: 'hsl(var(--chart-1))' }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
      )}
    </div>
  )
}
