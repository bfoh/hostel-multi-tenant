import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { Download } from 'lucide-react'

import { getOccupantSession } from '@/lib/auth/occupant-session'
import { getOccupantInvoiceById } from '@/lib/data/occupant-invoices'
import { calculateInvoiceFinancials } from '@/lib/data/booking-finance'
import { PortalPageHeader } from '@/components/occupant-portal/page-header'
import { paymentMethodLabel } from '@/components/occupant-portal/page-header'
import { StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { formatDate, formatDateRange } from '@/lib/format'
import { cn } from '@/lib/utils'
import { DocumentLink } from '@/components/documents/document-link'
import { signedDocumentPath } from '@/lib/documents/link'

export const metadata: Metadata = { title: 'Invoice · My Portal' }

export default async function OccupantInvoiceDetailPage({
  params,
}: { params: Promise<{ id: string }> }) {
  const session = await getOccupantSession()
  if (!session) redirect('/login')

  const { id } = await params
  const inv    = await getOccupantInvoiceById(id, session.occupantId, session.tenantId)
  if (!inv) notFound()

  const room = Array.isArray(inv.room) ? inv.room[0] : inv.room
  const cat  = room?.category ? (Array.isArray(room.category) ? room.category[0] : room.category) : null
  const occupant = Array.isArray(inv.occupant) ? inv.occupant[0] : inv.occupant

  const payments     = (inv.booking_payments ?? []).filter((p: any) => p.status === 'success')
  const charges      = Array.isArray(inv.booking_charges) ? inv.booking_charges : []
  const financials   = calculateInvoiceFinancials(inv)
  const subtotal     = inv.total_amount ?? inv.final_amount
  const taxAmount    = ((inv as any).vat_amount ?? 0) + ((inv as any).nhil_amount ?? 0) + ((inv as any).getfund_amount ?? 0)
  const total        = financials.invoiceTotal
  const balance      = financials.outstanding
  const heading      = (inv as any).invoice_number ?? inv.booking_ref
  const isCancelled  = inv.status === 'cancelled'

  const payState = isCancelled ? 'cancelled' : balance <= 0 ? 'paid' : financials.invoiceReceived > 0 ? 'partial' : 'unpaid'
  const residentName = `${occupant?.first_name ?? ''} ${occupant?.last_name ?? ''}`.trim() || '—'

  return (
    <div className="space-y-4">
      <PortalPageHeader
        back={{ href: '/occupant-portal/invoices', label: 'Receipts and invoices' }}
        title={heading}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            Issued {formatDate(inv.created_at)}
            <StatusBadge status={payState} label={payState === 'unpaid' ? 'Not paid' : undefined} />
          </span>
        }
        className="mb-1"
      />

      {/* ── Summary ──────────────────────────────────────────── */}
      <section aria-label="Invoice details" className="rounded-xl border border-border bg-surface px-4 py-4">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          <Pair label="Resident" value={residentName} />
          <Pair label="Booking"  value={inv.booking_ref} />
          <Pair label="Room"     value={room?.room_number ? `${room.room_number}${room.block && !String(room.room_number).startsWith(room.block) ? ` · Block ${room.block}` : ''}` : '—'} />
          {cat?.name && <Pair label="Room type" value={cat.name} />}
          <Pair label="Stay" value={inv.check_in_date ? formatDateRange(inv.check_in_date, inv.check_out_date ?? inv.check_in_date) : '—'} wide={!inv.semester} />
          {inv.semester && <Pair label="Semester" value={inv.semester} />}
        </dl>
      </section>

      {/* ── Charges ──────────────────────────────────────────── */}
      <section aria-labelledby="charges-h" className="overflow-hidden rounded-xl border border-border bg-surface">
        <h2 id="charges-h" className="px-4 pb-1 pt-4 font-sans text-[13px] font-semibold text-text-secondary">Charges</h2>
        <div className="px-4 pb-3">
          <Row label={cat?.name ? `${cat.name} accommodation` : 'Accommodation'} value={<Money value={subtotal} />} />
          {(inv as any).discount_amount > 0 && (
            <Row
              label={`Discount${(inv as any).discount_reason ? `: ${(inv as any).discount_reason}` : ''}`}
              value={<Money value={-(inv as any).discount_amount} tone="positive" />}
            />
          )}
          {(inv as any).vat_amount > 0      && <Row label="VAT (15%)"      value={<Money value={(inv as any).vat_amount} />} />}
          {(inv as any).nhil_amount > 0     && <Row label="NHIL (2.5%)"    value={<Money value={(inv as any).nhil_amount} />} />}
          {(inv as any).getfund_amount > 0  && <Row label="GETFund (2.5%)" value={<Money value={(inv as any).getfund_amount} />} />}
          {charges.map((charge: any) => (
            <Row
              key={charge.id}
              label={keepTogether(charge.description)}
              value={<Money value={charge.amount} />}
            />
          ))}
          {taxAmount > 0 && (
            <p className="pt-2 text-right text-[13px] text-text-tertiary">Includes <Money value={taxAmount} /> in taxes</p>
          )}
        </div>
        <div className="border-t border-border bg-surface-raised px-4 py-3">
          <Row label="Total" value={<Money value={total} />} strong compact />
        </div>
      </section>

      {/* ── Payments ─────────────────────────────────────────── */}
      <section aria-labelledby="payments-h" className="overflow-hidden rounded-xl border border-border bg-surface">
        <h2 id="payments-h" className="px-4 pb-1 pt-4 font-sans text-[13px] font-semibold text-text-secondary">Payments received</h2>
        <div className="px-4 pb-3">
          {payments.length === 0 && financials.chargesReceived <= 0 ? (
            <p className="py-3 text-sm text-text-tertiary">No payments yet.</p>
          ) : (<>
            {payments.map((p: any) => (
              <Row
                key={p.id}
                label={paymentMethodLabel(p.method)}
                sub={p.paid_at ? formatDate(p.paid_at) : undefined}
                value={<Money value={p.amount} />}
              />
            ))}
            {financials.chargesReceived > 0 && (
              <Row
                label="Extras, paid at the property"
                sub={charges.filter((c: any) => c.paid).map((c: any) => keepTogether(c.description)).join(', ')}
                value={<Money value={financials.chargesReceived} />}
              />
            )}
          </>)}
        </div>
        <div className="space-y-1 border-t border-border bg-surface-raised px-4 py-3">
          <Row label="Paid" value={<Money value={financials.invoiceReceived} />} compact />
          <Row
            label={balance > 0 ? 'Balance due' : 'Balance'}
            value={<Money value={balance} className={balance > 0 ? 'text-danger' : undefined} />}
            strong
            compact
          />
        </div>
      </section>

      <DocumentLink
        href={await signedDocumentPath(`/api/occupant/invoices/${inv.id}/pdf`, session.tenantId, { occupantId: session.occupantId })}
        className="prop-btn prop-ring w-full sm:w-auto"
      >
        <Download className="size-4" aria-hidden="true" /> Download PDF
      </DocumentLink>
    </div>
  )
}

function Pair({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={cn('min-w-0', wide && 'col-span-2')}>
      <dt className="text-[13px] text-text-tertiary">{label}</dt>
      <dd className="mt-0.5 break-words text-[15px] font-medium text-text-primary">{value}</dd>
    </div>
  )
}

function Row({ label, sub, value, strong, compact }: { label: string; sub?: string; value: React.ReactNode; strong?: boolean; compact?: boolean }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-4', compact ? 'py-0.5' : 'border-b border-border-muted py-2.5 last:border-b-0')}>
      <span className="min-w-0">
        <span className={cn('block text-[15px]', strong ? 'font-semibold text-text-primary' : 'text-text-primary')}>{label}</span>
        {sub && <span className="block text-[13px] text-text-tertiary">{sub}</span>}
      </span>
      <span className={cn('shrink-0 whitespace-nowrap text-right text-[15px]', strong ? 'font-semibold text-text-primary' : 'text-text-primary')}>{value}</span>
    </div>
  )
}

/** "Laundry (3 bags)": never break inside the brackets. */
function keepTogether(text: string | null | undefined): string {
  return String(text ?? '').replace(/\(([^)]*)\)/g, (m) => m.replace(/ /g, '\u00a0'))
}
