'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CountBadge } from '@/components/ui/badge'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'

const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

/** Runs every template that is due. Same API call as before. */
export function RecurringGenerateButton({ dueCount }: { dueCount: number }) {
  const router = useRouter()
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)

  async function run() {
    if (dueCount === 0) { toast.info('Nothing is due yet', 'Templates run on their next date.'); return }
    const ok = await confirm({
      title: `Create ${n(dueCount, 'due entry', 'due entries')} now?`,
      description: 'Bills are created as drafts for you to approve. Journal entries are posted straight away. Each template then moves to its next date.',
      confirmLabel: 'Create entries',
    })
    if (!ok) return
    setBusy(true)
    try {
      const res = await fetch('/api/accounting/recurring/generate', { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error('Couldn’t create the entries', data.error ?? `Failed (${res.status})`); setBusy(false); return }
      const summary = `${n(data.billsGenerated, 'bill', 'bills')} and ${n(data.journalsGenerated, 'journal entry', 'journal entries')} created.`
      if (data.errors?.length) toast.warning(summary, `${data.errors.length} could not be created.`)
      else toast.success(summary)
      router.refresh()
    } catch (e) {
      toast.error('Couldn’t create the entries', e instanceof Error ? e.message : undefined)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button
      variant={dueCount > 0 ? 'primary' : 'secondary'}
      leadingIcon={<RefreshCw />}
      onClick={run}
      loading={busy}
    >
      Run due templates
      {dueCount > 0 && <CountBadge count={dueCount} className="bg-white/20 text-brand-fg" />}
    </Button>
  )
}
