'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea, InputGroup } from '@/components/ui/input'
import { MoneyInput } from '@/components/ui/money-input'
import { DatePicker } from '@/components/ui/date-picker'
import { Combobox } from '@/components/ui/combobox'
import { FormSection, FormGrid, FormFooter } from '@/components/ui/form-layout'
import { Alert } from '@/components/ui/feedback'
import { toast } from '@/components/ui/toaster'

interface SupplierOption { id: string; name: string; payment_terms_days: number; default_expense_account_id: string | null }
interface ExpenseAccount { id: string; code: string; name: string }

const CATEGORIES = [
  'utilities','repairs','salaries','supplies','maintenance',
  'marketing','insurance','rent','equipment','other',
] as const

export function NewRecurringBillForm({
  suppliers,
  expenseAccounts,
}: {
  suppliers:       SupplierOption[]
  expenseAccounts: ExpenseAccount[]
}) {
  const router = useRouter()
  const today = new Date()
  const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1).toISOString().slice(0, 10)

  const [supplierId, setSupplierId]   = useState('')
  const [vendor, setVendor]           = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory]       = useState<typeof CATEGORIES[number]>('utilities')
  const [amount, setAmount]           = useState('')
  const [expenseAcct, setExpenseAcct] = useState('')
  const [frequency, setFrequency]     = useState<'monthly' | 'quarterly' | 'yearly'>('monthly')
  const [dayOfMonth, setDayOfMonth]   = useState('1')
  const [dueOffset, setDueOffset]     = useState('30')
  const [nextRun, setNextRun]         = useState(nextMonth)
  const [notes, setNotes]             = useState('')
  const [submitting, setSubmitting]   = useState(false)
  const [error, setError]             = useState<string | null>(null)

  function onSupplierChange(id: string) {
    setSupplierId(id)
    if (!id) return
    const s = suppliers.find((x) => x.id === id)
    if (!s) return
    setVendor(s.name)
    setDueOffset(String(s.payment_terms_days))
    if (s.default_expense_account_id) setExpenseAcct(s.default_expense_account_id)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    const amtNum = parseFloat(amount)
    if (!Number.isFinite(amtNum) || amtNum <= 0) { setError('Enter an amount above zero'); return }
    const dayNum   = parseInt(dayOfMonth, 10)
    const dueNum   = parseInt(dueOffset, 10)
    if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 31) { setError('Day of the month must be between 1 and 31'); return }
    if (!Number.isInteger(dueNum) || dueNum < 0) { setError('Pay within must be 0 days or more'); return }

    setSubmitting(true)
    try {
      const res = await fetch('/api/accounting/recurring/bills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplier_id:        supplierId || undefined,
          vendor_name:        vendor.trim(),
          description:        description.trim(),
          category,
          amount:             Math.round(amtNum * 100),
          expense_account_id: expenseAcct || undefined,
          frequency,
          day_of_month:       dayNum,
          due_day_offset:     dueNum,
          next_run_date:      nextRun,
          notes:              notes.trim() || undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error ?? `Failed (${res.status})`); setSubmitting(false); return }
      toast.success('Template created')
      router.push('/accounting/recurring')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex max-w-form flex-col gap-5">
      <FormSection title="What is billed">
        {suppliers.length > 0 && (
          <Field label="Saved supplier" optional help="Fills in the name, payment terms and expense account.">
            <Combobox
              value={supplierId}
              onValueChange={onSupplierChange}
              placeholder="Not on your supplier list"
              searchPlaceholder="Search suppliers"
              options={[{ value: '', label: 'Not on your supplier list' }, ...suppliers.map((s) => ({ value: s.id, label: s.name }))]}
            />
          </Field>
        )}
        <FormGrid>
          <Field label="Supplier name" required>
            <Input value={vendor} onChange={(e) => setVendor(e.target.value)} required />
          </Field>
          <Field label="Category" required>
            <NativeSelect value={category} onChange={(e) => setCategory(e.target.value as typeof CATEGORIES[number])}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
            </NativeSelect>
          </Field>
        </FormGrid>
        <Field label="Description" required>
          <Input value={description} onChange={(e) => setDescription(e.target.value)} required placeholder="For example, monthly electricity" />
        </Field>
        <FormGrid>
          <Field label="Amount each time" required>
            <MoneyInput value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </Field>
          <Field label="Expense account">
            <NativeSelect value={expenseAcct} onChange={(e) => setExpenseAcct(e.target.value)}>
              <option value="">Usual account for the category</option>
              {expenseAccounts.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}
            </NativeSelect>
          </Field>
        </FormGrid>
      </FormSection>

      <FormSection title="Schedule">
        <FormGrid>
          <Field label="Repeats">
            <NativeSelect value={frequency} onChange={(e) => setFrequency(e.target.value as typeof frequency)}>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Every 3 months</option>
              <option value="yearly">Yearly</option>
            </NativeSelect>
          </Field>
          <Field label="First run" required>
            <DatePicker value={nextRun} onValueChange={setNextRun} required />
          </Field>
          <Field label="Day of the month" help="1 to 31. Shorter months use their last day.">
            <Input type="number" min="1" max="31" inputMode="numeric" value={dayOfMonth} onChange={(e) => setDayOfMonth(e.target.value)} className="num text-right" />
          </Field>
          <Field label="Pay within" help="Days after the bill is created.">
            <InputGroup suffix="days">
              <Input type="number" min="0" inputMode="numeric" value={dueOffset} onChange={(e) => setDueOffset(e.target.value)} className="num text-right" />
            </InputGroup>
          </Field>
        </FormGrid>
        <Field label="Notes" optional>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </Field>
      </FormSection>

      {error && <Alert tone="danger">{error}</Alert>}

      <FormFooter>
        <Button type="button" variant="secondary" onClick={() => router.back()} disabled={submitting}>Cancel</Button>
        <Button type="submit" loading={submitting}>Create template</Button>
      </FormFooter>
    </form>
  )
}
