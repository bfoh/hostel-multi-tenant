'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'

export function SettleSaleButton({ saleId, amountLabel }: { saleId: string; amountLabel: string }) {
  const router = useRouter()
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)

  async function settle() {
    const ok = await confirm({
      title: `Cash received for ${amountLabel}?`,
      description: 'This records the sale as paid and posts it to the books.',
      confirmLabel: 'Mark paid',
    })
    if (!ok) return
    setBusy(true)
    try {
      const res = await fetch(`/api/revenue-points/sales/${saleId}/settle`, { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error('Couldn’t mark it paid', data.error ?? `Failed (${res.status})`); setBusy(false); return }
      toast.success('Marked as paid', amountLabel)
      router.refresh()
    } catch (e) {
      toast.error('Couldn’t mark it paid', e instanceof Error ? e.message : undefined)
      setBusy(false)
    }
  }

  return (
    <Button size="sm" variant="secondary" className="max-md:h-11" leadingIcon={<CheckCircle2 />} loading={busy} onClick={settle}>
      Mark paid
    </Button>
  )
}
