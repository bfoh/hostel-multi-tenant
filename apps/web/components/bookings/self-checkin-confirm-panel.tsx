'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Textarea } from '@/components/ui/input'
import { toast } from '@/components/ui/toaster'

interface Props {
  bookingId: string
  bookingRef: string
}

type State = 'idle' | 'confirming' | 'rejecting' | 'reject-prompt'

export function SelfCheckinConfirmPanel({ bookingId, bookingRef }: Props) {
  const router = useRouter()
  const [state, setState] = useState<State>('idle')
  const [reason, setReason] = useState('')

  async function send(action: 'confirm' | 'reject', reasonText?: string) {
    setState(action === 'confirm' ? 'confirming' : 'rejecting')
    try {
      const res = await fetch(`/api/bookings/${bookingId}/confirm-self-checkin`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action, reason: reasonText ?? undefined }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(action === 'confirm' ? 'Couldn’t confirm' : 'Couldn’t reject', typeof json.error === 'string' ? json.error : 'Failed')
        setState('idle')
        return
      }
      toast.success(action === 'confirm' ? `${bookingRef} confirmed` : `${bookingRef} rejected`)
      router.refresh()
    } catch {
      toast.error('Network error', 'Check your connection and try again.')
      setState('idle')
    }
  }

  const busy = state === 'confirming' || state === 'rejecting'

  return (
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
      <Button variant="danger-ghost" leadingIcon={<X />} onClick={() => setState('reject-prompt')} disabled={busy}>
        Reject
      </Button>
      <Button leadingIcon={<Check />} onClick={() => send('confirm')} loading={state === 'confirming'} disabled={busy}>
        Confirm booking
      </Button>

      <Dialog
        open={state === 'reject-prompt' || state === 'rejecting'}
        onOpenChange={(o) => {
          if (!o && state !== 'rejecting') {
            setState('idle')
            setReason('')
          }
        }}
      >
        <DialogContent size="sm" title={`Reject ${bookingRef}?`} description="The guest’s self check-in is declined. Tell them why so they can fix it.">
          <Field label="Reason" optional>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="ID mismatch, room unavailable…"
              autoFocus
            />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={() => { setState('idle'); setReason('') }} disabled={state === 'rejecting'}>
              Keep it
            </Button>
            <Button variant="danger" loading={state === 'rejecting'} onClick={() => send('reject', reason.trim() || undefined)}>
              Reject check-in
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
