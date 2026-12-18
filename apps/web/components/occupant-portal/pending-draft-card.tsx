'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Clock, Eye, Loader2 } from 'lucide-react'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { Money } from '@/components/ui/money'
import { formatDateTime } from '@/lib/format'

interface Props {
  pending: {
    id:           string
    amount:       number
    draft_number: string | null
    created_at:   string
  }
}

export function PendingDraftCard({ pending }: Props) {
  const router = useRouter()
  const [viewLoading,   setViewLoading]   = useState(false)
  const [cancelling,    setCancelling]    = useState(false)
  const confirm = useConfirm()
  const [error,         setError]         = useState<string | null>(null)

  async function viewDraft() {
    setViewLoading(true); setError(null)
    try {
      const res  = await fetch(`/api/occupant/bank-draft/${pending.id}/url`)
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.url) throw new Error(data?.error ?? 'Could not open file')
      window.open(data.url, '_blank', 'noopener,noreferrer')
    } catch (e: any) { setError(e.message) }
    finally { setViewLoading(false) }
  }

  async function cancel() {
    const ok = await confirm({
      title: 'Withdraw this deposit slip?',
      description: 'The property won’t check it. You can upload a new slip afterwards.',
      confirmLabel: 'Withdraw slip',
      cancelLabel: 'Keep it',
      tone: 'danger',
    })
    if (!ok) return
    setCancelling(true); setError(null)
    try {
      const res = await fetch(`/api/occupant/bank-draft/${pending.id}`, { method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        throw new Error(data?.error ?? 'Cancel failed')
      }
      router.refresh()
    } catch (e: any) {
      setError(e.message)
      setCancelling(false)
    }
  }

  return (
    <div className="px-4 py-4">
      <div className="flex items-start gap-3">
        <Clock className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold text-text-primary">Waiting to be checked</p>
          <p className="mt-0.5 text-[13px] text-text-secondary">
            <Money value={pending.amount} />
            {pending.draft_number ? ` · Slip ${pending.draft_number}` : ''} · sent {formatDateTime(pending.created_at)}
          </p>
          <p className="mt-1 text-[13px] text-text-tertiary">The property will confirm it once the money reaches their account.</p>
        </div>
      </div>

      {error && <p role="alert" className="mt-3 text-[13px] text-danger">{error}</p>}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={viewDraft}
          disabled={viewLoading}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border-strong bg-surface px-4 text-sm font-medium text-text-primary transition-colors hover:bg-surface-raised disabled:opacity-50"
        >
          {viewLoading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
          View slip
        </button>
        <button
          type="button"
          onClick={cancel}
          disabled={cancelling}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium text-danger transition-colors hover:bg-danger-subtle disabled:opacity-50"
        >
          {cancelling && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          Withdraw slip
        </button>
      </div>
    </div>
  )
}
