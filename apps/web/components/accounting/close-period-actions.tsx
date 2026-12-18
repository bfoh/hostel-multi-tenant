'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Lock, Unlock } from 'lucide-react'

import { formatDate } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'
import { RowMenu } from '@/components/accounting/row-menu'

export function ClosePeriodActions({
  year, month, status, primary = false,
}: {
  year: number
  month: number
  status: 'open' | 'closed'
  /** The page gives the primary look to the one month that should be closed next */
  primary?: boolean
}) {
  const router = useRouter()
  const confirm = useConfirm()
  const [busy, setBusy]   = useState(false)
  const [error, setError] = useState<string | null>(null)

  const label = formatDate(new Date(Date.UTC(year, month - 1, 1)), 'month')

  async function action(kind: 'close' | 'reopen') {
    const ok = await confirm(
      kind === 'close'
        ? {
            title: `Close ${label}?`,
            description: 'Revenue and expenses for the month move to retained earnings, and no more entries can be posted to it.',
            confirmLabel: `Close ${label}`,
          }
        : {
            title: `Reopen ${label}?`,
            description: 'The closing entry is removed and the month can be changed again. Usually only your accountant should do this.',
            confirmLabel: 'Reopen',
            tone: 'danger',
          },
    )
    if (!ok) return

    setBusy(true); setError(null)
    try {
      const res = await fetch(`/api/accounting/periods/${kind}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ year, month }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error ?? `Couldn’t ${kind} (${res.status})`); setBusy(false); return }
      toast.success(kind === 'close' ? `${label} closed` : `${label} reopened`)
      setBusy(false)
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : `Couldn’t ${kind}`)
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      {status === 'open' ? (
        <Button
          type="button"
          size="sm"
          variant={primary ? 'primary' : 'secondary'}
          onClick={() => action('close')}
          loading={busy}
          leadingIcon={<Lock />}
          aria-label={`Close ${label}`}
        >
          Close month
        </Button>
      ) : (
        // Reopening is rare and undoes a close, so it sits in the row's "…" menu
        <RowMenu
          label={`Actions for ${label}`}
          busy={busy}
          items={[{ label: 'Reopen month…', icon: <Unlock />, onSelect: () => action('reopen') }]}
        />
      )}
      {error && <p role="alert" className="max-w-[14rem] text-right text-xs text-danger">{error}</p>}
    </div>
  )
}
