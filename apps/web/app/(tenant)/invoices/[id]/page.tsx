import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { headers } from 'next/headers'
import { Download } from 'lucide-react'

import { getInvoiceById } from '@/lib/data/invoices'
import { invoiceTaxNote, splitGhanaTax } from '@/lib/tax/ghana'
import { formatDate, formatDateRange } from '@/lib/format'
import { InvoiceMoreMenu } from '@/components/invoices/print-button'
import { InvoicePayLinkActions } from '@/components/invoices/pay-link-actions'
import { createAdminClient } from '@/lib/supabase/admin'
import { calculateInvoiceFinancials } from '@/lib/data/booking-finance'
import { PageHeader } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DescriptionList } from '@/components/ui/description-list'
import { DocumentLink } from '@/components/documents/document-link'
import { signedDocumentHref } from '@/lib/documents/server'

export const metadata: Metadata = { title: 'Invoice' }


const METHOD_LABEL: Record<string, string> = {
  momo_mtn:        'MTN Mobile Money',
  momo_vodafone:   'Telecel Cash',
  momo_airteltigo: 'AirtelTigo Money',
  cash:            'Cash',
  bank_transfer:   'Bank transfer',
  card:            'Card',
  cheque:          'Cheque',
}

function methodLabel(raw: string | null | undefined): string {
  if (!raw) return 'Payment'
  return METHOD_LABEL[raw] ?? raw.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}


export default async function InvoicePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id }       = await params
  const inv          = await getInvoiceById(id) as any
  if (!inv) notFound()

  const headersList  = await headers()
  const tenantId     = headersList.get('x-tenant-id') ?? ''
  const tenantName   = headersList.get('x-tenant-name') ?? 'Your Property'

  // Fetch GRA fields from tenant
  const supabase = createAdminClient()
  const { data: tenantRaw } = await supabase
    .from('tenants')
    .select('name, tagline, address_line1, address_city, contact_phone, contact_email, logo_url, tin, vat_reg_number, is_vat_registered, paystack_subaccount_code')
    .eq('id', tenantId)
    .single()
  const tenant = tenantRaw as any
  const paystackReady = !!process.env.PAYSTACK_SECRET_KEY && !!tenant?.paystack_subaccount_code

  const occupant = Array.isArray(inv.occupant) ? inv.occupant[0] : inv.occupant
  const room     = Array.isArray(inv.room)     ? inv.room[0]     : inv.room
  const cat      = Array.isArray(room?.category) ? room?.category[0] : room?.category
  // booking_payments.status enum: 'pending' | 'success' | 'failed' | 'reversed'
  const payments = (inv.booking_payments ?? []).filter((p: any) => p.status === 'success')
  const charges = Array.isArray(inv.booking_charges) ? inv.booking_charges : []
  const financials = calculateInvoiceFinancials(inv)
  const balance = financials.outstanding

  // Tax breakdown — prefer stored itemised fields; fall back to splitting combined tax_amount
  const hasItemisedTax = (inv as any).vat_amount > 0 || (inv as any).nhil_amount > 0
  const vatAmt     = hasItemisedTax ? (inv as any).vat_amount     : splitGhanaTax(inv.tax_amount).vat
  const nhilAmt    = hasItemisedTax ? (inv as any).nhil_amount    : splitGhanaTax(inv.tax_amount).nhil
  const getfundAmt = hasItemisedTax ? (inv as any).getfund_amount : splitGhanaTax(inv.tax_amount).getfund

  const invoiceNumber = (inv as any).invoice_number ?? inv.booking_ref
  const isVatReg      = tenant?.is_vat_registered ?? false
  const taxNote       = invoiceTaxNote(inv.tax_amount, isVatReg)

  const guestName = [occupant?.first_name, occupant?.last_name, occupant?.other_names].filter(Boolean).join(' ') || 'Guest'
  const propertyName = tenant?.name ?? tenantName
  const roomLine = [
    room?.room_number ? `Room ${room.room_number}` : null,
    room?.block ? `Block ${room.block}` : null,
    room?.floor != null ? `Floor ${room.floor}` : null,
  ].filter(Boolean).join(' · ')
  const stay = inv.check_in_date && inv.check_out_date ? formatDateRange(inv.check_in_date, inv.check_out_date) : null
  const label = 'text-xs font-medium text-text-tertiary'

  return (
    <div>
      <PageHeader
        className="print:hidden"
        breadcrumbs={[{ label: 'Invoices', href: '/invoices' }, { label: inv.booking_ref }]}
        title={guestName}
        meta={<StatusBadge status={financials.paymentStatus} />}
        description={[`Booking ${inv.booking_ref}`, roomLine, stay].filter(Boolean).join(' · ')}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        {/* Actions */}
        <aside className="flex flex-col gap-4 print:hidden lg:order-last lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
          <Card className="p-5">
            <p className="text-[13px] font-medium text-text-secondary">Balance due</p>
            <p className="mt-1 font-display text-[28px] font-semibold leading-9 tracking-[-0.02em] text-text-primary">
              <Money value={balance} />
            </p>
            <p className="mt-1 text-[13px] text-text-tertiary">
              {balance > 0 ? <>of <Money value={financials.invoiceTotal} /> invoiced</> : 'Paid in full'}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <InvoicePayLinkActions
                bookingId={inv.id}
                balance={balance}
                occupantEmail={occupant?.email ?? null}
                occupantPhone={occupant?.phone ?? null}
                paystackEnabled={paystackReady}
                block
              />
              <div className="flex gap-2">
                <Button asChild variant="secondary" leadingIcon={<Download />} className="flex-1">
                  <DocumentLink href={await signedDocumentHref(`/api/invoices/${id}/pdf`)}>Download PDF</DocumentLink>
                </Button>
                <InvoiceMoreMenu bookingId={inv.id} />
              </div>
            </div>
          </Card>
          <Card className="hidden p-5 lg:block">
            <DescriptionList
              items={[
                { label: 'Invoice total', value: <Money value={financials.invoiceTotal} /> },
                { label: 'Paid', value: <Money value={financials.invoiceReceived} /> },
                ...(financials.customerCredit > 0 ? [{ label: 'Credit', value: <Money value={financials.customerCredit} /> }] : []),
                { label: 'Issued', value: formatDate(inv.created_at) },
                { label: 'Payments', value: payments.length ? String(payments.length) : 'None yet' },
              ]}
            />
          </Card>
        </aside>

        {/* The document */}
        <article
          aria-label={`Invoice ${invoiceNumber}`}
          className="rounded-lg border border-border bg-surface px-5 py-6 sm:px-10 sm:py-10 print:border-none print:p-0"
        >
          {/* Letterhead */}
          <header className="flex flex-col gap-6 border-b border-border pb-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              {tenant?.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={tenant.logo_url} alt="" className="size-12 shrink-0 rounded-md bg-surface object-contain" />
              ) : (
                <div aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-md bg-brand font-display text-lg font-semibold text-brand-fg">
                  {propertyName.charAt(0)}
                </div>
              )}
              <div className="min-w-0 text-[13px] leading-5 text-text-secondary">
                <p className="font-display text-lg font-semibold leading-6 text-text-primary">{propertyName}</p>
                {tenant?.tagline && <p>{tenant.tagline}</p>}
                {tenant?.address_line1 && <p className="mt-1">{[tenant.address_line1, tenant.address_city].filter(Boolean).join(', ')}</p>}
                {(tenant?.contact_phone || tenant?.contact_email) && (
                  <p>{[tenant?.contact_phone, tenant?.contact_email].filter(Boolean).join(' · ')}</p>
                )}
                {(tenant?.tin || (isVatReg && tenant?.vat_reg_number)) && (
                  <p className="mt-1 text-xs text-text-tertiary">
                    {[tenant?.tin && `TIN ${tenant.tin}`, isVatReg && tenant?.vat_reg_number && `VAT reg. ${tenant.vat_reg_number}`].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
            </div>
            <div className="sm:text-right">
              <p className={label}>{isVatReg ? 'VAT invoice' : 'Invoice'}</p>
              <p className="ref-number mt-0.5 text-[15px] font-semibold text-text-primary">{invoiceNumber}</p>
              {invoiceNumber !== inv.booking_ref && (
                <p className="mt-0.5 text-[13px] text-text-secondary">Booking <span className="ref-number">{inv.booking_ref}</span></p>
              )}
              <p className="mt-1 text-[13px] text-text-secondary">Issued {formatDate(inv.created_at)}</p>
            </div>
          </header>

          {/* Bill to + stay */}
          <div className="grid gap-6 border-b border-border py-6 sm:grid-cols-2">
            <div className="text-[13px] leading-5 text-text-secondary">
              <p className={label}>Bill to</p>
              <p className="mt-1 text-sm font-semibold text-text-primary">{guestName}</p>
              {occupant?.student_id  && <p>ID {occupant.student_id}</p>}
              {occupant?.institution && <p>{occupant.institution}</p>}
              {occupant?.programme   && <p>{occupant.programme}</p>}
              {occupant?.phone       && <p className="mt-1">{occupant.phone}</p>}
              {occupant?.email       && <p>{occupant.email}</p>}
            </div>
            <div className="text-[13px] leading-5 text-text-secondary">
              <p className={label}>Stay</p>
              <p className="mt-1 text-sm font-semibold text-text-primary">{roomLine || 'Room not assigned'}</p>
              {cat && <p>{(cat as any).name}</p>}
              <p className="mt-1">Check-in {formatDate(inv.check_in_date)}</p>
              <p>Check-out {formatDate(inv.check_out_date)}</p>
              {inv.semester && <p>Semester: {inv.semester}</p>}
            </div>
          </div>

          {/* Line items */}
          <table className="mt-6 w-full text-sm">
            <caption className="sr-only">Invoice lines</caption>
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="pb-2 text-left text-xs font-medium text-text-tertiary">Description</th>
                <th scope="col" className="w-36 pb-2 text-right text-xs font-medium text-text-tertiary">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-muted">
              <tr>
                <td className="py-3 pr-4 align-top">
                  <p className="text-text-primary">Accommodation · {(cat as any)?.name ?? 'Standard'}</p>
                  {stay && <p className="text-[13px] text-text-tertiary">{stay}</p>}
                </td>
                <td className="py-3 text-right align-top"><Money value={inv.total_amount} /></td>
              </tr>
              {inv.discount_amount > 0 && (
                <tr>
                  <td className="py-3 pr-4 align-top text-text-secondary">
                    Discount{inv.discount_reason ? ` · ${inv.discount_reason}` : ''}
                  </td>
                  <td className="py-3 text-right align-top"><Money value={-inv.discount_amount} /></td>
                </tr>
              )}
              {charges.map((charge: any) => (
                <tr key={charge.id}>
                  <td className="py-3 pr-4 align-top">
                    <p className="text-text-primary">{charge.description}</p>
                    <p className="text-[13px] text-text-tertiary">
                      {charge.quantity} × <Money value={charge.unit_price} />{charge.paid ? ' · paid' : ''}
                    </p>
                  </td>
                  <td className="py-3 text-right align-top"><Money value={charge.amount} /></td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals */}
          <dl className="ml-auto mt-4 w-full max-w-xs border-t border-border pt-3 text-sm">
            {inv.tax_amount > 0 ? (
              <>
                <TotalRow label="Subtotal before tax" value={<Money value={inv.total_amount - inv.discount_amount} />} />
                <TotalRow label="VAT (15%)" value={<Money value={vatAmt} />} />
                <TotalRow label="NHIL (2.5%)" value={<Money value={nhilAmt} />} />
                <TotalRow label="GETFund (2.5%)" value={<Money value={getfundAmt} />} />
                <TotalRow label="Accommodation total" value={<Money value={inv.final_amount} />} strong />
              </>
            ) : (
              <>
                {inv.discount_amount > 0 && <TotalRow label="Subtotal" value={<Money value={inv.total_amount} />} />}
                <TotalRow label="Accommodation total" value={<Money value={inv.final_amount} />} strong />
              </>
            )}
            {financials.chargesAmount > 0 && <TotalRow label="Additional charges" value={<Money value={financials.chargesAmount} />} />}
            <div className="mt-2 border-t border-border pt-2">
              <TotalRow label="Invoice total" value={<Money value={financials.invoiceTotal} />} strong />
              <TotalRow label="Paid" value={<Money value={-financials.invoiceReceived} />} />
              {financials.customerCredit > 0 && <TotalRow label="Customer credit" value={<Money value={financials.customerCredit} />} />}
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-4 rounded-md bg-surface-sunken px-3 py-2.5">
              <dt className="font-semibold text-text-primary">Balance due</dt>
              <dd><Money value={balance} className="text-base font-semibold" /></dd>
            </div>
          </dl>

          {/* Payment history */}
          {payments.length > 0 && (
            <section className="mt-8 border-t border-border pt-5" aria-labelledby="inv-payments">
              <h2 id="inv-payments" className={label}>Payments received</h2>
              <ul className="mt-2 divide-y divide-border-muted">
                {payments.map((p: any) => (
                  <li key={p.id} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="text-text-primary">{methodLabel(p.method)}</p>
                      <p className="truncate text-[13px] text-text-tertiary">
                        {p.paid_at ? formatDate(p.paid_at) : 'Date not recorded'}
                        {p.reference ? <> · Ref <span className="ref-number">{p.reference}</span></> : null}
                      </p>
                    </div>
                    <Money value={p.amount} className="font-medium" />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* GRA compliance note */}
          <footer className="mt-8 space-y-1 border-t border-border-muted pt-5 text-center text-xs leading-5 text-text-tertiary">
            {taxNote === 'vat' ? (
              <p>
                VAT, NHIL and GETFund charged at 15%, 2.5% and 2.5% under GRA guidelines.
                VAT reg. {tenant?.vat_reg_number} · TIN {tenant?.tin}
              </p>
            ) : taxNote === 'levies' ? (
              <p>
                Includes the NHIL (2.5%) and GETFund (2.5%) levies required by Ghana law.
                {tenant?.tin && ` TIN ${tenant.tin}.`}
              </p>
            ) : (
              <p>
                No VAT or levies charged on this invoice.
                {tenant?.tin && ` TIN ${tenant.tin}.`}
              </p>
            )}
            <p>Thank you for staying with {propertyName}. This is a computer-generated document and needs no signature.</p>
          </footer>
        </article>

      </div>

    </div>
  )
}

function TotalRow({ label, value, strong }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1">
      <dt className={strong ? 'font-medium text-text-primary' : 'text-text-secondary'}>{label}</dt>
      <dd className={strong ? 'font-medium text-text-primary' : 'text-text-primary'}>{value}</dd>
    </div>
  )
}
