'use client'

import { useState } from 'react'
import { Shield, Link2, Copy, ClipboardList, Trash2 } from 'lucide-react'
import { formatDate } from '@/lib/format'
import { PAYMENT_METHOD_LABEL as METHOD_LABEL } from '@/lib/payments/methods'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { DescriptionList } from '@/components/ui/description-list'
import { Field } from '@/components/ui/field'
import { Input, InputGroup, NativeSelect } from '@/components/ui/input'
import { Alert } from '@/components/ui/feedback'
import { Money } from '@/components/ui/money'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'

interface Deposit {
  id: string
  amount: number
  method: string
  reference?: string | null
  collected_at: string
  status: 'held' | 'refunded' | 'forfeited' | 'partial_refund'
  refund_amount?: number | null
  refund_reason?: string | null
  resolved_at?: string | null
  notes?: string | null
}

const STATUS_TONE = {
  held: 'info', refunded: 'neutral', forfeited: 'warning', partial_refund: 'neutral',
} as const
const STATUS_LABEL: Record<string, string> = {
  held: 'Held', refunded: 'Refunded', forfeited: 'Kept', partial_refund: 'Part refunded',
}
const RESOLUTION_LABEL: Record<string, string> = {
  refunded: 'Refund in full', forfeited: 'Keep it', partial_refund: 'Refund part',
}

export function DepositCard({
  bookingId,
  occupantId,
  initialDeposit,
  paystackEnabled = false,
}: {
  bookingId: string
  occupantId: string
  initialDeposit: Deposit | null
  paystackEnabled?: boolean
}) {
  const confirm = useConfirm()
  const [deposit, setDeposit] = useState<Deposit | null>(initialDeposit)
  const [showForm, setShowForm]     = useState(false)
  const [showResolve, setShowResolve] = useState(false)
  const [saving, setSaving]         = useState(false)
  const [error, setError]           = useState<string | null>(null)
  const [mode, setMode]             = useState<'manual' | 'paylink'>('manual')

  // New deposit form
  const [amount, setAmount]     = useState('')
  const [method, setMethod]     = useState('cash')
  const [reference, setReference] = useState('')
  const [notes, setNotes]       = useState('')

  // Pay link state
  const [payLinkUrl, setPayLinkUrl]   = useState<string | null>(null)
  const [payLinkSent, setPayLinkSent] = useState(false)
  const [sendSms, setSendSms]         = useState(true)
  const [copied, setCopied]           = useState(false)

  async function generateLink() {
    const amtNum = Math.round(parseFloat(amount) * 100)
    if (!amount || isNaN(amtNum) || amtNum <= 0) { setError('Enter a valid amount'); return }
    setSaving(true); setError(null); setPayLinkUrl(null); setPayLinkSent(false)
    try {
      const res = await fetch(`/api/bookings/${bookingId}/deposit/pay-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: amtNum, send_sms: sendSms }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setPayLinkUrl(data.authorization_url)
      if (sendSms) setPayLinkSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSaving(false)
    }
  }

  async function copyLink() {
    if (!payLinkUrl) return
    try {
      await navigator.clipboard.writeText(payLinkUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* clipboard unavailable */ }
  }

  // Resolve form
  const [resolution, setResolution] = useState<'refunded' | 'forfeited' | 'partial_refund'>('refunded')
  const [partialAmt, setPartialAmt] = useState('')
  const [refundReason, setRefundReason] = useState('')

  async function record() {
    const amtNum = Math.round(parseFloat(amount) * 100)
    if (!amount || isNaN(amtNum) || amtNum <= 0) { setError('Enter a valid amount'); return }
    setSaving(true); setError(null)
    try {
      const res = await fetch(`/api/bookings/${bookingId}/deposit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: amtNum,
          method,
          reference: reference || undefined,
          notes: notes || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setDeposit(data)
      setShowForm(false)
      setAmount(''); setMethod('cash'); setReference(''); setNotes('')
      toast.success('Deposit recorded')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSaving(false)
    }
  }

  async function resolve() {
    if (!deposit) return
    const body: Record<string, unknown> = { status: resolution, refund_reason: refundReason || undefined }
    if (resolution === 'partial_refund') {
      const amt = Math.round(parseFloat(partialAmt) * 100)
      if (!partialAmt || isNaN(amt) || amt <= 0) { setError('Enter partial refund amount'); return }
      body.refund_amount = amt
    }
    setSaving(true); setError(null)
    try {
      const res = await fetch(`/api/deposits/${deposit.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setDeposit(data)
      setShowResolve(false)
      toast.success('Deposit resolved')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!deposit) return
    const ok = await confirm({
      title: 'Delete this deposit record?',
      description: 'Use this only if it was recorded by mistake. It doesn’t refund anyone.',
      confirmLabel: 'Delete record',
      tone: 'danger',
    })
    if (!ok) return
    setSaving(true); setError(null)
    try {
      const res = await fetch(`/api/deposits/${deposit.id}`, { method: 'DELETE' })
      if (!res.ok) { const d = await res.json(); throw new Error(d.error ?? 'Failed') }
      setDeposit(null)
      toast.success('Deposit record deleted')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSaving(false)
    }
  }

  // ── Nothing recorded: one compact row ──
  if (!deposit && !showForm) {
    return (
      <Card>
        <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-text-tertiary">
            <Shield className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-text-primary">No damage deposit</p>
            <p className="text-[13px] text-text-tertiary">Held against damage and refunded at check-out.</p>
          </div>
          <Button variant="secondary" size="sm" className="max-md:h-11" onClick={() => { setShowForm(true); setError(null) }}>
            Record
          </Button>
        </div>
      </Card>
    )
  }

  // ── Recording a new deposit ──
  if (!deposit) {
    return (
      <Card>
        <CardHeader>
          <CardTitle as="h2">Record a damage deposit</CardTitle>
          <CardDescription>Held against damage and refunded at check-out.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {paystackEnabled && (
            <SegmentedControl
              aria-label="How the deposit is paid"
              size="sm"
              value={mode}
              onValueChange={(v) => { setMode(v as 'manual' | 'paylink'); if (v === 'manual') setPayLinkUrl(null); setError(null) }}
              options={[
                { value: 'manual', label: 'Already paid', icon: <ClipboardList aria-hidden="true" /> },
                { value: 'paylink', label: 'Pay link', icon: <Link2 aria-hidden="true" /> },
              ]}
            />
          )}

          {mode === 'manual' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Amount">
                  <InputGroup prefix="GH₵">
                    <Input type="number" inputMode="decimal" step="0.01" min="0" placeholder="0.00" className="num"
                      value={amount} onChange={(e) => setAmount(e.target.value)} />
                  </InputGroup>
                </Field>
                <Field label="Method">
                  <NativeSelect value={method} onChange={(e) => setMethod(e.target.value)}>
                    {Object.entries(METHOD_LABEL).map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </NativeSelect>
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Reference or receipt no." optional>
                  <Input value={reference} onChange={(e) => setReference(e.target.value)} />
                </Field>
                <Field label="Notes" optional>
                  <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
                </Field>
              </div>
            </>
          )}

          {mode === 'paylink' && (
            !payLinkUrl ? (
              <>
                <p className="text-[13px] text-text-secondary">
                  Sends a Paystack payment page (mobile money, card or bank transfer). The deposit records itself when
                  the guest pays.
                </p>
                <Field label="Amount">
                  <InputGroup prefix="GH₵">
                    <Input type="number" inputMode="decimal" step="0.01" min="0" placeholder="0.00" className="num"
                      value={amount} onChange={(e) => setAmount(e.target.value)} />
                  </InputGroup>
                </Field>
                <label className="flex items-center gap-2.5 text-sm text-text-primary">
                  <input type="checkbox" checked={sendSms} onChange={(e) => setSendSms(e.target.checked)} className="size-4 accent-brand" />
                  Text the link to the guest
                </label>
              </>
            ) : (
              <>
                <Alert tone="success">Pay link ready{payLinkSent ? ' · sent to the guest by text' : ''}.</Alert>
                <div className="flex gap-2">
                  <Input readOnly value={payLinkUrl} className="flex-1 font-mono text-[13px]" onFocus={(e) => e.currentTarget.select()} />
                  <Button type="button" variant="secondary" onClick={copyLink} leadingIcon={<Copy aria-hidden="true" />}>
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                </div>
                <p className="text-[13px] text-text-tertiary">
                  The deposit records itself once the guest pays. Refresh to see it.
                </p>
              </>
            )
          )}

          {error && <Alert tone="danger">{error}</Alert>}
        </CardContent>
        <CardFooter className="justify-end">
          <Button variant="secondary" size="sm" className="max-md:h-11" disabled={saving} onClick={() => { setShowForm(false); setError(null) }}>
            {payLinkUrl ? 'Done' : 'Cancel'}
          </Button>
          {mode === 'manual' ? (
            <Button size="sm" className="max-md:h-11" onClick={record} loading={saving}>Record deposit</Button>
          ) : !payLinkUrl ? (
            <Button size="sm" className="max-md:h-11" onClick={generateLink} loading={saving}>Create pay link</Button>
          ) : null}
        </CardFooter>
      </Card>
    )
  }

  // ── Deposit on file ──
  const items = [
    { label: 'Amount', value: <Money value={deposit.amount} className="font-medium" /> },
    { label: 'Method', value: METHOD_LABEL[deposit.method as keyof typeof METHOD_LABEL] ?? deposit.method },
    ...(deposit.reference ? [{ label: 'Reference', value: <span className="font-mono text-[13px]">{deposit.reference}</span> }] : []),
    { label: 'Collected', value: formatDate(deposit.collected_at) },
    ...(deposit.resolved_at ? [{ label: 'Resolved', value: formatDate(deposit.resolved_at) }] : []),
    ...(deposit.refund_amount != null ? [{ label: 'Refunded', value: <Money value={deposit.refund_amount} /> }] : []),
    ...(deposit.status === 'partial_refund' && deposit.refund_amount != null && deposit.amount > 0
      ? [{ label: 'Kept', value: <Money value={deposit.amount - deposit.refund_amount} /> }] : []),
    ...(deposit.refund_reason ? [{ label: 'Reason', value: deposit.refund_reason }] : []),
    ...(deposit.notes ? [{ label: 'Notes', value: deposit.notes }] : []),
  ]

  return (
    <Card>
      <CardHeader
        actions={deposit.status === 'held' && !showResolve ? (
          <>
            <Button
              variant="ghost"
              size="sm"
              className="hover:text-danger max-sm:size-11 max-sm:gap-0 max-sm:px-0"
              onClick={remove}
              loading={saving && !showResolve}
              leadingIcon={<Trash2 aria-hidden="true" />}
              aria-label="Delete deposit record"
            >
              <span className="max-sm:sr-only">Delete</span>
            </Button>
            <Button variant="secondary" size="sm" className="max-md:h-11" onClick={() => { setShowResolve(true); setError(null) }}>
              Resolve
            </Button>
          </>
        ) : undefined}
      >
        <div className="flex items-center gap-2">
          <CardTitle as="h2">Damage deposit</CardTitle>
          <Badge tone={STATUS_TONE[deposit.status]} dot size="sm">{STATUS_LABEL[deposit.status]}</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <DescriptionList items={items} />
        {error && !showResolve && <Alert tone="danger" className="mt-4">{error}</Alert>}
      </CardContent>

      {showResolve && (
        <div className="space-y-4 border-t border-border-muted bg-surface-raised px-4 py-4 sm:px-5">
          <p className="text-sm font-medium text-text-primary">Resolve deposit</p>
          <SegmentedControl
            aria-label="Resolution"
            size="sm"
            value={resolution}
            onValueChange={(v) => setResolution(v as typeof resolution)}
            options={(['refunded', 'forfeited', 'partial_refund'] as const).map((s) => ({ value: s, label: RESOLUTION_LABEL[s] }))}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            {resolution === 'partial_refund' && (
              <Field label="Refund amount" help={<>Up to <Money value={deposit.amount} /></>}>
                <InputGroup prefix="GH₵">
                  <Input type="number" inputMode="decimal" step="0.01" min="0" placeholder="0.00" className="num"
                    value={partialAmt} onChange={(e) => setPartialAmt(e.target.value)} />
                </InputGroup>
              </Field>
            )}
            <Field label="Reason" optional className={resolution === 'partial_refund' ? undefined : 'sm:col-span-2'}>
              <Input value={refundReason} onChange={(e) => setRefundReason(e.target.value)} />
            </Field>
          </div>
          {error && <Alert tone="danger">{error}</Alert>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" className="max-md:h-11" disabled={saving} onClick={() => { setShowResolve(false); setError(null) }}>
              Cancel
            </Button>
            <Button size="sm" className="max-md:h-11" onClick={resolve} loading={saving}>Confirm</Button>
          </div>
        </div>
      )}
    </Card>
  )
}
