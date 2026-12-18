'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { formatMoney } from '@/lib/format'

interface Props {
  bookingId: string
  balance:   number
  /** Kept for callers; the colour now comes from <PropertyTheme>. */
  color?:    string
}

export function PayNowButton({ bookingId, balance }: Props) {
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState('')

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
      if (!res.ok) throw new Error(data.error ?? 'Failed to initiate payment')
      window.location.href = data.authorization_url
    } catch (e: any) {
      setError(e.message)
      setLoading(false)
    }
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
