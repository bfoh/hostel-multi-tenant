'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Clock, Loader2 } from 'lucide-react'

export interface PendingChange {
  settlement_bank: string
  account_last4: string
  apply_after: string
}

/** "Sunday 20 December at 19:24", in Ghana time. */
function formatStart(iso: string) {
  const at = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'Africa/Accra' }).format(new Date(iso))
  return `${at({ weekday: 'long', day: 'numeric', month: 'long' })} at ${at({ hour: '2-digit', minute: '2-digit' })}`
}

/** A new account waiting out its 72 hours, with the owner's way to stop it. */
export function PendingChangeNotice({ pending, moves, until, cancelUrl, canEdit }: {
  pending: PendingChange
  /** What moves, starting the sentence: "Payouts move". */
  moves: string
  /** What stays true until then. */
  until: string
  /** Sends DELETE here to cancel. */
  cancelUrl: string
  canEdit: boolean
}) {
  const router = useRouter()
  const [cancelling, setCancelling] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function cancel() {
    setError(null)
    setCancelling(true)
    try {
      const res = await fetch(cancelUrl, { method: 'DELETE' })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(typeof json?.error === 'string' ? json.error : 'Could not cancel the change')
      router.refresh()
    } catch (e: any) {
      setError(e.message)
    } finally {
      setCancelling(false)
    }
  }

  return (
    <div className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/5 p-4">
      <Clock className="h-5 w-5 shrink-0 text-warning" />
      <div className="space-y-3 text-sm">
        <div>
          <p className="font-medium text-text-primary">
            {moves} to {pending.settlement_bank} •••• {pending.account_last4} on {formatStart(pending.apply_after)}
          </p>
          <p className="text-text-secondary">
            {until}
            {canEdit && ' If you didn’t ask for this, cancel it and change your password.'}
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={cancel}
            disabled={cancelling}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-text-primary hover:bg-surface-raised disabled:opacity-50"
          >
            {cancelling && <Loader2 className="h-4 w-4 animate-spin" />}
            Cancel this change
          </button>
        )}
        {error && <p className="text-danger">{error}</p>}
      </div>
    </div>
  )
}
