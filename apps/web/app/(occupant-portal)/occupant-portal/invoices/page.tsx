import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { FileText } from 'lucide-react'
import { PortalPageHeader } from '@/components/occupant-portal/page-header'
import { EmptyState } from '@/components/ui/feedback'

import { getOccupantSession } from '@/lib/auth/occupant-session'
import { getOccupantInvoices } from '@/lib/data/occupant-invoices'
import { InvoiceCard } from '@/components/occupant-portal/invoice-card'
import { calculateInvoiceFinancials } from '@/lib/data/booking-finance'

export const metadata: Metadata = { title: 'Invoices · My Portal' }

export default async function OccupantInvoicesPage() {
  const session = await getOccupantSession()
  if (!session) redirect('/login')

  const invoices = await getOccupantInvoices(session.occupantId, session.tenantId)

  return (
    <div>
      <PortalPageHeader title="Receipts and invoices" description="Official receipts for each of your bookings." />

      {invoices.length === 0 ? (
        <section className="rounded-xl border border-border bg-surface">
          <EmptyState
            icon={<FileText />}
            title="No invoices yet"
            description="Each booking gets an invoice. Yours will show here once you have one."
          />
        </section>
      ) : (
        <ul role="list" className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface">
          {invoices.map((inv: any) => {
            const room = Array.isArray(inv.room) ? inv.room[0] : inv.room
            const financials = calculateInvoiceFinancials(inv)
            return (
              <InvoiceCard
                key={inv.id}
                id={inv.id}
                invoiceNumber={inv.invoice_number ?? null}
                bookingRef={inv.booking_ref}
                status={inv.status}
                finalAmount={financials.invoiceTotal}
                paidAmount={financials.invoiceReceived}
                checkInDate={inv.check_in_date ?? null}
                checkOutDate={inv.check_out_date ?? null}
                room={room ? { room_number: room.room_number, block: room.block } : null}
                color={session.tenantColor}
              />
            )
          })}
        </ul>
      )}
    </div>
  )
}
