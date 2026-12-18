'use client'

import { useState, useMemo } from 'react'
import { Clock } from 'lucide-react'
import { formatMoney, formatDateTime } from '@/lib/format'
import { WalkinPaymentActions } from './payment-actions'
import { VisitPriceCard, VisitSection, VisitField, VisitorFields, VisitError, visitInputCls, visitorReason } from './visit-ui'

interface Props {
  slug:            string
  pointId:         string
  pointName:       string
  ratePerKg:       number   // pesewas
  minCharge:       number   // pesewas
  turnaroundHours: number
}

const ghs = (p: number) => formatMoney(p)

export function LaundryFlow({
  slug, pointId, ratePerKg, minCharge, turnaroundHours,
}: Props) {
  const [weight, setWeight]       = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName,  setLastName]  = useState('')
  const [phone,     setPhone]     = useState('')
  const [email,     setEmail]     = useState('')
  const [loading,   setLoading]   = useState(false)
  const [error,     setError]     = useState<string | null>(null)
  const [method,    setMethod]    = useState<'online' | 'cash_at_pickup'>('online')

  const weightNum = parseFloat(weight)
  const weightOk  = Number.isFinite(weightNum) && weightNum > 0 && weightNum <= 50

  const amount = useMemo(() => {
    if (!weightOk) return 0
    const raw = Math.round(ratePerKg * weightNum)
    return Math.max(raw, minCharge)
  }, [ratePerKg, minCharge, weightNum, weightOk])

  const minChargeHit = weightOk && Math.round(ratePerKg * weightNum) < minCharge

  const readyEstimate = useMemo(() => {
    const t = new Date(Date.now() + turnaroundHours * 3600_000)
    return formatDateTime(t)
  }, [turnaroundHours])

  const valid = weightOk
    && firstName.trim().length > 0
    && lastName.trim().length > 0
    && phone.trim().length >= 9

  async function pay() {
    if (!valid || loading) return
    setLoading(true); setError(null)
    try {
      const res = await fetch(`/api/public/${slug}/rp/${pointId}/visit`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          first_name:     firstName.trim(),
          last_name:      lastName.trim(),
          phone:          phone.trim(),
          email:          email.trim() || null,
          input:          { weight_kg: weightNum },
          payment_method: method,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Could not start payment.')
        return
      }
      window.location.href = data.authorization_url
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <VisitPriceCard
        label="Washing, by weight"
        price={ghs(ratePerKg)}
        unit="kg"
        facts={[`Minimum charge ${ghs(minCharge)}`, `Ready in about ${turnaroundHours} hours`]}
      />

      <VisitSection title="Your laundry" description="The attendant weighs it at the counter and tells you the weight.">
        <VisitField label="Weight" required>
          <div className="relative">
            <input
              type="number"
              inputMode="decimal"
              min={0.1}
              max={50}
              step={0.1}
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="e.g. 3.5"
              required
              className={`${visitInputCls} bd-num pr-14 text-[18px]`}
            />
            <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-[15px] text-bd-slate">kg</span>
          </div>
        </VisitField>

        {weightOk && (
          <dl className="mt-4 space-y-2 rounded-2xl bg-bd-lilac-50 p-4 text-[15px]">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="bd-num text-bd-slate">{weightNum.toFixed(1)} kg × {ghs(ratePerKg)}</dt>
              <dd className="bd-num text-bd-ink">{ghs(Math.round(ratePerKg * weightNum))}</dd>
            </div>
            {minChargeHit && (
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-bd-slate">Minimum charge applies</dt>
                <dd className="bd-num text-bd-ink">{ghs(minCharge)}</dd>
              </div>
            )}
            <div className="flex items-center gap-2 border-t border-bd-ink/10 pt-2 text-[14px] text-bd-slate">
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              Ready for pickup around {readyEstimate}
            </div>
          </dl>
        )}
      </VisitSection>

      <VisitorFields
        firstName={firstName} setFirstName={setFirstName}
        lastName={lastName} setLastName={setLastName}
        phone={phone} setPhone={setPhone}
        email={email} setEmail={setEmail}
        phoneHint="We'll text your pickup code here."
      />

      {error && <VisitError>{error}</VisitError>}

      <WalkinPaymentActions
        amount={amount}
        loading={loading}
        disabled={!valid}
        method={method}
        onMethodChange={setMethod}
        onSubmit={pay}
        cashLabel="Pay cash on pickup"
        blockedReason={weightOk ? visitorReason(firstName, lastName, phone) : 'Enter the weight to continue.'}
      />
    </div>
  )
}
