'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Undo2 } from 'lucide-react'
import { formatMoney } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'

export function ReversePaymentButton({
  bookingId, paymentId, amount,
}: {
  bookingId: string
  paymentId: string
  amount: number // pesewas
}) {
  const router = useRouter()
  const confirm = useConfirm()
  const [loading, setLoading] = useState(false)

  async function reverse() {
    const ok = await confirm({
      title: `Reverse this ${formatMoney(amount)} payment?`,
      description: 'This reduces the booking’s recorded paid amount and can’t be undone.',
      confirmLabel: 'Reverse payment',
      cancelLabel: 'Keep payment',
      tone: 'danger',
    })
    if (!ok) return
    setLoading(true)
    try {
      const res = await fetch(`/api/bookings/${bookingId}/payments/${paymentId}`, { method: 'PATCH' })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        toast.error('Couldn’t reverse the payment', typeof d.error === 'string' ? d.error : 'Failed to reverse payment')
        return
      }
      toast.success('Payment reversed')
      router.refresh()
    } catch {
      toast.error('Couldn’t reverse the payment', 'Network error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button
      variant="ghost"
      size="xs"
      onClick={reverse}
      loading={loading}
      leadingIcon={<Undo2 aria-hidden="true" />}
      className="hover:text-danger max-sm:size-11 max-sm:gap-0 max-sm:px-0"
      title="Reverse this payment"
      aria-label="Reverse this payment"
    >
      <span className="max-sm:sr-only">Reverse</span>
    </Button>
  )
}
