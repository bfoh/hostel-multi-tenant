'use client'

import * as React from 'react'
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2, Smartphone, ClipboardList, CheckCircle2, Link2, Copy, Building2, Plus } from 'lucide-react'
import { formatMoney } from '@/lib/format'
import { PAYMENT_METHODS, PAYMENT_METHOD_OPTIONS } from '@/lib/payments/methods'
import { Button, type ButtonProps } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, InputGroup, NativeSelect } from '@/components/ui/input'
import { Alert } from '@/components/ui/feedback'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { toast } from '@/components/ui/toaster'

/* ─────────────────────────── Manual form ────────────────────────── */

const manualSchema = z.object({
  amount:    z.coerce.number().min(0.01, 'Enter an amount'),
  method:    z.enum(PAYMENT_METHODS),
  reference: z.string().max(100).optional(),
  notes:     z.string().max(300).optional(),
})
type ManualValues = z.infer<typeof manualSchema>

/* ─────────────────────────── MoMo form ─────────────────────────── */

const momoSchema = z.object({
  amount:   z.coerce.number().min(0.01, 'Enter an amount'),
  phone:    z.string().min(9, 'Enter a valid phone number').max(15),
  provider: z.enum(['mtn', 'vod', 'atl']),
  email:    z.string().email('Enter occupant email for Paystack receipt'),
})
type MoMoValues = z.infer<typeof momoSchema>

const PROVIDER_LABEL = { mtn: 'MTN MoMo', vod: 'Vodafone Cash', atl: 'AirtelTigo Money' }

/* ─────────────────────────── Component ─────────────────────────── */

/* ─────────────────────────── Pay link form ─────────────────────── */

const payLinkSchema = z.object({
  amount:   z.coerce.number().min(0.01, 'Enter an amount'),
  email:    z.string().email('Enter occupant email for Paystack receipt').or(z.literal('')).optional(),
  send_sms: z.boolean().optional(),
})
type PayLinkValues = z.infer<typeof payLinkSchema>

interface Props {
  bookingId: string
  balance:   number   // pesewas
  paystackEnabled?: boolean
  /** Called after a manual payment is recorded (e.g. to close a dialog) */
  onRecorded?: () => void
}

type Tab = 'manual' | 'momo' | 'paylink' | 'nuban'

const nubanSchema = z.object({
  amount: z.coerce.number().min(0.01, 'Enter an amount'),
  email:  z.string().email('Enter occupant email for Paystack receipt').or(z.literal('')).optional(),
})
type NubanValues = z.infer<typeof nubanSchema>

export function RecordPaymentForm({ bookingId, balance, paystackEnabled = false, onRecorded }: Props) {
  const router = useRouter()
  const [tab, setTab] = useState<Tab>('manual')

  /* ── Manual ── */
  const [manualError, setManualError] = useState<string | null>(null)
  const manualIdempotencyKey = useRef<string | null>(null)

  const manual = useForm<ManualValues>({
    resolver: zodResolver(manualSchema),
    defaultValues: { method: 'momo_mtn', amount: balance / 100 },
  })

  async function submitManual(values: ManualValues) {
    setManualError(null)
    manualIdempotencyKey.current ??= globalThis.crypto?.randomUUID?.()
      ?? `${Date.now()}-${Math.random().toString(36).slice(2)}-manual-payment`
    try {
      const res = await fetch(`/api/bookings/${bookingId}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...values,
          amount: Math.round(values.amount * 100),
          idempotency_key: manualIdempotencyKey.current,
        }),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) {
        setManualError(
          typeof d.message === 'string'
            ? d.message
            : typeof d.error === 'string' ? d.error : 'Recording failed.',
        )
        return
      }
      manualIdempotencyKey.current = null
      manual.reset()
      toast.success('Payment recorded', `${formatMoney(Math.round(values.amount * 100))} added to this booking.`)
      router.refresh()
      onRecorded?.()
    } catch {
      setManualError(
        'Network error. It is safe to retry: this payment attempt keeps the same receipt key and cannot be posted twice.',
      )
    }
  }

  /* ── Pay link ── */
  const [payLinkUrl, setPayLinkUrl] = useState<string | null>(null)
  const [payLinkError, setPayLinkError] = useState<string | null>(null)
  const [payLinkLoading, setPayLinkLoading] = useState(false)
  const [payLinkCopied, setPayLinkCopied] = useState(false)
  const [payLinkSmsSent, setPayLinkSmsSent] = useState(false)

  const payLink = useForm<PayLinkValues>({
    resolver: zodResolver(payLinkSchema),
    defaultValues: { amount: balance / 100, send_sms: true },
  })

  async function submitPayLink(values: PayLinkValues) {
    setPayLinkError(null)
    setPayLinkLoading(true)
    setPayLinkSmsSent(false)
    try {
      const res = await fetch('/api/payments/paystack/pay-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          booking_id: bookingId,
          amount:     Math.round(values.amount * 100),
          email:      values.email ? values.email : null,
          send_sms:   !!values.send_sms,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setPayLinkError(typeof data.error === 'string' ? data.error : 'Failed to create link.')
        return
      }
      setPayLinkUrl(data.authorization_url)
      if (values.send_sms) setPayLinkSmsSent(true)
    } finally {
      setPayLinkLoading(false)
    }
  }

  async function copyPayLink() {
    if (!payLinkUrl) return
    try {
      await navigator.clipboard.writeText(payLinkUrl)
      setPayLinkCopied(true)
      setTimeout(() => setPayLinkCopied(false), 2000)
    } catch { /* clipboard may be unavailable */ }
  }

  function resetPayLink() {
    setPayLinkUrl(null)
    setPayLinkError(null)
    setPayLinkSmsSent(false)
    payLink.reset({ amount: balance / 100, send_sms: true, email: '' })
  }

  /* ── Bank transfer NUBAN ── */
  type NubanStage = 'form' | 'awaiting' | 'success' | 'expired' | 'failed'
  const [nubanStage, setNubanStage] = useState<NubanStage>('form')
  const [nubanError, setNubanError] = useState<string | null>(null)
  const [nubanLoading, setNubanLoading] = useState(false)
  const [nubanPaymentId, setNubanPaymentId] = useState<string | null>(null)
  const [nubanDetails, setNubanDetails] = useState<{
    account_number: string | null
    account_name:   string | null
    bank_name:      string | null
    amount:         number
    expires_at:     string
  } | null>(null)
  const [nubanCopied, setNubanCopied] = useState<'acc' | 'amt' | null>(null)
  const [nubanCountdown, setNubanCountdown] = useState<string>('')

  const nubanForm = useForm<NubanValues>({
    resolver: zodResolver(nubanSchema),
    defaultValues: { amount: balance / 100 },
  })

  // Tick countdown + poll payment status
  useEffect(() => {
    if (nubanStage !== 'awaiting' || !nubanDetails || !nubanPaymentId) return

    const expiry = new Date(nubanDetails.expires_at).getTime()
    const interval = setInterval(async () => {
      const remaining = expiry - Date.now()
      if (remaining <= 0) {
        setNubanCountdown('00:00')
        setNubanStage('expired')
        return
      }
      const mins = Math.floor(remaining / 60000)
      const secs = Math.floor((remaining % 60000) / 1000)
      setNubanCountdown(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`)

      try {
        const res = await fetch('/api/payments/paystack/verify', {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify({ payment_id: nubanPaymentId }),
        })
        const data = await res.json().catch(() => ({}))
        if (data.status === 'success') {
          setNubanStage('success')
          router.refresh()
        }
      } catch { /* keep polling */ }
    }, 4000)

    return () => clearInterval(interval)
  }, [nubanStage, nubanDetails, nubanPaymentId, router])

  async function submitNuban(values: NubanValues) {
    setNubanError(null); setNubanLoading(true)
    try {
      const res = await fetch('/api/payments/paystack/bank-transfer', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          booking_id: bookingId,
          amount:     Math.round(values.amount * 100),
          email:      values.email || undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setNubanError(typeof data.error === 'string' ? data.error : 'Failed to generate NUBAN.')
        return
      }
      setNubanPaymentId(data.payment_id)
      setNubanDetails({
        account_number: data.account_number,
        account_name:   data.account_name,
        bank_name:      data.bank_name,
        amount:         data.amount,
        expires_at:     data.expires_at,
      })
      setNubanStage('awaiting')
    } finally {
      setNubanLoading(false)
    }
  }

  async function copyNuban(kind: 'acc' | 'amt') {
    if (!nubanDetails) return
    const text = kind === 'acc'
      ? (nubanDetails.account_number ?? '')
      : ((nubanDetails.amount / 100).toFixed(2))
    try {
      await navigator.clipboard.writeText(text)
      setNubanCopied(kind)
      setTimeout(() => setNubanCopied(null), 2000)
    } catch { /* clipboard unavailable */ }
  }

  function resetNuban() {
    setNubanStage('form'); setNubanError(null); setNubanDetails(null)
    setNubanPaymentId(null); setNubanCountdown('')
    nubanForm.reset({ amount: balance / 100, email: '' })
  }

  /* ── MoMo via Paystack ── */
  type MoMoStage = 'form' | 'otp' | 'waiting' | 'success' | 'failed'
  const [momoStage, setMomoStage] = useState<MoMoStage>('form')
  const [momoMessage, setMomoMessage] = useState('')
  const [momoPaymentId, setMomoPaymentId] = useState<string | null>(null)
  const [momoRef, setMomoRef] = useState<string | null>(null)
  const [otp, setOtp] = useState('')
  const [momoError, setMomoError] = useState<string | null>(null)
  const [momoLoading, setMomoLoading] = useState(false)

  const momo = useForm<MoMoValues>({
    resolver: zodResolver(momoSchema),
    defaultValues: { provider: 'mtn', amount: balance / 100 },
  })

  async function submitMoMo(values: MoMoValues) {
    setMomoError(null)
    setMomoLoading(true)
    const res = await fetch('/api/payments/paystack/initiate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        booking_id: bookingId,
        amount:     Math.round(values.amount * 100),
        phone:      values.phone,
        provider:   values.provider,
        email:      values.email,
      }),
    })
    const data = await res.json().catch(() => ({}))
    setMomoLoading(false)

    if (!res.ok) {
      setMomoError(data.error ?? 'Failed to initiate payment.')
      return
    }

    setMomoPaymentId(data.payment_id)
    setMomoRef(data.reference)
    setMomoMessage(data.display_text ?? 'Check your phone to approve the payment.')

    if (data.status === 'send_otp') {
      setMomoStage('otp')
    } else {
      setMomoStage('waiting')
      pollForSuccess(data.payment_id)
    }
  }

  async function submitMoMoOtp() {
    if (!momoRef || !otp) return
    setMomoLoading(true)
    setMomoError(null)
    const res = await fetch('/api/payments/paystack/otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference: momoRef, otp }),
    })
    const data = await res.json().catch(() => ({}))
    setMomoLoading(false)

    if (!res.ok) {
      setMomoError(data.error ?? 'OTP failed.')
      return
    }

    setMomoMessage(data.display_text ?? 'Processing…')
    setMomoStage('waiting')
    if (momoPaymentId) pollForSuccess(momoPaymentId)
  }

  async function pollForSuccess(paymentId: string) {
    let attempts = 0
    const maxAttempts = 12  // poll for up to 60s

    const poll = async () => {
      attempts++
      const res = await fetch('/api/payments/paystack/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payment_id: paymentId }),
      })
      const data = await res.json().catch(() => ({}))

      if (data.status === 'success') {
        setMomoStage('success')
        router.refresh()
        return
      }

      if (data.status === 'failed' || attempts >= maxAttempts) {
        setMomoStage('failed')
        setMomoError('Payment was not confirmed. Please check with the occupant and record manually if needed.')
        return
      }

      setTimeout(poll, 5000)
    }

    setTimeout(poll, 5000)
  }

  function changeTab(next: string) {
    const t = next as Tab
    setTab(t)
    if (t === 'momo') { setMomoStage('form'); setMomoError(null) }
    if (t === 'paylink') resetPayLink()
    if (t === 'nuban') resetNuban()
  }

  return (
    <div className="space-y-4">
      {/* Online tabs only when Paystack is configured */}
      {paystackEnabled && (
        <SegmentedControl
          aria-label="Payment type"
          value={tab}
          onValueChange={changeTab}
          size="sm"
          className="w-full [&>button]:flex-1"
          options={[
            { value: 'manual', label: 'Manual', icon: <ClipboardList aria-hidden="true" /> },
            { value: 'momo', label: 'MoMo prompt', icon: <Smartphone aria-hidden="true" /> },
            { value: 'paylink', label: 'Pay link', icon: <Link2 aria-hidden="true" /> },
            { value: 'nuban', label: 'Bank transfer', icon: <Building2 aria-hidden="true" /> },
          ]}
        />
      )}

      {/* ── Manual tab ── */}
      {tab === 'manual' && (
        <form onSubmit={manual.handleSubmit((values) => submitManual(values))} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount" error={manual.formState.errors.amount?.message}>
              <InputGroup prefix="GH₵">
                <Input type="number" inputMode="decimal" min={0.01} step={0.01} className="num" {...manual.register('amount')} />
              </InputGroup>
            </Field>
            <Field label="Method">
              <NativeSelect {...manual.register('method')}>
                {PAYMENT_METHOD_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <Field label="Reference" optional>
            <Input type="text" placeholder="MoMo or bank reference" {...manual.register('reference')} />
          </Field>
          {manualError && <Alert tone="danger">{manualError}</Alert>}
          <Button type="submit" block loading={manual.formState.isSubmitting}>
            Record payment
          </Button>
        </form>
      )}

      {/* ── MoMo via Paystack tab ── */}
      {tab === 'momo' && (
        <div className="space-y-4">
          {momoStage === 'form' && (
            <form onSubmit={momo.handleSubmit(submitMoMo)} className="space-y-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Amount" error={momo.formState.errors.amount?.message}>
                  <InputGroup prefix="GH₵">
                    <Input type="number" inputMode="decimal" min={0.01} step={0.01} className="num" {...momo.register('amount')} />
                  </InputGroup>
                </Field>
                <Field label="Network">
                  <NativeSelect {...momo.register('provider')}>
                    <option value="mtn">MTN MoMo</option>
                    <option value="vod">Vodafone Cash</option>
                    <option value="atl">AirtelTigo Money</option>
                  </NativeSelect>
                </Field>
              </div>
              <Field label="Guest’s MoMo number" error={momo.formState.errors.phone?.message}>
                <Input type="tel" placeholder="0244 000 000" {...momo.register('phone')} />
              </Field>
              <Field label="Guest’s email" help="Paystack sends the receipt here." error={momo.formState.errors.email?.message}>
                <Input type="email" {...momo.register('email')} />
              </Field>
              {momoError && <Alert tone="danger">{momoError}</Alert>}
              <Button type="submit" block loading={momoLoading}>
                Send MoMo request
              </Button>
            </form>
          )}

          {momoStage === 'otp' && (
            <div className="space-y-4">
              <Alert tone="info">{momoMessage}</Alert>
              <Field label="Code from the guest’s phone">
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="123456"
                  className="num text-center text-lg tracking-widest"
                />
              </Field>
              {momoError && <Alert tone="danger">{momoError}</Alert>}
              <Button block onClick={submitMoMoOtp} loading={momoLoading} disabled={otp.length < 4}>
                Submit code
              </Button>
            </div>
          )}

          {momoStage === 'waiting' && (
            <div className="flex flex-col items-center gap-2 py-6 text-center" role="status">
              <Loader2 className="size-7 animate-spin text-brand" aria-hidden="true" />
              <p className="font-medium text-text-primary">Waiting for the guest to approve…</p>
              <p className="max-w-xs text-[13px] text-text-secondary">{momoMessage}</p>
            </div>
          )}

          {momoStage === 'success' && (
            <div className="flex flex-col items-center gap-2 py-6 text-center" role="status">
              <CheckCircle2 className="size-9 text-success" aria-hidden="true" />
              <p className="font-semibold text-text-primary">Payment confirmed</p>
              <p className="text-[13px] text-text-secondary">The booking has been updated.</p>
            </div>
          )}

          {momoStage === 'failed' && (
            <div className="space-y-4">
              {momoError && <Alert tone="danger">{momoError}</Alert>}
              <Button variant="secondary" block onClick={() => { setMomoStage('form'); setMomoError(null) }}>
                Try again
              </Button>
            </div>
          )}
        </div>
      )}

      {/* ── Pay link tab ── */}
      {tab === 'paylink' && (
        <div className="space-y-4">
          {!payLinkUrl && (
            <form onSubmit={payLink.handleSubmit(submitPayLink)} className="space-y-4" noValidate>
              <p className="text-[13px] text-text-secondary">
                Creates a Paystack payment page. The guest can pay by mobile money, card or bank transfer, and the
                payment records itself.
              </p>
              <Field label="Amount" error={payLink.formState.errors.amount?.message}>
                <InputGroup prefix="GH₵">
                  <Input type="number" inputMode="decimal" min={0.01} step={0.01} className="num" {...payLink.register('amount')} />
                </InputGroup>
              </Field>
              <Field label="Guest’s email" optional help="Paystack sends the receipt here." error={payLink.formState.errors.email?.message}>
                <Input type="email" {...payLink.register('email')} />
              </Field>
              <label className="flex items-center gap-2.5 text-sm text-text-primary">
                <input type="checkbox" {...payLink.register('send_sms')} className="size-4 accent-brand" />
                Text the link to the guest
              </label>
              {payLinkError && <Alert tone="danger">{payLinkError}</Alert>}
              <Button type="submit" block loading={payLinkLoading}>
                Create pay link
              </Button>
            </form>
          )}

          {payLinkUrl && (
            <div className="space-y-4">
              <Alert tone="success">Pay link ready{payLinkSmsSent ? ' · sent to the guest by text' : ''}.</Alert>
              <Field label="Share this link with the guest">
                <div className="flex gap-2">
                  <Input readOnly value={payLinkUrl} className="flex-1 font-mono text-[13px]" onFocus={(e) => e.currentTarget.select()} />
                  <Button type="button" variant="secondary" onClick={copyPayLink} leadingIcon={<Copy aria-hidden="true" />}>
                    {payLinkCopied ? 'Copied' : 'Copy'}
                  </Button>
                </div>
              </Field>
              <div className="flex gap-2">
                <Button asChild variant="secondary" className="flex-1">
                  <a href={payLinkUrl} target="_blank" rel="noopener noreferrer">Open link</a>
                </Button>
                <Button type="button" variant="secondary" className="flex-1" onClick={resetPayLink}>
                  New link
                </Button>
              </div>
              <p className="text-[13px] text-text-tertiary">
                The payment records itself once the guest pays. Refresh this page to see it.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── Bank transfer (NUBAN) tab ── */}
      {tab === 'nuban' && (
        <div className="space-y-4">
          {nubanStage === 'form' && (
            <form onSubmit={nubanForm.handleSubmit(submitNuban)} className="space-y-4" noValidate>
              <p className="text-[13px] text-text-secondary">
                Creates a one-time account number. The guest transfers from any Ghana bank app and the payment records
                itself when it settles.
              </p>
              <Field label="Amount" error={nubanForm.formState.errors.amount?.message}>
                <InputGroup prefix="GH₵">
                  <Input type="number" inputMode="decimal" min={0.01} step={0.01} className="num" {...nubanForm.register('amount')} />
                </InputGroup>
              </Field>
              <Field label="Guest’s email" optional help="Paystack sends the receipt here.">
                <Input type="email" {...nubanForm.register('email')} />
              </Field>
              {nubanError && <Alert tone="danger">{nubanError}</Alert>}
              <Button type="submit" block loading={nubanLoading}>
                Get account number
              </Button>
            </form>
          )}

          {nubanStage === 'awaiting' && nubanDetails && (
            <div className="space-y-4">
              <Alert tone="info">
                Transfer the exact amount below within {nubanCountdown}. It confirms itself when it arrives.
              </Alert>

              <dl className="divide-y divide-border-muted rounded-lg border border-border">
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-sm text-text-tertiary">Bank</dt>
                  <dd className="text-sm font-medium text-text-primary">{nubanDetails.bank_name ?? 'See instructions'}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-sm text-text-tertiary">Account name</dt>
                  <dd className="text-sm font-medium text-text-primary">{nubanDetails.account_name ?? '—'}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-sm text-text-tertiary">Account number</dt>
                  <dd className="flex items-center gap-2">
                    <span className="num text-base font-semibold tracking-wider text-text-primary">{nubanDetails.account_number ?? '—'}</span>
                    {nubanDetails.account_number && (
                      <Button type="button" variant="ghost" size="xs" onClick={() => copyNuban('acc')} leadingIcon={<Copy aria-hidden="true" />}>
                        {nubanCopied === 'acc' ? 'Copied' : 'Copy'}
                      </Button>
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-sm text-text-tertiary">Amount</dt>
                  <dd className="flex items-center gap-2">
                    <span className="num text-base font-semibold text-text-primary">{formatMoney(nubanDetails.amount)}</span>
                    <Button type="button" variant="ghost" size="xs" onClick={() => copyNuban('amt')} leadingIcon={<Copy aria-hidden="true" />}>
                      {nubanCopied === 'amt' ? 'Copied' : 'Copy'}
                    </Button>
                  </dd>
                </div>
              </dl>

              <p className="flex items-center justify-center gap-2 text-[13px] text-text-secondary" role="status">
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                Waiting for the transfer · expires in {nubanCountdown}
              </p>

              <Button type="button" variant="secondary" block onClick={resetNuban}>
                Cancel
              </Button>
            </div>
          )}

          {nubanStage === 'success' && (
            <div className="flex flex-col items-center gap-2 py-6 text-center" role="status">
              <CheckCircle2 className="size-9 text-success" aria-hidden="true" />
              <p className="font-semibold text-text-primary">Bank transfer confirmed</p>
              <p className="text-[13px] text-text-secondary">The booking has been updated.</p>
              <Button variant="secondary" className="mt-2" onClick={resetNuban}>
                Take another payment
              </Button>
            </div>
          )}

          {nubanStage === 'expired' && (
            <div className="space-y-4">
              <Alert tone="warning">
                The account number expired before the transfer arrived. Create a new one or check with the guest.
              </Alert>
              <Button block onClick={resetNuban}>
                Get a new account number
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * "Record payment" button that opens the payment form in a dialog
 * (a bottom sheet on phones).
 */
export function RecordPaymentDialog({
  bookingId,
  balance,
  paystackEnabled = false,
  variant = 'primary',
  size = 'md',
  label = 'Record payment',
  block,
  className,
}: Omit<Props, 'onRecorded'> & {
  variant?: ButtonProps['variant']
  size?: ButtonProps['size']
  label?: React.ReactNode
  block?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        variant={variant}
        size={size}
        block={block}
        className={className}
        leadingIcon={<Plus aria-hidden="true" />}
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
      <DialogContent
        title="Record payment"
        description={<>Balance due <span className="num font-medium text-text-primary">{formatMoney(balance)}</span></>}
      >
        <RecordPaymentForm
          bookingId={bookingId}
          balance={balance}
          paystackEnabled={paystackEnabled}
          onRecorded={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
