'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ExternalLink, MoreHorizontal, Undo2 } from 'lucide-react'
import { formatMoney } from '@/lib/format'
import { IconButton } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'

/**
 * Row "…" menu for a payment. Reverse uses the same request and the same
 * confirm as the booking page's ReversePaymentButton.
 */
export function PaymentRowMenu({
  bookingId, paymentId, amount, guestName, canReverse,
}: {
  bookingId: string
  paymentId: string
  amount: number // pesewas
  guestName: string
  canReverse: boolean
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
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton
          label={`More actions for ${guestName}’s ${formatMoney(amount)} payment`}
          icon={<MoreHorizontal />}
          variant="ghost"
          size="sm"
          loading={loading}
          className="relative z-10 max-md:size-11"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild icon={<ExternalLink />}>
          <Link href={`/bookings/${bookingId}`}>Open booking</Link>
        </DropdownMenuItem>
        {canReverse && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem icon={<Undo2 />} tone="danger" onSelect={() => { void reverse() }}>
              Reverse payment
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
