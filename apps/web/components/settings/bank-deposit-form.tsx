'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { SwitchField } from '@/components/ui/switch'
import { FormSection, FormGrid } from '@/components/ui/form-layout'
import { SettingsCard } from './settings-card'

import { PendingChangeNotice, type PendingChange } from './pending-change'

interface Props {
  tenantId: string
  initial: {
    bank_name:             string | null
    bank_branch:           string | null
    bank_account_name:     string | null
    bank_account_number:   string | null
    bank_swift_code:       string | null
    bank_instructions:     string | null
    bank_deposits_enabled: boolean
  }
  pending: PendingChange | null
  /** Guests can already pay this property, so new details wait 72 hours. */
  waits: boolean
  canEdit: boolean
}

export function BankDepositForm({ tenantId: _tenantId, initial, pending, waits, canEdit }: Props) {
  const router = useRouter()
  const [form, setForm] = useState(initial)
  const [enabledTouched, setEnabledTouched] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm(prev => ({ ...prev, [key]: value }))
    if (error) setError(null)
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true); setError(null); setSaved(false)
    try {
      // Omit `bank_deposits_enabled` from the body unless the user actually
      // clicked the checkbox; without that key the route switches deposits on
      // with the first details.
      const { bank_deposits_enabled, ...rest } = form
      const body = enabledTouched
        ? { ...rest, bank_deposits_enabled }
        : rest

      const res = await fetch('/api/settings/bank-transfer', {
        method:  'PUT',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(body),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error ?? 'Save failed')
      setEnabledTouched(false)
      if (data?.pending) {
        setForm(initial) // What guests still see.
      } else {
        setSaved(true)
        setTimeout(() => setSaved(false), 2000)
      }
      router.refresh()
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  const locked = !canEdit || !!pending
  const requiredMissing =
    !form.bank_name || !form.bank_account_name || !form.bank_account_number

  return (
    <form onSubmit={save} noValidate>
      <SettingsCard
        hint={
          error ? <span className="text-danger">{error}</span>
          : !canEdit ? 'Only the owner can change bank details.'
          : waits && !locked ? 'New details start after 72 hours. We email you at once.'
          : undefined
        }
        footer={!locked ? (
          <Button type="submit" loading={saving} leadingIcon={saved ? <Check /> : undefined}>
            {saved ? 'Saved' : 'Save bank details'}
          </Button>
        ) : undefined}
      >
        <FormSection
          layout="split"
          title="Bank deposit"
          description="Shown to residents on the payment page when they choose to pay by bank deposit."
        >
          <SwitchField
            label="Accept bank deposits"
            description={requiredMissing && !pending ? 'Add the bank name, account name and account number first.' : 'Residents can pay into this account.'}
            checked={form.bank_deposits_enabled}
            disabled={locked || requiredMissing}
            onCheckedChange={(v) => { update('bank_deposits_enabled', v); setEnabledTouched(true) }}
          />

          {pending && (
            <PendingChangeNotice
              pending={pending}
              moves="Bank transfers move"
              until={initial.bank_account_number
                ? 'Until then, guests see your current bank details.'
                : 'Until then, guests see no bank details.'}
              cancelUrl="/api/settings/bank-transfer"
              canEdit={canEdit}
            />
          )}

          <FormGrid>
            <Field label="Bank name" required>
              <Input value={form.bank_name ?? ''} onChange={e => update('bank_name', e.target.value || null)} disabled={locked} maxLength={120} />
            </Field>
            <Field label="Branch" optional>
              <Input value={form.bank_branch ?? ''} onChange={e => update('bank_branch', e.target.value || null)} disabled={locked} maxLength={120} />
            </Field>
            <Field label="Account name" required>
              <Input value={form.bank_account_name ?? ''} onChange={e => update('bank_account_name', e.target.value || null)} disabled={locked} maxLength={120} />
            </Field>
            <Field label="Account number" required>
              <Input inputMode="numeric" className="num" value={form.bank_account_number ?? ''} onChange={e => update('bank_account_number', e.target.value || null)} disabled={locked} pattern="[0-9 -]{6,40}" />
            </Field>
            <Field label="SWIFT or BIC code" optional>
              <Input
                className="font-mono text-[13px]"
                value={form.bank_swift_code ?? ''}
                onChange={e => {
                  const v = e.target.value
                  update('bank_swift_code', v ? v.toUpperCase() : null)
                }}
                disabled={locked}
                maxLength={11}
              />
            </Field>
          </FormGrid>
          <Field label="Deposit instructions" optional help={`Up to 280 characters. ${280 - (form.bank_instructions?.length ?? 0)} left.`}>
            <Textarea value={form.bank_instructions ?? ''} onChange={e => update('bank_instructions', e.target.value || null)} disabled={locked} maxLength={280} rows={3} />
          </Field>
        </FormSection>
      </SettingsCard>
    </form>
  )
}
