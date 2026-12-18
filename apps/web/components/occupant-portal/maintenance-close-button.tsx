'use client'

import { useState } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'
import { cn } from '@/lib/utils'

export function MaintenanceCloseButton({
  requestId, onClosed, className,
}: {
  requestId: string
  onClosed:  () => void
  className?: string
}) {
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)

  const close = async () => {
    const ok = await confirm({
      title: 'Mark this request as completed?',
      description: 'This closes the request. The property team can reopen it if the problem comes back.',
      confirmLabel: 'Mark as completed',
      cancelLabel: 'Not yet',
    })
    if (!ok) return
    setBusy(true)
    const res = await fetch(`/api/occupant/maintenance/${requestId}/close`, { method: 'POST' })
    setBusy(false)
    if (res.ok) {
      onClosed()
      toast.success('Request completed', 'Thanks for letting the team know.')
    } else {
      toast.error('Couldn’t close the request', 'Please try again in a moment.')
    }
  }

  return (
    <button
      type="button"
      onClick={close}
      disabled={busy}
      aria-busy={busy || undefined}
      className={cn('prop-ring inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-border bg-transparent px-4 text-sm font-medium text-text-secondary transition-colors duration-fast hover:border-border-strong hover:text-text-primary disabled:opacity-60', className)}
    >
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="size-4" aria-hidden="true" />}
      Mark as completed
    </button>
  )
}
