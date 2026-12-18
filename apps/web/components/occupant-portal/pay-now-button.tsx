'use client'

import { useState } from 'react'
import { Loader2, Clock } from 'lucide-react'
import { formatMoney } from '@/lib/format'

interface Props {
  bookingId: string
  balance:   number
  /** Kept for callers; the colour now comes from <PropertyTheme>. */
  color?:    string
  /** The guest just came back with a payment still waiting for approval (?pay=pending). */
  waiting?:  boolean
}

export function PayNowButton({ bookingId, balance, waiting = false }: Props) {
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState('')
  const [held,    setHeld]    = useState(waiting)

  async function pay() {
    setLoading(true)
    setError('')
    try {
      const res  = await fetch('/api/occupant/pay', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ booking_id: bookingId, amount: balance }),
      })
      const data = await res.json()
      if (res.status === 409 && data.earlier) {
        // The last payment is still waiting (or went through): don't start another.
        setHeld(data.earlier !== 'unknown')
        setError(data.error)
        setLoading(false)
        return
      }
      if (!res.ok) throw new Error(data.error ?? 'Failed to initiate payment')
      window.location.href = data.authorization_url
    } catch (e: any) {
      setError(e.message)
      setLoading(false)
    }
  }

  if (held) {
    // Paying again while the prompt is open would charge the guest twice.
    return (
      <div className="space-y-2" role="status">
        <div className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-border-strong bg-surface text-[15px] font-semibold text-text-secondary">
          <Clock className="size-4" aria-hidden="true" /> Waiting for approval
        </div>
        <p className="text-center text-[13px] text-text-secondary">
          {error || 'Approve the prompt on your phone. Your payment shows here once it goes through.'}
        </p>
        <p className="text-center">
          <button
            type="button"
            onClick={() => window.location.assign('/occupant-portal/payments')}
            className="prop-ring inline-flex min-h-11 items-center rounded px-3 text-[13px] font-medium text-prop-text underline-offset-4 hover:underline"
          >
            Check again
          </button>
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={pay}
        disabled={loading}
        aria-busy={loading || undefined}
        className="prop-btn prop-ring w-full"
      >
        {loading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
        <span>{loading ? 'Opening secure checkout…' : <>Pay <span className="num">{formatMoney(balance)}</span> now</>}</span>
      </button>
      <p className="text-center text-xs text-text-tertiary">You’ll finish on a secure Paystack page</p>
      {error && <p role="alert" className="text-center text-[13px] text-danger">{error}</p>}
    </div>
  )
}
