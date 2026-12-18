'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeftRight,
  Ban,
  CheckCircle2,
  LogIn,
  LogOut,
  MoreHorizontal,
  ScrollText,
  UserX,
} from 'lucide-react'
import { formatMoney } from '@/lib/format'
import { getStatus } from '@/lib/status'
import { Button, IconButton } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogClose } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Field } from '@/components/ui/field'
import { Textarea } from '@/components/ui/input'
import { Alert } from '@/components/ui/feedback'
import { toast } from '@/components/ui/toaster'
import { RecordPaymentDialog } from './record-payment-form'
import { RoomTransferButton, TRANSFERABLE_STATUSES } from './room-transfer-button'
import { openInvoicePdf, InvoicePdfButton } from './invoice-pdf-button'
import { openLeasePdf } from './lease-pdf-button'

type Transition = { label: string; next: string; icon: React.ReactNode }

const TRANSITIONS: Record<string, Transition[]> = {
  pending_payment: [
    { label: 'Confirm booking', next: 'confirmed', icon: <CheckCircle2 aria-hidden="true" /> },
    { label: 'Mark as no-show', next: 'no_show', icon: <UserX aria-hidden="true" /> },
    { label: 'Cancel booking', next: 'cancelled', icon: <Ban aria-hidden="true" /> },
  ],
  confirmed: [
    { label: 'Check in', next: 'checked_in', icon: <LogIn aria-hidden="true" /> },
    { label: 'Cancel booking', next: 'cancelled', icon: <Ban aria-hidden="true" /> },
  ],
  checked_in: [
    { label: 'Check out', next: 'checked_out', icon: <LogOut aria-hidden="true" /> },
  ],
}

const DESTRUCTIVE = new Set(['cancelled', 'no_show'])

interface Props {
  bookingId: string
  status: string
  paymentStatus: string
  paidAmount: number
  canCancel: boolean
  /** Room the booking is in now (for "Transfer room") */
  currentRoomId?: string
  /** Balance still owed, in pesewas. > 0 shows "Record payment". */
  balance?: number
  paystackEnabled?: boolean
  /** header: full toolbar (≥640px) · bar: phone bottom bar */
  placement?: 'header' | 'bar'
}

/**
 * The booking's actions: one contextual primary (Record payment / Confirm /
 * Check in / Check out), the invoice, and an overflow menu for the lease,
 * transfer, no-show and cancel. Same endpoints as before.
 */
export function BookingActions({
  bookingId,
  status,
  paymentStatus,
  paidAmount,
  canCancel,
  currentRoomId = '',
  balance = 0,
  paystackEnabled = false,
  placement = 'header',
}: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState<string | null>(null)
  const [showCancel, setShowCancel] = useState(false)
  const [showTransfer, setShowTransfer] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const actions = (TRANSITIONS[status] ?? []).filter(
    (action) => action.next !== 'cancelled' || canCancel
  )
  const forward = actions.find((a) => !DESTRUCTIVE.has(a.next))
  const destructive = actions.filter((a) => DESTRUCTIVE.has(a.next))
  const canPay = balance > 0 && status !== 'cancelled'
  // An unpaid booking's next job is taking money; confirming comes after.
  const paymentFirst = canPay && status === 'pending_payment'
  const canTransfer = !!currentRoomId && TRANSFERABLE_STATUSES.includes(status)

  async function transition(nextStatus: string) {
    if (nextStatus === 'cancelled') {
      setError(null)
      setShowCancel(true)
      return
    }

    setLoading(nextStatus)
    try {
      const res = await fetch(`/api/bookings/${bookingId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      })
      if (res.ok) {
        toast.success(`Booking ${getStatus(nextStatus).label.toLowerCase()}`)
        router.refresh()
      } else {
        const d = await res.json().catch(() => null)
        toast.error('Couldn’t update the booking', typeof d?.error === 'string' ? d.error : undefined)
      }
    } catch {
      toast.error('Couldn’t update the booking', 'Network error. Please try again.')
    } finally {
      setLoading(null)
    }
  }

  async function cancelBooking() {
    const cleanReason = reason.trim()
    if (cleanReason.length < 3) {
      setError('Please provide a cancellation reason.')
      return
    }

    setLoading('cancelled')
    setError(null)
    try {
      const res = await fetch(`/api/bookings/${bookingId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: cleanReason, expectedStatus: status }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setError(data?.error ?? 'Cancellation failed')
        return
      }
      setShowCancel(false)
      toast.success('Booking cancelled')
      router.refresh()
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(null)
    }
  }

  async function openDoc(kind: 'invoice' | 'lease') {
    try {
      await (kind === 'invoice' ? openInvoicePdf(bookingId) : openLeasePdf(bookingId))
    } catch {
      toast.error(`Couldn’t open the ${kind}`, 'Try again in a moment.')
    }
  }

  const isBar = placement === 'bar'

  const forwardButton = forward ? (
    <Button
      key="forward"
      variant={paymentFirst ? 'secondary' : 'primary'}
      loading={loading === forward.next}
      disabled={loading !== null && loading !== forward.next}
      onClick={() => transition(forward.next)}
      leadingIcon={forward.icon}
    >
      {forward.label}
    </Button>
  ) : null

  const payButton = canPay ? (
    <RecordPaymentDialog
      key="pay"
      bookingId={bookingId}
      balance={balance}
      paystackEnabled={paystackEnabled}
      variant={paymentFirst || !forward ? 'primary' : 'secondary'}
    />
  ) : null

  const menu = (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <IconButton
          label="More actions"
          icon={<MoreHorizontal aria-hidden="true" />}
          variant="secondary"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[13rem]">
        <DropdownMenuItem icon={<ScrollText aria-hidden="true" />} onSelect={() => openDoc('lease')}>
          Lease PDF
        </DropdownMenuItem>
        {canTransfer && (
          <DropdownMenuItem icon={<ArrowLeftRight aria-hidden="true" />} onSelect={() => setShowTransfer(true)}>
            Transfer room
          </DropdownMenuItem>
        )}
        {destructive.length > 0 && <DropdownMenuSeparator />}
        {destructive.map((a) => (
          <DropdownMenuItem
            key={a.next}
            icon={a.icon}
            tone="danger"
            disabled={loading !== null}
            onSelect={() => transition(a.next)}
          >
            {a.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  // Header: documents + menu always; the decision buttons move to the
  // phone bottom bar below 640px. Bar: at most two buttons, primary last.
  const headerButtons = paymentFirst
    ? [forwardButton, payButton]
    : [forward ? null : payButton, forwardButton]
  const barButtons = paymentFirst ? [forwardButton, payButton] : [forwardButton ?? payButton]

  if (isBar && !barButtons.some(Boolean)) return null

  const formattedPaid = formatMoney(paidAmount)

  return (
    <>
      {isBar ? (
        barButtons
      ) : (
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <InvoicePdfButton bookingId={bookingId} />
          {menu}
          <div className="hidden sm:contents">{headerButtons}</div>
        </div>
      )}

      {canTransfer && (
        <RoomTransferButton
          bookingId={bookingId}
          currentRoomId={currentRoomId}
          bookingStatus={status}
          open={showTransfer}
          onOpenChange={setShowTransfer}
          hideTrigger
        />
      )}

      <Dialog open={showCancel} onOpenChange={(o) => { if (loading !== 'cancelled') setShowCancel(o) }}>
        <DialogContent
          title="Cancel this booking?"
          description="This frees the room and can’t be undone."
        >
          <div className="space-y-4">
            {paidAmount > 0 && (
              <Alert tone="warning">
                {formattedPaid} is recorded on this booking ({getStatus(paymentStatus).label.toLowerCase()}).
                Cancelling doesn’t refund it automatically.
              </Alert>
            )}
            <Field
              label="Reason"
              error={error ?? undefined}
              help={!error ? `${reason.length}/500` : undefined}
            >
              <Textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={500}
                rows={4}
                autoFocus
                placeholder="Why is this booking being cancelled?"
              />
            </Field>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary" disabled={loading === 'cancelled'}>Keep booking</Button>
            </DialogClose>
            <Button
              variant="danger"
              onClick={cancelBooking}
              loading={loading === 'cancelled'}
              disabled={reason.trim().length < 3}
            >
              Cancel booking
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
