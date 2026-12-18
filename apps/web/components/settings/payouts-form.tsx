'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, CheckCircle2, Landmark } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { Alert } from '@/components/ui/feedback'
import { Badge } from '@/components/ui/badge'
import { DescriptionList } from '@/components/ui/description-list'
import { FormSection } from '@/components/ui/form-layout'
import { toast } from '@/components/ui/toaster'
import { formatDate } from '@/lib/format'
import { SettingsCard } from './settings-card'

import { PendingChangeNotice, type PendingChange } from './pending-change'

interface Bank {
  name: string
  code: string
}

interface PayoutsState {
  connected: boolean
  subaccount_code: string | null
  bank_code: string | null
  account_number: string | null
  settlement_bank: string | null
  account_name: string | null
  connected_at: string | null
  paystack_status: { active: boolean } | null
  pending: PendingChange | null
}

export function PayoutsForm({ initial, canEdit }: { initial: PayoutsState; canEdit: boolean }) {
  const router = useRouter()
  const pending = initial.pending

  const [banks, setBanks]               = useState<Bank[]>([])
  const [banksLoading, setBanksLoading] = useState(true)
  const [banksError, setBanksError]     = useState<string | null>(null)

  const [bankCode, setBankCode]         = useState(initial.bank_code ?? '')
  const [accountNumber, setAccountNumber] = useState(initial.account_number ?? '')

  const [resolving, setResolving]       = useState(false)
  const [resolvedName, setResolvedName] = useState<string | null>(initial.account_name)
  const [resolveError, setResolveError] = useState<string | null>(null)
  // Paystack's /bank/resolve only works reliably for Nigerian banks and Ghana
  // mobile money. Most Ghanaian commercial bank accounts can't be auto-verified,
  // so we let the user type the holder name by hand when resolution fails.
  const [manualName, setManualName]     = useState<string>(initial.account_name ?? '')

  const [saving, setSaving]             = useState(false)
  const [saveError, setSaveError]       = useState<string | null>(null)
  const [editing, setEditing]           = useState(false)

  // Load banks once
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch('/api/settings/payouts/banks')
        const json = await res.json()
        if (cancelled) return
        if (!res.ok) throw new Error(json.error ?? 'Failed to load banks')
        setBanks(json.banks as Bank[])
      } catch (e: any) {
        if (!cancelled) setBanksError(e.message)
      } finally {
        if (!cancelled) setBanksLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [])

  // Auto-resolve when both fields look valid
  useEffect(() => {
    const digits = accountNumber.replace(/\s/g, '')
    if (!bankCode || digits.length < 8) {
      setResolvedName(null)
      setResolveError(null)
      return
    }

    let cancelled = false
    setResolving(true)
    setResolveError(null)

    const t = setTimeout(async () => {
      try {
        const res = await fetch('/api/settings/payouts/resolve-account', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bank_code: bankCode, account_number: digits }),
        })
        const json = await res.json()
        if (cancelled) return
        if (!res.ok) throw new Error(typeof json.error === 'string' ? json.error : 'Account could not be verified')
        setResolvedName(json.account_name)
      } catch (e: any) {
        if (!cancelled) { setResolveError(e.message); setResolvedName(null) }
      } finally {
        if (!cancelled) setResolving(false)
      }
    }, 400)

    return () => { cancelled = true; clearTimeout(t) }
  }, [bankCode, accountNumber])

  // Use the auto-resolved name if Paystack returned one, otherwise the name
  // the user typed manually. Paystack creates the subaccount based on
  // bank_code + account_number — the name is just stored locally for display.
  const effectiveName = (resolvedName ?? manualName).trim()

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaveError(null)

    if (!bankCode || !accountNumber || effectiveName.length < 2) {
      setSaveError('Select a bank, enter the account number, and provide the account holder name.')
      return
    }

    const bank = banks.find((b) => b.code === bankCode)
    setSaving(true)
    try {
      const res = await fetch('/api/settings/payouts/subaccount', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bank_code:       bankCode,
          account_number:  accountNumber,
          account_name:    effectiveName,
          settlement_bank: bank?.name ?? '',
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(typeof json.error === 'string' ? json.error : 'Save failed')
      if (!json.pending) toast.success('Payout account saved', 'Online payments are live.')
      setEditing(false)
      router.refresh()
    } catch (e: any) {
      setSaveError(e.message)
    } finally {
      setSaving(false)
    }
  }

  const inactive = !!(initial.paystack_status && !initial.paystack_status.active)
  const showForm = canEdit && !pending && (!initial.connected || editing)
  const last4 = initial.account_number?.slice(-4)

  return (
    <div className="flex flex-col gap-6">
      {pending && (
        <PendingChangeNotice
          pending={pending}
          moves="Payouts move"
          until={initial.connected
            ? 'Until then, payments keep going to your current account.'
            : 'Until then, guests pay the way they do now.'}
          cancelUrl="/api/settings/payouts/subaccount"
          canEdit={canEdit}
        />
      )}

      {initial.connected ? (
        <SettingsCard
          hint={!canEdit ? 'Only the owner can change the payout account.' : 'Paystack settles to this account the next working day.'}
          footer={canEdit && !pending && !editing ? (
            <Button type="button" variant="secondary" onClick={() => setEditing(true)}>
              Change payout account
            </Button>
          ) : undefined}
        >
          <FormSection layout="split" title="Payout account" description="Where online guest and occupant payments are sent.">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-surface-sunken text-text-secondary" aria-hidden="true">
                <Landmark className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[15px] font-semibold text-text-primary">{initial.settlement_bank ?? 'Bank account'}</p>
                  {inactive ? <Badge tone="danger" dot>Inactive</Badge> : <Badge tone="success" dot>Connected</Badge>}
                </div>
                <p className="num mt-0.5 text-sm text-text-secondary">•••• {last4}</p>
              </div>
            </div>
            <DescriptionList
              items={[
                { label: 'Account holder', value: initial.account_name ?? '—' },
                { label: 'Connected', value: initial.connected_at ? formatDate(initial.connected_at) : '—' },
              ]}
            />
            {inactive && (
              <Alert tone="danger">Paystack reports this account is inactive. Change the payout account to keep receiving payments.</Alert>
            )}
          </FormSection>
        </SettingsCard>
      ) : (
        <Alert tone="warning" title="Payouts aren’t set up yet">
          Online guest payments are off until you connect a bank account. Money settles straight to that account and Beddilo takes no cut.
        </Alert>
      )}

      {!initial.connected && !canEdit && !pending && (
        <p className="text-sm text-text-secondary">Only the owner can connect the payout account.</p>
      )}

      {showForm && (
        <form onSubmit={handleSave} noValidate>
          <SettingsCard
            hint={
              saveError ? <span role="alert" className="text-danger">{saveError}</span>
              : initial.connected ? 'A different account starts after 72 hours. We email you at once.'
              : '100% of each guest payment settles to this account.'
            }
            footer={
              <>
                {initial.connected && (
                  <Button type="button" variant="secondary" onClick={() => setEditing(false)} disabled={saving}>
                    Cancel
                  </Button>
                )}
                <Button
                  type="submit"
                  loading={saving}
                  disabled={!bankCode || accountNumber.length < 8 || effectiveName.length < 2}
                >
                  {initial.connected ? 'Change payout account' : 'Connect bank account'}
                </Button>
              </>
            }
          >
            <FormSection
              layout="split"
              title={initial.connected ? 'New payout account' : 'Bank account'}
              description="We check the account with your bank where we can."
            >
              <Field label="Bank" error={banksError ?? undefined}>
                <NativeSelect value={bankCode} onChange={(e) => setBankCode(e.target.value)} disabled={banksLoading}>
                  <option value="">{banksLoading ? 'Loading banks…' : 'Choose a bank'}</option>
                  {banks.map((b) => (
                    <option key={b.code} value={b.code}>{b.name}</option>
                  ))}
                </NativeSelect>
              </Field>

              <Field label="Account number">
                <Input
                  type="text"
                  inputMode="numeric"
                  className="num"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
                  placeholder="1234567890123"
                />
              </Field>
              <div aria-live="polite" className="-mt-2 text-[13px] empty:hidden">
                {resolving && (
                  <span className="flex items-center gap-1.5 text-text-secondary">
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> Checking the account…
                  </span>
                )}
                {resolvedName && !resolving && (
                  <span className="flex items-center gap-1.5 text-success">
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    <span className="font-medium">{resolvedName}</span>
                  </span>
                )}
                {resolveError && !resolving && (
                  <span className="text-text-secondary">
                    We couldn&apos;t check this account with the bank. Type the account holder&apos;s name below and continue.
                  </span>
                )}
              </div>

              {/* Paystack's /bank/resolve mostly covers Nigerian banks + Ghana MoMo;
                  for Ghanaian commercial bank accounts the user types the name. */}
              {resolveError && !resolving && bankCode && accountNumber.length >= 8 && (
                <Field label="Account holder name" help="For display only. Paystack checks the account when money is settled.">
                  <Input
                    type="text"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="As it appears on the bank statement"
                  />
                </Field>
              )}
            </FormSection>
          </SettingsCard>
        </form>
      )}
    </div>
  )
}
