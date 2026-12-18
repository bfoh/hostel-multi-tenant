'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Play } from 'lucide-react'

import { formatDate, formatMoney } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'

export function FxRevalRunButton({
  asOf,
  alreadyPosted,
  missingRates,
  hasRows,
  netAdjustment,
}: {
  asOf:           string
  alreadyPosted:  boolean
  missingRates:   string[]
  hasRows:        boolean
  netAdjustment:  number
}) {
  const router = useRouter()
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const disabled = alreadyPosted || missingRates.length > 0 || !hasRows || netAdjustment === 0
  const reason = alreadyPosted
    ? 'Already posted for this date'
    : missingRates.length > 0
    ? 'Add the missing rates first'
    : !hasRows
    ? 'No open foreign-currency bills'
    : netAdjustment === 0
    ? 'Nothing to adjust'
    : null

  async function run() {
    const ok = await confirm({
      title: `Post the revaluation for ${formatDate(asOf)}?`,
      description: `This adds a journal entry for ${formatMoney(netAdjustment, { sign: 'always' })}. Journal entries can’t be edited afterwards.`,
      confirmLabel: 'Post revaluation',
    })
    if (!ok) return
    setBusy(true); setError(null)
    try {
      const res = await fetch('/api/accounting/fx/revalue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ as_of_date: asOf }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error ?? `Couldn’t post (${res.status})`); setBusy(false); return }
      toast.success('Revaluation posted')
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t post')
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-1 sm:items-end">
      <Button type="button" onClick={run} loading={busy} disabled={disabled} leadingIcon={<Play />}>
        Post revaluation
      </Button>
      {disabled && reason && <p className="text-[13px] text-text-tertiary">{reason}</p>}
      {error && <p role="alert" className="max-w-xs text-[13px] text-danger sm:text-right">{error}</p>}
    </div>
  )
}
