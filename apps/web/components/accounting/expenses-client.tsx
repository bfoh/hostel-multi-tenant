'use client'

import { useState, useMemo } from 'react'
import { Plus, Trash2, Receipt } from 'lucide-react'
import { useBulkSelect, BulkActionBar } from '@/components/ui/bulk-select'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { Checkbox } from '@/components/ui/checkbox'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { MoneyInput } from '@/components/ui/money-input'
import { DatePicker, DateRangePicker } from '@/components/ui/date-picker'
import { FormGrid } from '@/components/ui/form-layout'
import { FilterBar, SearchInput } from '@/components/ui/filter-bar'
import { TableCard, Table, THead, TBody, TFoot, TR, TH, TD } from '@/components/ui/table'
import { EmptyState, Alert } from '@/components/ui/feedback'
import { RowMenu } from '@/components/accounting/row-menu'
import { Sheet, SheetContent, SheetFooter } from '@/components/ui/sheet'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'
import { formatDate, formatMoney, toISODate } from '@/lib/format'
import { methodLabel } from '@/components/accounting/ledger-labels'

interface Expense {
  id: string; category: string; description: string; vendor: string | null
  amount: number; expense_date: string; payment_method: string | null
  reference: string | null; notes: string | null
  currency_code?: string | null
  original_amount?: number | null
  fx_rate_used?: number | null
}

interface FxRate { code: string; rate: number; asOf: string }

const CATEGORIES = [
  'utilities','repairs','salaries','supplies','maintenance',
  'marketing','insurance','rent','equipment','other',
]
const CATEGORY_LABEL = (c: string) => c.charAt(0).toUpperCase() + c.slice(1)

export function ExpensesClient({
  initialExpenses,
  fxRates = [],
}: {
  initialExpenses: Expense[]
  fxRates?:        FxRate[]
}) {
  const confirm = useConfirm()
  const [expenses, setExpenses] = useState(initialExpenses)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving]     = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError]       = useState<string | null>(null)
  const [filterCat, setFilterCat] = useState('all')
  const [filterFrom, setFilterFrom] = useState('')
  const [filterTo, setFilterTo]   = useState('')
  const [search, setSearch]       = useState('')
  const [rangeKey, setRangeKey]   = useState(0)

  // Form state
  const [cat, setCat]       = useState('utilities')
  const [desc, setDesc]     = useState('')
  const [vendor, setVendor] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate]     = useState(toISODate(new Date()))
  const [method, setMethod] = useState('')
  const [ref, setRef]       = useState('')
  const [notes, setNotes]   = useState('')
  const [currency, setCurrency]         = useState<string>('GHS')
  const [rateOverride, setRateOverride] = useState('')

  const latestRate = fxRates.find((r) => r.code === currency)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true); setError(null)
    try {
      const amtNum = parseFloat(amount)
      if (!Number.isFinite(amtNum) || amtNum <= 0) throw new Error('Enter an amount above zero')

      const fxRate = fxRates.find((r) => r.code === currency)
      const effectiveRate = currency === 'GHS'
        ? 1
        : rateOverride
        ? parseFloat(rateOverride)
        : fxRate?.rate ?? 0
      if (currency !== 'GHS' && (!effectiveRate || effectiveRate <= 0)) {
        throw new Error(`There is no exchange rate for ${currency}. Add one under Exchange rates, or type a rate here.`)
      }

      const ghsPesewas      = Math.round(amtNum * effectiveRate * 100)
      const originalPesewas = Math.round(amtNum * 100)

      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category:        cat,
          description:     desc,
          vendor:          vendor || undefined,
          amount:          ghsPesewas,
          expense_date:    date,
          payment_method:  method || undefined,
          reference:       ref || undefined,
          notes:           notes || undefined,
          currency_code:   currency,
          original_amount: currency === 'GHS' ? undefined : originalPesewas,
          fx_rate_used:    currency === 'GHS' ? undefined : effectiveRate,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setExpenses((prev) => [data, ...prev])
      setShowForm(false)
      setDesc(''); setVendor(''); setAmount(''); setMethod(''); setRef(''); setNotes('')
      setCurrency('GHS'); setRateOverride('')
      toast.success('Expense saved', 'It has been added to your books.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSaving(false)
    }
  }

  async function remove(exp: Expense) {
    const ok = await confirm({
      title: 'Delete this expense?',
      description: `${exp.description} · ${formatMoney(exp.amount)}. This can’t be undone.`,
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    setDeletingId(exp.id)
    try {
      const res = await fetch(`/api/expenses/${exp.id}`, { method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        toast.error('Couldn’t delete the expense', typeof data.error === 'string' ? data.error : 'Please try again in a moment.')
        return
      }
      setExpenses((prev) => prev.filter((e) => e.id !== exp.id))
      toast.success('Expense deleted')
    } catch {
      toast.error('Couldn’t delete the expense', 'Check your connection and try again.')
    } finally {
      setDeletingId(null)
    }
  }

  const filtered = useMemo(() => expenses.filter((e) => {
    if (filterCat !== 'all' && e.category !== filterCat) return false
    if (filterFrom && e.expense_date < filterFrom) return false
    if (filterTo   && e.expense_date > filterTo)   return false
    const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (terms.length > 0) {
      const haystack = [e.description, e.vendor, e.category, e.reference, e.payment_method, e.notes]
        .filter(Boolean).join(' ').toLowerCase()
      if (!terms.every((term) => haystack.includes(term))) return false
    }
    return true
  }), [expenses, filterCat, filterFrom, filterTo, search])

  const totalFiltered = filtered.reduce((s, e) => s + e.amount, 0)
  const isFiltered = filterCat !== 'all' || Boolean(filterFrom || filterTo || search.trim())

  const bulk = useBulkSelect(filtered.map((e) => e.id))

  // Category breakdown
  const breakdown = useMemo(() => {
    const map = new Map<string, number>()
    for (const e of filtered) map.set(e.category, (map.get(e.category) ?? 0) + e.amount)
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1])
  }, [filtered])
  const topAmount = breakdown[0]?.[1] ?? 0
  // Six rows at most; anything beyond becomes one "Other categories" row so the list adds up to the total.
  const shownBreakdown: [string, number][] = breakdown.length <= 6
    ? breakdown
    : [...breakdown.slice(0, 5), [`__other:${breakdown.length - 5}`, breakdown.slice(5).reduce((sum, [, v]) => sum + v, 0)]]

  function clearFilters() {
    setFilterCat('all'); setFilterFrom(''); setFilterTo(''); setSearch(''); setRangeKey((k) => k + 1)
  }

  const converted = currency !== 'GHS' && amount
    ? Math.round(parseFloat(amount) * (rateOverride ? parseFloat(rateOverride) : latestRate?.rate ?? 0) * 100)
    : null

  return (
    <div>
      <PageHeader
        title="Expenses"
        description="Running costs by category. Each expense you save is added to your books."
        actions={<Button leadingIcon={<Plus />} onClick={() => { setError(null); setShowForm(true) }}>Add expense</Button>}
      />

      {expenses.length > 0 && (
        <section aria-labelledby="exp-summary" className="mb-6 grid gap-5 rounded-lg border border-border bg-surface p-4 sm:p-5 md:grid-cols-[200px_minmax(0,1fr)]">
          <div>
            <h2 id="exp-summary" className="text-[13px] font-medium text-text-secondary">
              {isFiltered ? 'Spent in this view' : 'Total spent'}
            </h2>
            <p className="mt-1 text-2xl font-semibold tracking-[-0.015em] text-text-primary"><Money value={totalFiltered} /></p>
            <p className="mt-1 text-[13px] text-text-tertiary">
              {filtered.length} {filtered.length === 1 ? 'expense' : 'expenses'}
            </p>
          </div>
          {breakdown.length > 0 && (
            <ol className="grid min-w-0 gap-x-8 gap-y-2.5 sm:grid-cols-2" aria-label="Spending by category">
              {shownBreakdown.map(([c, amt]) => {
                const pct = totalFiltered > 0 ? Math.round((amt / totalFiltered) * 100) : 0
                return (
                  <li key={c} className="min-w-0">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate text-text-primary">
                        {c.startsWith('__other:') ? `${c.split(':')[1]} other categories` : CATEGORY_LABEL(c)}
                      </span>
                      <span className="shrink-0 text-text-secondary">
                        <Money value={amt} /> <span className="num ml-1 text-[13px] text-text-tertiary">{pct}%</span>
                      </span>
                    </div>
                    <div className="mt-1 h-1 rounded-full bg-surface-sunken" aria-hidden="true">
                      <div className="h-1 rounded-full bg-brand/70" style={{ width: `${topAmount ? Math.max(4, (amt / topAmount) * 100) : 0}%` }} />
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </section>
      )}

      <FilterBar
        search={
          <SearchInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onClear={() => setSearch('')}
            placeholder="Search expenses"
            aria-label="Search by description, vendor, reference or method"
          />
        }
        filters={
          <>
            <NativeSelect aria-label="Category" value={filterCat} onChange={(e) => setFilterCat(e.target.value)} className="min-w-0 flex-1 sm:w-44 sm:flex-none">
              <option value="all">All categories</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL(c)}</option>)}
            </NativeSelect>
            <DateRangePicker
              key={rangeKey}
              aria-label="Date range"
              placeholder="Any date"
              className="min-w-0 flex-1 sm:w-56 sm:flex-none"
              defaultValue={{ from: filterFrom || undefined, to: filterTo || undefined }}
              onValueChange={(v) => { setFilterFrom(v.from ?? ''); setFilterTo(v.to ?? '') }}
            />
          </>
        }
        actions={
          isFiltered || filtered.length > 0 ? (
            <>
              {isFiltered && <Button variant="ghost" size="sm" onClick={clearFilters}>Clear filters</Button>}
              {filtered.length > 0 && <BulkActionBar bulk={bulk} resource="expenses" itemNoun="expense" />}
            </>
          ) : undefined
        }
      />

      <TableCard>
        {filtered.length === 0 ? (
          expenses.length === 0 ? (
            <EmptyState
              icon={<Receipt />}
              title="No expenses yet"
              description="Log running costs such as electricity, repairs and supplies to see where the money goes."
              action={<Button leadingIcon={<Plus />} onClick={() => setShowForm(true)}>Add expense</Button>}
            />
          ) : (
            <EmptyState
              icon={<Receipt />}
              title="No expenses match"
              description="Try another category, a wider date range or a different search."
              action={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}
            />
          )
        ) : (
          <>
            <div className="hidden md:block">
              <Table caption="Expenses">
                <THead>
                  <TR>
                    {bulk.selectMode && (
                      <TH className="w-10">
                        <Checkbox aria-label="Select all" checked={bulk.allSelected} onCheckedChange={() => bulk.toggleAll()} />
                      </TH>
                    )}
                    <TH className="w-[120px]">Date</TH>
                    <TH>Description</TH>
                    <TH className="w-[130px]">Category</TH>
                    <TH className="w-[130px]">Paid by</TH>
                    <TH align="right" className="w-[140px]">Amount</TH>
                    <TH className="w-12"><span className="sr-only">Actions</span></TH>
                  </TR>
                </THead>
                <TBody>
                  {filtered.map((e) => (
                    <TR key={e.id} selected={bulk.selectMode && bulk.isSelected(e.id)}>
                      {bulk.selectMode && (
                        <TD>
                          <Checkbox aria-label={`Select ${e.description}`} checked={bulk.isSelected(e.id)} onCheckedChange={() => bulk.toggle(e.id)} />
                        </TD>
                      )}
                      <TD className="num whitespace-nowrap text-text-secondary">{formatDate(e.expense_date)}</TD>
                      <TD className="max-w-0">
                        <p className="truncate text-text-primary">{e.description}</p>
                        {(e.vendor || e.reference || (e.currency_code && e.currency_code !== 'GHS')) && (
                          <p className="truncate text-[13px] text-text-tertiary">
                            {[e.vendor, e.reference].filter(Boolean).join(' · ')}
                            {e.currency_code && e.currency_code !== 'GHS' && e.original_amount
                              ? `${e.vendor || e.reference ? ' · ' : ''}Paid ${e.currency_code} ${(e.original_amount / 100).toLocaleString('en-GH', { minimumFractionDigits: 2 })}`
                              : ''}
                          </p>
                        )}
                      </TD>
                      <TD><Badge>{CATEGORY_LABEL(e.category)}</Badge></TD>
                      <TD muted>{methodLabel(e.payment_method)}</TD>
                      <TD align="right" className="font-medium"><Money value={e.amount} /></TD>
                      <TD actions>
                        <RowMenu label={`Actions for ${e.description}`} busy={deletingId === e.id} items={[{ label: 'Delete expense…', icon: <Trash2 />, tone: 'danger', onSelect: () => remove(e) }]} />
                      </TD>
                    </TR>
                  ))}
                </TBody>
                <TFoot>
                  <TR className="hover:bg-transparent">
                    <TD colSpan={bulk.selectMode ? 5 : 4}>Total</TD>
                    <TD align="right"><Money value={totalFiltered} /></TD>
                    <TD />
                  </TR>
                </TFoot>
              </Table>
            </div>

            <ul className="divide-y divide-border-muted md:hidden">
              {filtered.map((e) => (
                <li key={e.id} className="flex min-h-16 items-start gap-3 px-4 py-3">
                  {bulk.selectMode && (
                    <Checkbox aria-label={`Select ${e.description}`} checked={bulk.isSelected(e.id)} onCheckedChange={() => bulk.toggle(e.id)} />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[15px] font-medium leading-5 text-text-primary">{e.description}</p>
                    <p className="mt-0.5 text-[13px] leading-[18px] text-text-tertiary">
                      {formatDate(e.expense_date)} · {CATEGORY_LABEL(e.category)}{e.vendor ? ` · ${e.vendor}` : ''}
                    </p>
                  </div>
                  <Money value={e.amount} className="shrink-0 pt-0.5 text-sm font-medium text-text-primary" />
                  {!bulk.selectMode && (
                    <div className="-mr-2 shrink-0">
                      <RowMenu label={`Actions for ${e.description}`} busy={deletingId === e.id} items={[{ label: 'Delete expense…', icon: <Trash2 />, tone: 'danger', onSelect: () => remove(e) }]} />
                    </div>
                  )}
                </li>
              ))}
              <li className="flex items-center justify-between bg-surface-raised px-4 py-3 text-sm font-semibold text-text-primary">
                <span>Total</span>
                <Money value={totalFiltered} />
              </li>
            </ul>
          </>
        )}
      </TableCard>

      <Sheet open={showForm} onOpenChange={(o) => { if (!saving) setShowForm(o) }}>
        <SheetContent side="responsive" title="Add an expense" description="Saved expenses are added to your books straight away." bare className="sm:max-w-lg">
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
              <FormGrid>
                <Field label={currency === 'GHS' ? 'Amount' : `Amount in ${currency}`} required>
                  <MoneyInput
                    currencySymbol={currency === 'GHS' ? 'GH₵' : currency}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                  />
                </Field>
                <Field label="Date" required>
                  <DatePicker value={date} onValueChange={setDate} required />
                </Field>
              </FormGrid>
              <Field label="Description" required>
                <Input value={desc} onChange={(e) => setDesc(e.target.value)} required maxLength={500} placeholder="What was this for?" />
              </Field>
              <FormGrid>
                <Field label="Category" required>
                  <NativeSelect value={cat} onChange={(e) => setCat(e.target.value)}>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL(c)}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Paid by" optional>
                  <NativeSelect value={method} onChange={(e) => setMethod(e.target.value)}>
                    <option value="">Not recorded</option>
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank transfer</option>
                    <option value="momo">Mobile money</option>
                    <option value="card">Card</option>
                    <option value="cheque">Cheque</option>
                  </NativeSelect>
                </Field>
                <Field label="Vendor" optional>
                  <Input value={vendor} onChange={(e) => setVendor(e.target.value)} />
                </Field>
                <Field label="Reference" optional help="Receipt or reference number.">
                  <Input value={ref} onChange={(e) => setRef(e.target.value)} />
                </Field>
              </FormGrid>

              <FormGrid>
                <Field label="Currency">
                  <NativeSelect value={currency} onChange={(e) => { setCurrency(e.target.value); setRateOverride('') }}>
                    <option value="GHS">Ghana cedi (GHS)</option>
                    {fxRates.map((r) => <option key={r.code} value={r.code}>{r.code}</option>)}
                  </NativeSelect>
                </Field>
                {currency !== 'GHS' && (
                  <Field
                    label={`Rate to GHS`}
                    optional
                    help={latestRate ? `Leave blank to use the latest rate, ${latestRate.rate.toFixed(4)}.` : 'No saved rate for this currency yet.'}
                  >
                    <Input
                      type="number"
                      step="0.0001"
                      min="0.0001"
                      inputMode="decimal"
                      value={rateOverride}
                      onChange={(e) => setRateOverride(e.target.value)}
                      className="num text-right"
                    />
                  </Field>
                )}
              </FormGrid>
              {converted !== null && Number.isFinite(converted) && (
                <p className="rounded-md bg-surface-raised px-3 py-2 text-sm text-text-secondary">
                  Recorded as <Money value={converted} className="font-semibold text-text-primary" />
                </p>
              )}

              <Field label="Notes" optional>
                <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
              </Field>

              {error && <Alert tone="danger">{error}</Alert>}
            </div>
            <SheetFooter>
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)} disabled={saving}>Cancel</Button>
              <Button type="submit" loading={saving}>Save expense</Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  )
}

