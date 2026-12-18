'use client'

import { useState } from 'react'
import { formatMoney } from '@/lib/format'
import { WalkinPaymentActions } from './payment-actions'
import { VisitPriceCard, VisitorFields, VisitError, visitorReason } from './visit-ui'

interface Props {
  slug:        string
  pointId:     string
  /** Shown in the page header by the page itself. */
  pointName:   string
  dayPassPrice: number       // pesewas
  includes:    string[]
}

const ghs = (p: number) => formatMoney(p)

export function GymFlow({
  slug, pointId, dayPassPrice, includes,
}: Props) {
  const [firstName, setFirstName] = useState('')
  const [lastName,  setLastName]  = useState('')
  const [phone,     setPhone]     = useState('')
  const [email,     setEmail]     = useState('')
  const [loading,   setLoading]   = useState(false)
  const [error,     setError]     = useState<string | null>(null)
  const [method,    setMethod]    = useState<'online' | 'cash_at_pickup'>('online')

  const valid = firstName.trim().length > 0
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
          input:          {},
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
        label="Day pass"
        price={ghs(dayPassPrice)}
        facts={['Valid for 24 hours after you pay', ...(includes ?? [])]}
      />

      <VisitorFields
        firstName={firstName} setFirstName={setFirstName}
        lastName={lastName} setLastName={setLastName}
        phone={phone} setPhone={setPhone}
        email={email} setEmail={setEmail}
        phoneHint="We'll text your entry code to this number."
      />

      {error && <VisitError>{error}</VisitError>}

      <WalkinPaymentActions
        amount={dayPassPrice}
        loading={loading}
        disabled={!valid}
        method={method}
        onMethodChange={setMethod}
        onSubmit={pay}
        cashLabel="Pay cash on entry"
        blockedReason={visitorReason(firstName, lastName, phone)}
      />
    </div>
  )
}
