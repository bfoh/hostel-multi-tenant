'use client'

import { useState } from 'react'
import { Bell, Check } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'
import { formatMoney } from '@/lib/format'

/** Sends an SMS payment reminder. Same API call as before. */
export function SendReminderButton({
  occupantId,
  bookingId,
  balance,
  compact,
}: {
  occupantId?: string
  bookingId?:  string
  balance:     number
  compact?:    boolean
}) {
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  async function send() {
    const ok = await confirm({
      title: 'Send a payment reminder?',
      description: `The guest gets a text message about the ${formatMoney(balance)} they still owe.`,
      confirmLabel: 'Send reminder',
    })
    if (!ok) return
    setBusy(true)
    try {
      const res = await fetch('/api/accounting/ar/remind', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(bookingId  ? { booking_id:  bookingId  } : {}),
          ...(occupantId ? { occupant_id: occupantId } : {}),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error('Couldn’t send the reminder', data.error ?? `Failed (${res.status})`); return }
      setSent(true)
      toast.success('Reminder sent')
    } catch (e) {
      toast.error('Couldn’t send the reminder', e instanceof Error ? e.message : undefined)
    } finally {
      setBusy(false)
    }
  }

  if (sent) {
    return (
      <span className="inline-flex h-8 items-center gap-1 text-[13px] font-medium text-success">
        <Check className="size-4" aria-hidden="true" />
        Sent
      </span>
    )
  }

  return (
    <Button variant="secondary" size={compact ? 'sm' : 'md'} leadingIcon={<Bell />} onClick={send} loading={busy}>
      Remind
    </Button>
  )
}
