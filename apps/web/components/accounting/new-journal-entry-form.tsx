'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, CheckCircle2, AlertTriangle } from 'lucide-react'
import { Button, IconButton } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { MoneyInput } from '@/components/ui/money-input'
import { DatePicker } from '@/components/ui/date-picker'
import { Combobox } from '@/components/ui/combobox'
import { FormSection, FormGrid, FormFooter } from '@/components/ui/form-layout'
import { Alert } from '@/components/ui/feedback'
import { Money } from '@/components/ui/money'
import { toast } from '@/components/ui/toaster'
import { formatMoney, toISODate } from '@/lib/format'

interface AccountOption {
  id:    string
  code:  string
  name:  string
  type:  'asset' | 'liability' | 'equity' | 'revenue' | 'expense'
}

interface Line {
  account_id:  string
  side:        'debit' | 'credit'
  amount:      string   // GHS string from input
  description: string
}

const TYPE_LABEL: Record<AccountOption['type'], string> = {
  asset: 'Asset', liability: 'Liability', equity: 'Equity', revenue: 'Income', expense: 'Expense',
}

function emptyLine(side: 'debit' | 'credit' = 'debit'): Line {
  return { account_id: '', side, amount: '', description: '' }
}

function toPesewas(ghs: string): number {
  const n = parseFloat(ghs)
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.round(n * 100)
}

export function NewJournalEntryForm({ accounts }: { accounts: AccountOption[] }) {
  const router = useRouter()
  const today = toISODate(new Date())

  const [entryDate, setEntryDate]     = useState(today)
  const [description, setDescription] = useState('')
  const [reference, setReference]     = useState('')
  const [lines, setLines]             = useState<Line[]>([emptyLine('debit'), emptyLine('credit')])
  const [submitting, setSubmitting]   = useState(false)
  const [error, setError]             = useState<string | null>(null)

  const accountOptions = useMemo(
    () => accounts.map((a) => ({ value: a.id, label: `${a.code} · ${a.name}`, description: TYPE_LABEL[a.type] })),
    [accounts],
  )

  const totals = useMemo(() => {
    let d = 0, c = 0
    for (const l of lines) {
      const p = toPesewas(l.amount)
      if (l.side === 'debit')  d += p
      else                     c += p
    }
    return { debit: d, credit: c, balanced: d === c && d > 0, empty: d === 0 && c === 0 }
  }, [lines])

  const updateLine = (i: number, patch: Partial<Line>) => {
    setLines((prev) => prev.map((l, idx) => idx === i ? { ...l, ...patch } : l))
  }

  const addLine = () => {
    // New line defaults to whichever side is short, so it usually balances.
    setLines((prev) => [...prev, emptyLine(totals.debit > totals.credit ? 'credit' : 'debit')])
  }

  const removeLine = (i: number) => {
    setLines((prev) => prev.length <= 2 ? prev : prev.filter((_, idx) => idx !== i))
  }

  const reset = () => {
    setEntryDate(today)
    setDescription('')
    setReference('')
    setLines([emptyLine('debit'), emptyLine('credit')])
    setError(null)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!description.trim()) {
      setError('Add a description')
      return
    }
    if (!totals.balanced) {
      setError(`Debits (${formatMoney(totals.debit)}) must equal credits (${formatMoney(totals.credit)})`)
      return
    }
    for (const [i, l] of lines.entries()) {
      if (!l.account_id) {
        setError(`Line ${i + 1}: choose an account`)
        return
      }
      if (toPesewas(l.amount) <= 0) {
        setError(`Line ${i + 1}: enter an amount above zero`)
        return
      }
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/accounting/journal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entry_date:  entryDate,
          description: description.trim(),
          reference:   reference.trim() || undefined,
          lines: lines.map((l) => ({
            account_id:  l.account_id,
            side:        l.side,
            amount:      toPesewas(l.amount),
            description: l.description.trim() || undefined,
          })),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error ?? `Failed (${res.status})`)
        setSubmitting(false)
        return
      }
      toast.success('Entry posted')
      router.push('/accounting/journal')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
      setSubmitting(false)
    }
  }

  const diff = Math.abs(totals.debit - totals.credit)

  return (
    <form onSubmit={submit} className="flex max-w-[56rem] flex-col gap-5">
      <FormSection title="Entry details">
        <FormGrid>
          <Field label="Date" required>
            <DatePicker value={entryDate} onValueChange={setEntryDate} max={today} required />
          </Field>
          <Field label="Reference" optional help="Receipt or invoice number, if there is one.">
            <Input value={reference} onChange={(e) => setReference(e.target.value)} />
          </Field>
        </FormGrid>
        <Field label="Description" required>
          <Input value={description} onChange={(e) => setDescription(e.target.value)} required placeholder="What is this entry for?" />
        </Field>
      </FormSection>

      <section aria-labelledby="lines-title" className="rounded-lg border border-border bg-surface [container-type:inline-size]">
        <div className="flex items-center justify-between gap-4 border-b border-border-muted px-4 py-3.5 sm:px-5">
          <div>
            <h2 id="lines-title" className="text-[15px] font-semibold text-text-primary">Lines</h2>
            <p className="mt-0.5 text-[13px] text-text-tertiary">Fill either the debit or the credit on each line.</p>
          </div>
        </div>

        {/* Column labels (desktop) */}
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
                <MoneyInput
                  aria-label={`Line ${i + 1} debit`}
                  value={line.side === 'debit' ? line.amount : ''}
                  onChange={(e) => updateLine(i, { side: 'debit', amount: e.target.value })}
                />
              </div>
              <div>
                <span className="mb-1 block text-xs text-text-secondary [@container(min-width:640px)]:hidden">Credit</span>
                <MoneyInput
                  aria-label={`Line ${i + 1} credit`}
                  value={line.side === 'credit' ? line.amount : ''}
                  onChange={(e) => updateLine(i, { side: 'credit', amount: e.target.value })}
                />
              </div>
              <div className="col-span-2 flex items-center gap-2 [@container(min-width:640px)]:contents">
                <Input
                  aria-label={`Line ${i + 1} memo`}
                  value={line.description}
                  onChange={(e) => updateLine(i, { description: e.target.value })}
                  placeholder="Memo"
                  className="flex-1"
                />
                <IconButton
                  label={`Remove line ${i + 1}`}
                  icon={<Trash2 />}
                  size="sm"
                  onClick={() => removeLine(i)}
                  disabled={lines.length <= 2}
                />
              </div>
            </li>
          ))}
        </ol>

        <div className="border-t border-border-muted px-4 py-2.5 sm:px-5">
          <Button type="button" variant="ghost" size="sm" leadingIcon={<Plus />} onClick={addLine}>
            Add line
          </Button>
        </div>

        <dl className="grid grid-cols-2 gap-3 rounded-b-[inherit] border-t border-border bg-surface-raised px-4 py-3 text-sm sm:grid-cols-3 sm:px-5">
          <div>
            <dt className="text-[13px] text-text-tertiary">Total debits</dt>
            <dd className="mt-0.5 font-semibold text-text-primary"><Money value={totals.debit} /></dd>
          </div>
          <div>
            <dt className="text-[13px] text-text-tertiary">Total credits</dt>
            <dd className="mt-0.5 font-semibold text-text-primary"><Money value={totals.credit} /></dd>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <dt className="text-[13px] text-text-tertiary">Difference</dt>
            <dd className="mt-0.5 font-medium" aria-live="polite">
              {totals.empty ? (
                <span className="text-text-tertiary">Enter amounts to check the balance</span>
              ) : totals.balanced ? (
                <span className="inline-flex items-center gap-1 text-success"><CheckCircle2 className="size-4" aria-hidden="true" /> Balanced</span>
              ) : (
                <span className="inline-flex items-center gap-1 text-warning">
                  <AlertTriangle className="size-4" aria-hidden="true" /> Out by <Money value={diff} />
                </span>
              )}
            </dd>
          </div>
        </dl>
      </section>

      {error && <Alert tone="danger">{error}</Alert>}

      <FormFooter
        start={totals.balanced ? 'Ready to post' : 'Debits and credits must match before you can post.'}
      >
        <Button type="button" variant="ghost" onClick={reset} disabled={submitting}>Clear form</Button>
        <Button type="submit" loading={submitting} disabled={!totals.balanced}>Post entry</Button>
      </FormFooter>
    </form>
  )
}
