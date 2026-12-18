'use client'

import * as React from 'react'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { Money } from '@/components/ui/money'
import { formatPercent } from '@/lib/format'

interface Period {
  revenue: number
  expenses: number
  netProfit: number
  bookingRevenue: number
  otherRevenue: number
}

/**
 * Profit for the month or the year to date, switched in place.
 * Both periods are already loaded by the page; this only chooses
 * which one to show. Colour only when the result is a loss.
 */
export function ProfitSummary({ mtd, ytd }: { mtd: Period; ytd: Period }) {
  const [period, setPeriod] = React.useState<'mtd' | 'ytd'>('mtd')
  const d = period === 'mtd' ? mtd : ytd
  const margin = d.revenue > 0 ? (d.netProfit / d.revenue) * 100 : null
  const loss = d.netProfit < 0

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-text-primary">Profit</h2>
        <SegmentedControl
          aria-label="Profit period"
          size="sm"
          value={period}
          onValueChange={(v) => setPeriod(v as 'mtd' | 'ytd')}
          options={[
            { value: 'mtd', label: 'This month' },
            { value: 'ytd', label: 'Year to date' },
          ]}
        />
      </div>

      <div>
        <p className="text-[13px] font-medium text-text-secondary">{loss ? 'Net loss' : 'Net profit'}</p>
        <p className="mt-1 font-display text-[28px] font-semibold leading-9 tracking-[-0.02em] text-text-primary sm:text-[32px]">
          <Money value={d.netProfit} tone="auto" />
        </p>
        {margin !== null && (
          <p className="mt-1 text-[13px] text-text-tertiary">
            {formatPercent(margin, 1)} margin on revenue
          </p>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-4 border-t border-border-muted pt-4">
        <div>
          <dt className="text-[13px] text-text-secondary">Revenue</dt>
          <dd className="mt-0.5 text-base font-semibold text-text-primary"><Money value={d.revenue} /></dd>
        </div>
        <div>
          <dt className="text-[13px] text-text-secondary">Expenses</dt>
          <dd className="mt-0.5 text-base font-semibold text-text-primary"><Money value={d.expenses} /></dd>
        </div>
      </dl>

      {d.otherRevenue >= 0 && (
      <p className="text-xs text-text-tertiary">
        Includes <Money value={d.bookingRevenue} /> from bookings and folios
        {d.otherRevenue > 0 && <> and <Money value={d.otherRevenue} /> other income</>}.
      </p>
      )}
    </div>
  )
}
