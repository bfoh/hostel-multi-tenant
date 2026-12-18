'use client'

import { useState } from 'react'
import { Loader2, CreditCard, ArrowRight, Clock } from 'lucide-react'

interface Props {
  bookingId: string
  balance:   number
  color:     string
  /** The guest just came back with a payment still waiting for approval. */
  waiting?:  boolean
}

function ghs(pesewas: number) {
  return new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS' }).format(pesewas / 100)
}

export function PayNowButton({ bookingId, balance, color, waiting = false }: Props) {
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
    return (
      <div className="space-y-2" role="status">
        <div className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/15 py-2.5 text-sm font-bold text-white">
          <Clock className="h-4 w-4" aria-hidden="true" />
          Waiting for approval
        </div>
        <p className="text-center text-xs text-white/80">
          {error || 'Approve the prompt on your phone. Your payment shows here once it goes through.'}
        </p>
        <button
          type="button"
          onClick={() => window.location.assign('/occupant-portal/payments')}
          className="mx-auto block min-h-11 px-3 text-xs font-semibold text-white underline underline-offset-4"
        >
          Check again
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {error && <p className="text-xs text-red-200 text-center">{error}</p>}
      <button
        onClick={pay}
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-white py-2.5 text-sm font-bold transition-opacity hover:opacity-90 disabled:opacity-60"
        style={{ color }}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <>
            <CreditCard className="h-4 w-4" />
            Pay {ghs(balance)} now
            <ArrowRight className="h-4 w-4" />
          </>
        )}
      </button>
    </div>
  )
}
