import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { formatDate, formatDateRange } from '@/lib/format'

interface RoomLite { room_number: string | null; block: string | null }

interface Props {
  id:             string
  invoiceNumber:  string | null
  bookingRef:     string
  status:         string
  finalAmount:    number   // pesewas
  paidAmount:     number   // pesewas
  checkInDate:    string | null
  checkOutDate:   string | null
  room:           RoomLite | null
  /** Kept for callers; the colour now comes from <PropertyTheme>. */
  color?:         string
}

function deriveStatus(status: string, final: number, paid: number): 'cancelled' | 'paid' | 'partial' | 'unpaid' {
  if (status === 'cancelled')  return 'cancelled'
  if (paid >= final)           return 'paid'
  if (paid > 0)                return 'partial'
  return 'unpaid'
}

/** One row in the receipts list. Render inside a <ul role="list">. */
export function InvoiceCard({
  id, invoiceNumber, bookingRef, status, finalAmount, paidAmount,
  checkInDate, checkOutDate, room,
}: Props) {
  const key = deriveStatus(status, finalAmount, paidAmount)
  const left = Math.max(0, finalAmount - paidAmount)
  const heading = invoiceNumber ? `Invoice ${invoiceNumber}` : `Booking ${bookingRef}`
  const roomLabel = `Room ${room?.room_number ?? '—'}${room?.block && !String(room?.room_number ?? '').startsWith(room.block) ? ` · Block ${room.block}` : ''}`
  const dates = checkInDate
    ? (checkOutDate ? formatDateRange(checkInDate, checkOutDate) : `From ${formatDate(checkInDate)}`)
    : null

  return (
    <li>
      <Link
        href={`/occupant-portal/invoices/${id}`}
        className="flex min-h-[72px] items-center gap-3 px-4 py-3 transition-colors duration-fast hover:bg-surface-raised active:bg-surface-sunken focus-visible:outline-offset-[-2px]"
      >
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-3">
            <span className="min-w-0 text-[15px] font-medium leading-5 text-text-primary">
              {roomLabel}
              <span className="font-normal text-text-tertiary"> · {heading.replace(/^(Invoice|Booking) /, '')}</span>
            </span>
            <StatusBadge status={key} label={key === 'unpaid' ? 'Not paid' : undefined} className="shrink-0" />
          </span>
          <span className="mt-0.5 block text-[13px] leading-[18px] text-text-secondary">
            {left > 0 && key !== 'cancelled'
              ? <><span className="font-medium text-text-primary"><Money value={left} /> left to pay</span> · <Money value={finalAmount} /> total</>
              : <>Total <Money value={finalAmount} /></>}
          </span>
          {dates && <span className="block text-[13px] leading-[18px] text-text-tertiary">{dates}</span>}
        </span>
        <ChevronRight className="size-4 shrink-0 text-text-placeholder" aria-hidden="true" />
      </Link>
    </li>
  )
}
