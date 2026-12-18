'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, CheckCircle2, AlertTriangle } from 'lucide-react'
import { Button, IconButton } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { MoneyInput } from '@/components/ui/money-input'
import { DatePicker } from '@/components/ui/date-picker'
import { Combobox } from '@/components/ui/combobox'
import { FormSection, FormGrid, FormFooter } from '@/components/ui/form-layout'
import { Alert } from '@/components/ui/feedback'
import { Money } from '@/components/ui/money'
import { toast } from '@/components/ui/toaster'
import { formatMoney } from '@/lib/format'

interface AccountOption {
  id:   string
  code: string
  name: string
  type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense'
}

interface Line {
  account_id:  string
  side:        'debit' | 'credit'
  amount:      string
  description: string
}

function emptyLine(side: 'debit' | 'credit' = 'debit'): Line {
  return { account_id: '', side, amount: '', description: '' }
}

function toPesewas(g: string) {
  const n = parseFloat(g)
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0
}


export function NewRecurringJournalForm({ accounts }: { accounts: AccountOption[] }) {
  const router = useRouter()
  const today = new Date()
  const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1).toISOString().slice(0, 10)

  const [name, setName]               = useState('')
  const [description, setDescription] = useState('')
  const [frequency, setFrequency]     = useState<'monthly' | 'quarterly' | 'yearly'>('monthly')
  const [dayOfMonth, setDayOfMonth]   = useState('1')
  const [nextRun, setNextRun]         = useState(nextMonth)
  const [lines, setLines]             = useState<Line[]>([emptyLine('debit'), emptyLine('credit')])
  const [submitting, setSubmitting]   = useState(false)
  const [error, setError]             = useState<string | null>(null)

  const totals = useMemo(() => {
    let d = 0, c = 0
    for (const l of lines) {
      const p = toPesewas(l.amount)
      if (l.side === 'debit') d += p; else c += p
    }
    return { d, c, balanced: d === c && d > 0 }
  }, [lines])

  const updateLine = (i: number, patch: Partial<Line>) =>
    setLines((prev) => prev.map((l, idx) => idx === i ? { ...l, ...patch } : l))
  const addLine = (side: 'debit' | 'credit') => setLines((prev) => [...prev, emptyLine(side)])
  const removeLine = (i: number) => setLines((prev) => prev.length <= 2 ? prev : prev.filter((_, idx) => idx !== i))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!name.trim() || !description.trim()) { setError('Add a name and a description'); return }
    if (!totals.balanced) {
      setError(`Debits (${formatMoney(totals.d)}) must equal credits (${formatMoney(totals.c)})`); return
    }
    for (const [i, l] of lines.entries()) {
      if (!l.account_id) { setError(`Line ${i + 1}: choose an account`); return }
      if (toPesewas(l.amount) <= 0) { setError(`Line ${i + 1}: enter an amount above zero`); return }
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/accounting/recurring/journals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name:          name.trim(),
          description:   description.trim(),
          frequency,
          day_of_month:  parseInt(dayOfMonth, 10),
          next_run_date: nextRun,
          lines: lines.map((l) => ({
            account_id:  l.account_id,
            side:        l.side,
            amount:      toPesewas(l.amount),
            description: l.description.trim() || undefined,
          })),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error ?? `Failed (${res.status})`); setSubmitting(false); return }
      toast.success('Template created')
      router.push('/accounting/recurring')
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setSubmitting(false)
    }
  }

  const accountOptions = accounts.map((a) => ({ value: a.id, label: `${a.code} · ${a.name}` }))
  const empty = totals.d === 0 && totals.c === 0

  return (
    <form onSubmit={submit} className="flex max-w-[56rem] flex-col gap-5">
      <FormSection title="Template">
        <FormGrid>
          <Field label="Template name" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="For example, insurance spread monthly" />
          </Field>
          <Field label="Entry description" required help="Shown on every entry this template creates.">
            <Input value={description} onChange={(e) => setDescription(e.target.value)} required />
          </Field>
        </FormGrid>
        <FormGrid columns={3}>
          <Field label="Repeats">
            <NativeSelect value={frequency} onChange={(e) => setFrequency(e.target.value as typeof frequency)}>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Every 3 months</option>
              <option value="yearly">Yearly</option>
            </NativeSelect>
          </Field>
          <Field label="Day of the month">
            <Input type="number" min="1" max="31" inputMode="numeric" value={dayOfMonth} onChange={(e) => setDayOfMonth(e.target.value)} className="num text-right" />
          </Field>
          <Field label="First run" required>
            <DatePicker value={nextRun} onValueChange={setNextRun} required />
          </Field>
        </FormGrid>
      </FormSection>

      <section aria-labelledby="rj-lines" className="rounded-lg border border-border bg-surface [container-type:inline-size]">
        <div className="border-b border-border-muted px-4 py-3.5 sm:px-5">
          <h2 id="rj-lines" className="text-[15px] font-semibold text-text-primary">Lines</h2>
          <p className="mt-0.5 text-[13px] text-text-tertiary">Fill either the debit or the credit on each line. Totals must match.</p>
        </div>
        <div className="hidden gap-x-4 border-b border-border-muted bg-surface-raised px-5 py-2 text-xs font-medium text-text-secondary [@container(min-width:640px)]:grid [@container(min-width:640px)]:grid-cols-[minmax(0,1.6fr)_128px_128px_minmax(0,1fr)_36px]">
          <span>Account</span>
          <span className="text-right">Debit</span>
          <span className="text-right">Credit</span>
          <span>Memo</span>
          <span className="sr-only">Remove</span>
        </div>
        <ol className="divide-y divide-border-muted">
          {lines.map((line, i) => (
            <li key={i} className="grid grid-cols-2 gap-2 px-4 py-3 [@container(min-width:640px)]:grid-cols-[minmax(0,1.6fr)_128px_128px_minmax(0,1fr)_36px] [@container(min-width:640px)]:items-center [@container(min-width:640px)]:gap-x-4 [@container(min-width:640px)]:px-5">
              <div className="col-span-2 [@container(min-width:640px)]:col-span-1">
                <Combobox
                  aria-label={`Line ${i + 1} account`}
                  options={accountOptions}
                  value={line.account_id}
                  onValueChange={(v) => updateLine(i, { account_id: v })}
                  placeholder="Choose an account"
                  searchPlaceholder="Search by code or name"
                  required
                />
              </div>
              <div>
                <span className="mb-1 block text-xs text-text-secondary [@container(min-width:640px)]:hidden">Debit</span>
                <MoneyInput aria-label={`Line ${i + 1} debit`} value={line.side === 'debit' ? line.amount : ''} onChange={(e) => updateLine(i, { side: 'debit', amount: e.target.value })} />
              </div>
              <div>
                <span className="mb-1 block text-xs text-text-secondary [@container(min-width:640px)]:hidden">Credit</span>
                <MoneyInput aria-label={`Line ${i + 1} credit`} value={line.side === 'credit' ? line.amount : ''} onChange={(e) => updateLine(i, { side: 'credit', amount: e.target.value })} />
              </div>
              <div className="col-span-2 flex items-center gap-2 [@container(min-width:640px)]:contents">
                <Input aria-label={`Line ${i + 1} memo`} value={line.description} onChange={(e) => updateLine(i, { description: e.target.value })} placeholder="Memo" className="flex-1" />
                <IconButton label={`Remove line ${i + 1}`} icon={<Trash2 />} size="sm" onClick={() => removeLine(i)} disabled={lines.length <= 2} />
              </div>
            </li>
          ))}
        </ol>
        <div className="border-t border-border-muted px-4 py-2.5 sm:px-5">
          <Button type="button" variant="ghost" size="sm" leadingIcon={<Plus />} onClick={() => addLine(totals.d > totals.c ? 'credit' : 'debit')}>Add line</Button>
        </div>
        <dl className="grid grid-cols-2 gap-3 rounded-b-[inherit] border-t border-border bg-surface-raised px-4 py-3 text-sm sm:grid-cols-3 sm:px-5">
          <div>
            <dt className="text-[13px] text-text-tertiary">Total debits</dt>
            <dd className="mt-0.5 font-semibold text-text-primary"><Money value={totals.d} /></dd>
          </div>
          <div>
            <dt className="text-[13px] text-text-tertiary">Total credits</dt>
            <dd className="mt-0.5 font-semibold text-text-primary"><Money value={totals.c} /></dd>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <dt className="text-[13px] text-text-tertiary">Difference</dt>
            <dd className="mt-0.5 font-medium" aria-live="polite">
              {empty ? (
                <span className="text-text-tertiary">Enter amounts to check the balance</span>
              ) : totals.balanced ? (
                <span className="inline-flex items-center gap-1 text-success"><CheckCircle2 className="size-4" aria-hidden="true" /> Balanced</span>
              ) : (
                <span className="inline-flex items-center gap-1 text-warning"><AlertTriangle className="size-4" aria-hidden="true" /> Out by <Money value={Math.abs(totals.d - totals.c)} /></span>
              )}
            </dd>
          </div>
        </dl>
      </section>

      {error && <Alert tone="danger">{error}</Alert>}

      <FormFooter start={totals.balanced ? undefined : 'Debits and credits must match before you can save.'}>
        <Button type="button" variant="secondary" onClick={() => router.back()} disabled={submitting}>Cancel</Button>
        <Button type="submit" loading={submitting} disabled={!totals.balanced}>Create template</Button>
      </FormFooter>
    </form>
  )
}
