'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

import { COMMON_FOREIGN_CURRENCIES } from '@/lib/currencies'
import type { Supplier } from '@/lib/data/suppliers'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea, InputGroup } from '@/components/ui/input'
import { SwitchField } from '@/components/ui/switch'
import { FormSection, FormGrid, FormFooter } from '@/components/ui/form-layout'
import { Alert } from '@/components/ui/feedback'
import { toast } from '@/components/ui/toaster'
import { cn } from '@/lib/utils'

interface ExpenseAccount { id: string; code: string; name: string }

/**
 * Create or edit a supplier. `variant="sheet"` drops the section cards
 * (used inside the edit panel on the supplier page).
 */
export function SupplierForm({
  expenseAccounts,
  initial,
  variant = 'page',
  onSaved,
  onCancel,
}: {
  expenseAccounts: ExpenseAccount[]
  initial?:        Supplier
  variant?:        'page' | 'sheet'
  onSaved?:        () => void
  onCancel?:       () => void
}) {
  const router = useRouter()
  const isEdit = Boolean(initial)

  const [name, setName]           = useState(initial?.name ?? '')
  const [contact, setContact]     = useState(initial?.contact_name ?? '')
  const [phone, setPhone]         = useState(initial?.phone ?? '')
  const [email, setEmail]         = useState(initial?.email ?? '')
  const [address, setAddress]     = useState(initial?.address ?? '')
  const [tin, setTin]             = useState(initial?.tin ?? '')
  const [terms, setTerms]         = useState((initial?.payment_terms_days ?? 30).toString())
  const [defaultAcct, setDefaultAcct] = useState(initial?.default_expense_account_id ?? '')
  const [currency, setCurrency]   = useState(initial?.default_currency ?? 'GHS')
  const [notes, setNotes]         = useState(initial?.notes ?? '')
  const [active, setActive]       = useState(initial?.is_active ?? true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError]         = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    const termsNum = parseInt(terms, 10)
    if (!Number.isInteger(termsNum) || termsNum < 0) { setError('Payment terms must be 0 days or more'); return }

    setSubmitting(true)
    try {
      const url    = isEdit ? `/api/accounting/suppliers/${initial!.id}` : '/api/accounting/suppliers'
      const method = isEdit ? 'PATCH' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          contact_name:               contact.trim() || null,
          phone:                      phone.trim()   || null,
          email:                      email.trim()   || null,
          address:                    address.trim() || null,
          tin:                        tin.trim()     || null,
          payment_terms_days:         termsNum,
          default_expense_account_id: defaultAcct || null,
          default_currency:           currency,
          notes:                      notes.trim()   || null,
          ...(isEdit ? { is_active: active } : {}),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error ?? `Failed (${res.status})`); setSubmitting(false); return }
      toast.success(isEdit ? 'Supplier updated' : 'Supplier added')
      if (!isEdit) router.push(`/accounting/suppliers/${data.id}`)
      router.refresh()
      onSaved?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSubmitting(false)
    }
  }

  const contactFields = (
    <>
      <FormGrid>
        <Field label="Business name" required>
          <Input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="organization" />
        </Field>
        <Field label="Contact person" optional>
          <Input value={contact} onChange={(e) => setContact(e.target.value)} autoComplete="name" />
        </Field>
        <Field label="Phone" optional>
          <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
        </Field>
        <Field label="Email" optional>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </Field>
      </FormGrid>
      <Field label="Address" optional>
        <Input value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" />
      </Field>
    </>
  )

  const billingFields = (
    <>
      <FormGrid>
        <Field label="Tax number (TIN)" optional help="Ghana Revenue Authority number, for example P0001234567.">
          <Input value={tin} onChange={(e) => setTin(e.target.value)} className="font-mono" />
        </Field>
        <Field label="Payment terms" help="Days you have to pay each bill. 0 means on receipt.">
          <InputGroup suffix="days">
            <Input type="number" min="0" step="1" inputMode="numeric" value={terms} onChange={(e) => setTerms(e.target.value)} className="num text-right" />
          </InputGroup>
        </Field>
        <Field label="Usual currency">
          <NativeSelect value={currency} onChange={(e) => setCurrency(e.target.value)}>
            <option value="GHS">Ghana cedi (GHS)</option>
            {COMMON_FOREIGN_CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Usual expense account" help="New bills from this supplier start with this account.">
          <NativeSelect value={defaultAcct} onChange={(e) => setDefaultAcct(e.target.value)}>
            <option value="">Choose on each bill</option>
            {expenseAccounts.map((a) => (
              <option key={a.id} value={a.id}>{a.code} · {a.name}</option>
            ))}
          </NativeSelect>
        </Field>
      </FormGrid>
      <Field label="Notes" optional>
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
      </Field>
      {isEdit && (
        <SwitchField
          label="Active"
          description="Inactive suppliers are hidden when you record a new bill."
          checked={active}
          onCheckedChange={setActive}
        />
      )}
    </>
  )

  if (variant === 'sheet') {
    return (
      <form onSubmit={submit} className="flex flex-col gap-4">
        {contactFields}
        <hr className="border-border-muted" />
        {billingFields}
        {error && <Alert tone="danger">{error}</Alert>}
        <div className="flex flex-col-reverse gap-2 border-t border-border-muted pt-4 sm:flex-row sm:justify-end">
          {onCancel && <Button type="button" variant="secondary" onClick={onCancel} disabled={submitting}>Cancel</Button>}
          <Button type="submit" loading={submitting}>Save changes</Button>
        </div>
      </form>
    )
  }

  return (
    <form onSubmit={submit} className={cn('flex max-w-form flex-col gap-5')}>
      <FormSection title="Business and contact">{contactFields}</FormSection>
      <FormSection title="Tax and payment">{billingFields}</FormSection>
      {error && <Alert tone="danger">{error}</Alert>}
      <FormFooter>
        <Button type="button" variant="secondary" onClick={() => (onCancel ? onCancel() : router.back())} disabled={submitting}>Cancel</Button>
        <Button type="submit" loading={submitting}>{isEdit ? 'Save changes' : 'Add supplier'}</Button>
      </FormFooter>
    </form>
  )
}
