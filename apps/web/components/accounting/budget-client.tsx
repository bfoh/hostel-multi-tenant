'use client'

import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Check, Pencil, X } from 'lucide-react'

import { cn } from '@/lib/utils'
import { formatMoney, formatPercent } from '@/lib/format'
import type { BudgetVarianceRow } from '@/lib/data/budgets'
import { Money } from '@/components/ui/money'
import { MoneyInput } from '@/components/ui/money-input'
import { Button, IconButton } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/feedback'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const

export function BudgetMonthPicker({ year, month }: { year: number; month: number }) {
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams()

  const update = (y: number, m: number) => {
    const next = new URLSearchParams(search.toString())
    next.set('year',  String(y))
    next.set('month', String(m))
    router.push(`${pathname}?${next.toString()}`)
  }

  return (
    <div className="flex items-center gap-2">
      <Select
        aria-label="Month"
        size="sm"
        value={String(month)}
        onValueChange={(v) => update(year, parseInt(v, 10))}
        options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))}
        className="w-36"
      />
      <Select
        aria-label="Year"
        size="sm"
        value={String(year)}
        onValueChange={(v) => update(parseInt(v, 10), month)}
        options={Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 2 + i).map((y) => ({ value: String(y), label: String(y) }))}
        className="w-24"
      />
    </div>
  )
}

export function BudgetVarianceTable({
  year,
  month,
  revenue,
  expenses,
}: {
  year:     number
  month:    number
  revenue:  BudgetVarianceRow[]
  expenses: BudgetVarianceRow[]
}) {
  return (
    <div className="flex flex-col gap-6">
      <Section title="Revenue" rows={revenue} year={year} month={month} />
      <Section title="Expenses" rows={expenses} year={year} month={month} />
    </div>
  )
}

const GRID = 'md:grid md:grid-cols-[minmax(0,1fr)_11rem_9rem_10rem_5rem] md:items-center md:gap-3'

function Section({
  title, rows, year, month,
}: {
  title: string
  rows:  BudgetVarianceRow[]
  year:  number
  month: number
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="px-1 text-[15px] font-semibold text-text-primary">{title}</h2>
      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState size="sm" title={`No ${title.toLowerCase()} accounts`} description="Add accounts to the chart of accounts to budget for them." />
        ) : (
          <div role="table" aria-label={`${title} budget and actual`}>
            <div role="row" className={cn('hidden h-9 bg-surface-raised px-4 text-xs font-medium text-text-secondary sm:px-5', GRID)}>
              <span role="columnheader">Account</span>
              <span role="columnheader" className="text-right">Budget</span>
              <span role="columnheader" className="text-right">Actual</span>
              <span role="columnheader" className="text-right">Variance</span>
              <span role="columnheader" className="text-right">%</span>
            </div>
            <div className="divide-y divide-border-muted border-t border-border">
              {rows.map((r) => (
                <BudgetRow key={r.account_id} row={r} year={year} month={month} />
              ))}
            </div>
          </div>
        )}
      </Card>
    </section>
  )
}

function Variance({ row }: { row: BudgetVarianceRow }) {
  if (row.variance === 0) return <span className="num text-text-tertiary">—</span>
  const Icon = row.variance > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cn('num inline-flex items-center gap-0.5 whitespace-nowrap', row.isFavorable ? 'text-success' : 'text-danger')}>
      <Icon className="size-3.5" aria-hidden="true" />
      {formatMoney(row.variance, { sign: 'always' })}
      <span className="sr-only">{row.isFavorable ? ' (better than budget)' : ' (worse than budget)'}</span>
    </span>
  )
}

function BudgetRow({
  row, year, month,
}: {
  row:   BudgetVarianceRow
  year:  number
  month: number
}) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft]     = useState((row.budget / 100).toFixed(2))
  const [saving, setSaving]   = useState(false)
  const [error, setError]     = useState<string | null>(null)

  async function save() {
    setError(null)
    const num = parseFloat(draft)
    if (!Number.isFinite(num) || num < 0) {
      setError('Enter an amount of 0 or more')
      return
    }
    setSaving(true)
    try {
      const res = await fetch('/api/accounting/budgets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account_id: row.account_id,
          year,
          month,
          amount: Math.round(num * 100),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error ?? `Couldn’t save (${res.status})`); setSaving(false); return }
      setEditing(false)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save')
    } finally {
      setSaving(false)
    }
  }

  const budgetCell = editing ? (
    <form
      className="flex items-center justify-end gap-1"
      onSubmit={(e) => { e.preventDefault(); save() }}
    >
      <MoneyInput
        aria-label={`Budget for ${row.name}`}
        size="sm"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        disabled={saving}
        autoFocus
        className="w-full md:w-24"
      />
      <IconButton type="submit" label="Save budget" icon={<Check />} variant="primary" size="sm" loading={saving} />
      <IconButton type="button" label="Cancel" icon={<X />} size="sm" onClick={() => { setEditing(false); setError(null); setDraft((row.budget / 100).toFixed(2)) }} />
    </form>
  ) : row.budget > 0 ? (
    <button
      type="button"
      onClick={() => setEditing(true)}
      className="group inline-flex min-h-10 items-center gap-1.5 rounded-md px-2 text-sm text-text-primary hover:bg-surface-sunken md:min-h-8"
      aria-label={`Edit budget for ${row.name}, currently ${formatMoney(row.budget)}`}
    >
      <Pencil className="size-3.5 text-text-placeholder group-hover:text-text-secondary" aria-hidden="true" />
      <Money value={row.budget} />
    </button>
  ) : (
    <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(true)} aria-label={`Set budget for ${row.name}`}>
      Set budget
    </Button>
  )

  return (
    <div role="row" className={cn('px-4 py-3 sm:px-5 md:min-h-12 md:py-1.5', GRID)}>
      <div role="cell" className="flex min-w-0 items-baseline gap-2">
        <span className="num w-11 shrink-0 text-xs text-text-tertiary">{row.code}</span>
        <span className="min-w-0 truncate text-sm text-text-primary">{row.name}</span>
      </div>

      {/* Phone: budget, actual and variance under the name */}
      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 pl-[3.25rem] text-[13px] md:hidden">
        <span className="text-text-tertiary">Budget</span>
        <span className="text-right">{budgetCell}</span>
        <span className="text-text-tertiary">Actual</span>
        <span className="num text-right text-text-primary">{row.actual > 0 ? <Money value={row.actual} /> : '—'}</span>
        <span className="text-text-tertiary">Variance</span>
        <span className="text-right"><Variance row={row} /></span>
      </div>

      <div role="cell" className="hidden text-right md:block">{budgetCell}</div>
      <div role="cell" className="num hidden text-right text-sm text-text-primary md:block">
        {row.actual > 0 ? <Money value={row.actual} /> : <span className="text-text-tertiary">—</span>}
      </div>
      <div role="cell" className="hidden text-right text-sm md:block"><Variance row={row} /></div>
      <div role="cell" className="num hidden text-right text-[13px] text-text-secondary md:block">
        {row.variancePct === null ? '—' : `${row.variancePct >= 0 ? '+' : ''}${formatPercent(row.variancePct, 1)}`}
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-danger md:col-span-5 md:text-right">{error}</p>}
    </div>
  )
}
