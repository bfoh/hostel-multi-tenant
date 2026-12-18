'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { MoneyInput } from '@/components/ui/money-input'
import { DatePicker } from '@/components/ui/date-picker'
import { Combobox } from '@/components/ui/combobox'
import { FormSection, FormGrid, FormFooter } from '@/components/ui/form-layout'
import { Alert } from '@/components/ui/feedback'
import { Money } from '@/components/ui/money'
import { toast } from '@/components/ui/toaster'
import { formatDate, toISODate } from '@/lib/format'

interface ExpenseAccount { id: string; code: string; name: string }
interface FxRate { code: string; rate: number; asOf: string }
interface SupplierOption {
  id:                          string
  name:                        string
  phone:                       string | null
  email:                       string | null
  payment_terms_days:          number
  default_expense_account_id:  string | null
  default_currency:            string
}

const CATEGORIES = [
  'utilities','repairs','salaries','supplies','maintenance',
  'marketing','insurance','rent','equipment','other',
] as const

function addDays(iso: string, days: number): string {
  const d = new Date(iso)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

export function NewBillForm({
  expenseAccounts,
  fxRates,
  suppliers = [],
  preselectSupplierId,
}: {
  expenseAccounts:     ExpenseAccount[]
  fxRates:             FxRate[]
  suppliers?:          SupplierOption[]
  preselectSupplierId?:string
}) {
  const router = useRouter()
  const today = toISODate(new Date())

  const preselect = preselectSupplierId
    ? suppliers.find((s) => s.id === preselectSupplierId)
    : undefined
  const due30 = addDays(today, preselect?.payment_terms_days ?? 30)

  const [supplierId, setSupplierId]       = useState(preselect?.id ?? '')
  const [vendorName, setVendorName]       = useState(preselect?.name ?? '')
  const [vendorContact, setVendorContact] = useState(preselect?.phone ?? preselect?.email ?? '')
  const [billNumber, setBillNumber]       = useState('')
  const [billDate, setBillDate]           = useState(today)
  const [dueDate, setDueDate]             = useState(due30)
  const [category, setCategory]           = useState<typeof CATEGORIES[number]>('utilities')
  const [description, setDescription]     = useState('')
  const [currency, setCurrency]           = useState<string>(preselect?.default_currency ?? 'GHS')
  const [rateOverride, setRateOverride]   = useState('')
  const [amount, setAmount]               = useState('')
  const [expenseAcct, setExpenseAcct]     = useState(preselect?.default_expense_account_id ?? '')
  const [notes, setNotes]                 = useState('')
  const [submitting, setSubmitting]       = useState(false)
  const [error, setError]                 = useState<string | null>(null)

  function onSupplierChange(id: string) {
    setSupplierId(id)
    if (!id) return
    const s = suppliers.find((x) => x.id === id)
    if (!s) return
    setVendorName(s.name)
    if (s.phone || s.email) setVendorContact(s.phone ?? s.email ?? '')
    setCurrency(s.default_currency)
    if (s.default_expense_account_id) setExpenseAcct(s.default_expense_account_id)
    setDueDate(addDays(billDate, s.payment_terms_days))
  }

  const fxRate = useMemo(() => fxRates.find((r) => r.code === currency), [fxRates, currency])
  const effectiveRate = currency === 'GHS'
    ? 1
    : rateOverride
    ? parseFloat(rateOverride)
    : fxRate?.rate ?? 0

  const amtNum = parseFloat(amount)
  const validAmount = Number.isFinite(amtNum) && amtNum > 0
  const ghsAmount = validAmount && effectiveRate > 0 ? amtNum * effectiveRate : 0

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!validAmount) { setError('Enter an amount above zero'); return }
    if (currency !== 'GHS' && (!effectiveRate || effectiveRate <= 0)) {
      setError(`There is no saved rate for ${currency}. Type a rate, or add one under Exchange rates.`)
      return
    }

    const ghsPesewas       = Math.round(ghsAmount * 100)
    const originalPesewas  = Math.round(amtNum * 100)

    setSubmitting(true)
    try {
      const res = await fetch('/api/accounting/ap/bills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplier_id:        supplierId || undefined,
          vendor_name:        vendorName.trim(),
          vendor_contact:     vendorContact.trim() || undefined,
          bill_number:        billNumber.trim() || undefined,
          bill_date:          billDate,
          due_date:           dueDate,
          category,
          description:        description.trim(),
          amount:             ghsPesewas,
          currency_code:      currency,
          original_amount:    currency === 'GHS' ? undefined : originalPesewas,
          fx_rate_used:       currency === 'GHS' ? undefined : effectiveRate,
          expense_account_id: expenseAcct || undefined,
          notes:              notes.trim() || undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error ?? `Failed (${res.status})`)
        setSubmitting(false)
        return
      }
      toast.success('Bill saved as a draft')
      router.push(`/accounting/ap/${data.id}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex max-w-form flex-col gap-5">
      <FormSection title="Supplier">
        {suppliers.length > 0 && (
          <Field label="Saved supplier" optional help="Choosing one fills in the contact, currency, expense account and due date from their terms.">
            <Combobox
              value={supplierId}
              onValueChange={onSupplierChange}
              placeholder="Not on your supplier list"
              searchPlaceholder="Search suppliers"
              options={[
                { value: '', label: 'Not on your supplier list' },
                ...suppliers.map((s) => ({ value: s.id, label: s.name, description: s.default_currency !== 'GHS' ? `Bills in ${s.default_currency}` : undefined })),
              ]}
            />
          </Field>
        )}
        <FormGrid>
          <Field label="Supplier name" required>
            <Input value={vendorName} onChange={(e) => setVendorName(e.target.value)} required />
          </Field>
          <Field label="Phone or email" optional>
            <Input value={vendorContact} onChange={(e) => setVendorContact(e.target.value)} />
          </Field>
        </FormGrid>
      </FormSection>

      <FormSection title="Bill">
        <Field label="What is it for?" required>
          <Input value={description} onChange={(e) => setDescription(e.target.value)} required placeholder="For example, November electricity" />
        </Field>
        <FormGrid columns={3}>
          <Field label="Bill number" optional>
            <Input value={billNumber} onChange={(e) => setBillNumber(e.target.value)} />
          </Field>
          <Field label="Bill date" required>
            <DatePicker value={billDate} onValueChange={setBillDate} max={today} required />
          </Field>
          <Field label="Due date" required>
            <DatePicker value={dueDate} onValueChange={setDueDate} required />
          </Field>
        </FormGrid>
        <FormGrid>
          <Field label="Category" required>
            <NativeSelect value={category} onChange={(e) => setCategory(e.target.value as typeof CATEGORIES[number])} required>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Expense account" help="Leave as is to use the usual account for the category.">
            <NativeSelect value={expenseAcct} onChange={(e) => setExpenseAcct(e.target.value)}>
              <option value="">Usual account for the category</option>
              {expenseAccounts.map((a) => (
                <option key={a.id} value={a.id}>{a.code} · {a.name}</option>
              ))}
            </NativeSelect>
          </Field>
        </FormGrid>
      </FormSection>

      <FormSection title="Amount">
        <FormGrid columns={currency !== 'GHS' ? 3 : 2}>
          <Field label="Currency">
            <NativeSelect value={currency} onChange={(e) => { setCurrency(e.target.value); setRateOverride('') }}>
              <option value="GHS">Ghana cedi (GHS)</option>
              {fxRates.map((r) => (
                <option key={r.code} value={r.code}>{r.code}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label={currency === 'GHS' ? 'Amount' : `Amount in ${currency}`} required>
            <MoneyInput currencySymbol={currency === 'GHS' ? 'GH₵' : currency} value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </Field>
          {currency !== 'GHS' && (
            <Field label="Rate to GHS" optional help={fxRate ? `Blank uses ${fxRate.rate.toFixed(4)}, saved ${formatDate(fxRate.asOf)}.` : undefined}>
              <Input type="number" step="0.0001" min="0.0001" inputMode="decimal" value={rateOverride} onChange={(e) => setRateOverride(e.target.value)} className="num text-right" />
            </Field>
          )}
        </FormGrid>

        {currency !== 'GHS' && (
          validAmount && effectiveRate > 0 ? (
            <p className="rounded-md bg-surface-raised px-3 py-2 text-sm text-text-secondary">
              Recorded as <Money value={Math.round(ghsAmount * 100)} className="font-semibold text-text-primary" /> at {effectiveRate.toFixed(4)} to the cedi.
            </p>
          ) : !fxRate ? (
            <Alert tone="warning">There is no saved rate for {currency}. Type a rate above, or add one under Exchange rates.</Alert>
          ) : null
        )}

        <Field label="Notes" optional>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </Field>
      </FormSection>

      {error && <Alert tone="danger">{error}</Alert>}

      <FormFooter start="New bills are saved as drafts. Approve one to add it to your books.">
        <Button type="button" variant="secondary" onClick={() => router.back()} disabled={submitting}>Cancel</Button>
        <Button type="submit" loading={submitting}>Save as draft</Button>
      </FormFooter>
    </form>
  )
}
