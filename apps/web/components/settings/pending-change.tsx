'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Clock } from 'lucide-react'
import { Alert } from '@/components/ui/feedback'
import { Button } from '@/components/ui/button'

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
    <Alert
      tone="warning"
      icon={<Clock />}
      title={<>{moves} to {pending.settlement_bank} •••• {pending.account_last4} on {formatStart(pending.apply_after)}</>}
      action={canEdit ? (
        <Button type="button" variant="secondary" size="sm" loading={cancelling} onClick={cancel}>
          Cancel this change
        </Button>
      ) : undefined}
    >
      {until}
      {canEdit && ' If you didn’t ask for this, cancel it and change your password.'}
      {error && <span role="alert" className="mt-1 block text-danger">{error}</span>}
    </Alert>
  )
}
