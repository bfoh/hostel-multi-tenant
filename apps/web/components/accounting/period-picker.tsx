'use client'

import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { useMemo } from 'react'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { DatePicker, DateRangePicker } from '@/components/ui/date-picker'
import { NativeSelect } from '@/components/ui/input'
import { toISODate } from '@/lib/format'

/** YYYY-MM-DD from UTC parts, so the result never shifts with the device's time zone. */
function fmt(d: Date) {
  return d.toISOString().slice(0, 10)
}
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d))

function presets(): { id: string; label: string; from: string; to: string }[] {
  // Today in Accra time, the same calendar the server uses for its defaults.
  const [y, m1, d] = toISODate(new Date()).split('-').map(Number)
  const m = m1 - 1

  const startOfMonth = utc(y, m, 1)
  const endOfToday   = utc(y, m, d)

  const startOfLastMonth = utc(y, m - 1, 1)
  const endOfLastMonth   = utc(y, m, 0)

  const startOfQuarter = utc(y, Math.floor(m / 3) * 3, 1)
  const startOfYear    = utc(y, 0, 1)
  const startOfLastYear = utc(y - 1, 0, 1)
  const endOfLastYear   = utc(y - 1, 11, 31)

  return [
    { id: 'mtd',        label: 'This month',      from: fmt(startOfMonth),     to: fmt(endOfToday) },
    { id: 'last-month', label: 'Last month',      from: fmt(startOfLastMonth), to: fmt(endOfLastMonth) },
    { id: 'qtd',        label: 'This quarter',    from: fmt(startOfQuarter),   to: fmt(endOfToday) },
    { id: 'ytd',        label: 'Year to date',    from: fmt(startOfYear),      to: fmt(endOfToday) },
    { id: 'last-year',  label: 'Last year',       from: fmt(startOfLastYear),  to: fmt(endOfLastYear) },
  ]
}

interface Props {
  from: string
  to: string
  /** Use single-date mode (Balance Sheet "as of"). Hides "from" input and emits ?asOf= only. */
  mode?: 'range' | 'asOf'
  asOf?: string
}

/**
 * Period controls for statements. Same query params as before
 * (?from=&to= or ?asOf=), now on the shared SegmentedControl and
 * date pickers so no dd.mm.yyyy fields are shown.
 */
export function PeriodPicker({ from, to, mode = 'range', asOf }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams()

  const items = useMemo(() => presets(), [])
  const today = toISODate(new Date())

  const apply = (params: Record<string, string>) => {
    const next = new URLSearchParams(search.toString())
    Object.entries(params).forEach(([k, v]) => next.set(k, v))
    router.push(`${pathname}?${next.toString()}`)
  }

  if (mode === 'asOf') {
    const value = asOf ?? today
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-text-secondary">As at</span>
        <DatePicker
          aria-label="Balance sheet date"
          value={value}
          max={today}
          onValueChange={(v) => v && apply({ asOf: v })}
          className="w-auto min-w-[10.5rem]"
        />
      </div>
    )
  }

  const activePreset = items.find((p) => p.from === from && p.to === to)?.id ?? ''

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      {/* Phone: a select, so no preset label is ever cut off */}
      <NativeSelect
        aria-label="Period"
        size="sm"
        className="sm:hidden"
        value={activePreset}
        onChange={(e) => {
          const p = items.find((x) => x.id === e.target.value)
          if (p) apply({ from: p.from, to: p.to })
        }}
      >
        {items.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        {activePreset === '' && <option value="">Custom dates</option>}
      </NativeSelect>
      <SegmentedControl
        className="hidden sm:inline-flex"
        aria-label="Period"
        size="sm"
        value={activePreset}
        onValueChange={(id) => {
          const p = items.find((x) => x.id === id)
          if (p) apply({ from: p.from, to: p.to })
        }}
        options={items.map((p) => ({ value: p.id, label: p.label }))}
      />
      <DateRangePicker
        aria-label="Custom period"
        size="sm"
        value={{ from, to }}
        max={today}
        presets={items.map((p) => ({ label: p.label, from: p.from, to: p.to }))}
        onValueChange={(v) => {
          if (v.from && v.to) apply({ from: v.from, to: v.to })
        }}
        className="w-full sm:w-auto sm:min-w-[12rem]"
      />
    </div>
  )
}
