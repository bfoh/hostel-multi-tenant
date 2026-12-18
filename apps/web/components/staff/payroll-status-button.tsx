'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'

const TRANSITIONS: Record<string, { next: string; label: string; confirm: string; body: string; done: string }> = {
  draft: {
    next: 'approved',
    label: 'Approve payroll',
    confirm: 'Approve this payroll?',
    body: 'The figures are locked in and payslips are ready to share. You can mark it paid once the money has gone out.',
    done: 'Payroll approved',
  },
  approved: {
    next: 'paid',
    label: 'Mark as paid',
    confirm: 'Mark this payroll as paid?',
    body: 'Only do this once staff have been paid. The salary entry is posted to your books.',
    done: 'Payroll marked as paid',
  },
}

export function PayrollStatusButton({
  runId,
  currentStatus,
  block,
}: {
  runId: string
  currentStatus: string
  block?: boolean
}) {
  const router   = useRouter()
  const confirm  = useConfirm()
  const [loading, setLoading] = useState(false)
  const transition = TRANSITIONS[currentStatus]

  if (!transition) {
    return (
      <span className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-success">
        <CheckCircle2 className="size-4" aria-hidden="true" /> Paid
      </span>
    )
  }

  async function advance() {
    const ok = await confirm({ title: transition.confirm, description: transition.body, confirmLabel: transition.label })
    if (!ok) return
    setLoading(true)
    const res = await fetch(`/api/payroll/${runId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: transition.next }),
    })
    if (res.ok) {
      toast.success(transition.done)
      router.refresh()
    } else {
      const data = await res.json().catch(() => ({}))
      toast.error('Could not update payroll', typeof data.error === 'string' ? data.error : undefined)
    }
    setLoading(false)
  }

  return (
    <Button onClick={advance} loading={loading} block={block}>
      {transition.label}
    </Button>
  )
}
