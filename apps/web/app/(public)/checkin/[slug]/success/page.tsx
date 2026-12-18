import { Check, CheckCircle2, Clock, Clock3, Info, Phone } from 'lucide-react'
import { CopyTextButton } from '@/components/public/copy-text-button'
import { PropertyShell } from '@/components/public/property-shell'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

export default async function SelfCheckinSuccessPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ ref?: string; reference?: string; notice?: string }>
}) {
  const { slug } = await params
  const { ref, reference, notice } = await searchParams

  const admin = createAdminClient()
  const { data: tenant } = await admin
    .from('tenants')
    .select('name, contact_phone, logo_url, primary_color')
    .eq('slug', slug)
    .maybeSingle()

  // Paystack returns ?reference= ; we lookup the booking by it
  let bookingRef = ref ?? null
  let paymentStatus: 'paid' | 'unpaid' | 'pending' = 'pending'

  if (!bookingRef && reference) {
    const { data: payment } = await admin
      .from('booking_payments')
      .select('booking_id, status, bookings(booking_ref, payment_status)')
      .eq('reference', reference)
      .maybeSingle()
    const booking = payment?.bookings
      ? Array.isArray(payment.bookings) ? payment.bookings[0] : payment.bookings
      : null
    if (booking) {
      bookingRef = booking.booking_ref as string
      paymentStatus = (booking.payment_status as 'paid' | 'unpaid' | 'pending') ?? 'pending'
    }
  } else if (bookingRef) {
    const { data: booking } = await admin
      .from('bookings')
      .select('payment_status')
      .eq('booking_ref', bookingRef)
      .maybeSingle()
    paymentStatus = (booking?.payment_status as 'paid' | 'unpaid' | 'pending') ?? 'pending'
  }

  const paid = paymentStatus === 'paid'
  const shellTenant = tenant ?? { name: 'Check-in', logo_url: null, primary_color: null }

  return (
    <PropertyShell tenant={shellTenant} title="Self check-in">
      {/* The code is the hero: the one thing to show at the front desk */}
      <section aria-labelledby="checkin-code-label" className="overflow-hidden rounded-[20px] bg-white ring-1 ring-bd-ink/[0.08]">
        <div className="px-6 pb-6 pt-7 text-center">
          <p id="checkin-code-label" className="text-[15px] font-medium text-bd-slate">
            Your check-in code
          </p>
          <p className="ref-number mt-2 font-display text-[36px] font-bold tabular-nums leading-none tracking-[0.06em] text-bd-ink [overflow-wrap:anywhere] sm:text-[44px]">
            {bookingRef ?? '—'}
          </p>
          {bookingRef && <CopyTextButton text={bookingRef} className="mt-5" />}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-dashed border-bd-ink/15 px-6 py-4 text-[15px]">
          <span className="text-bd-slate">Payment</span>
          <span className={`bd-badge bd-badge-md ${paid ? 'bd-badge-success' : 'bd-badge-peach'}`}>
            {paid ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Clock className="h-3.5 w-3.5" aria-hidden="true" />}
            {paid ? 'Paid' : 'Waiting for payment'}
          </span>
        </div>
      </section>

      <div className="mt-6 flex items-start gap-3">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${paid ? 'bg-[#E7F4EC] text-bd-success' : 'bg-prop-soft text-prop-text'}`}
          aria-hidden="true"
        >
          {paid ? <CheckCircle2 className="h-5 w-5" /> : <Clock3 className="h-5 w-5" />}
        </span>
        <div>
          <h2 className="font-display text-[20px] font-bold tracking-[-0.015em] text-bd-ink">
            {paid ? 'Payment received' : 'Details received'}
          </h2>
          <p className="mt-0.5 text-[15px] leading-relaxed text-bd-slate">
            {paid
              ? `Show this code at the front desk to finish checking in at ${tenant?.name ?? 'the property'}.`
              : `${tenant?.name ?? 'The property'} has your details. Pay at the front desk when you show this code.`}
          </p>
        </div>
      </div>

      {notice && !paid && (
        <div role="status" className="mt-5 flex items-start gap-3 rounded-2xl bg-bd-peach-100 p-4 text-left text-[14px] leading-relaxed text-bd-ink">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-bd-peach-700" aria-hidden="true" />
          <p>{notice}</p>
        </div>
      )}

      <h2 className="mt-8 text-[16px] font-semibold text-bd-ink">What happens next</h2>
      <ol className="mt-3 space-y-3 text-[15px] leading-relaxed text-bd-ink">
        <li className="flex gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-prop-soft text-[13px] font-semibold text-prop-text">1</span>
          <span className="pt-0.5">Go to the front desk and show this code{paid ? '' : ' (you can pay there)'}.</span>
        </li>
        <li className="flex gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-prop-soft text-[13px] font-semibold text-prop-text">2</span>
          <span className="pt-0.5">Staff check your Ghana Card and give you your room.</span>
        </li>
      </ol>

      {tenant?.contact_phone && (
        <a href={`tel:${tenant.contact_phone}`} className="bd-btn-secondary prop-ring mt-7 w-full">
          <Phone className="h-4 w-4" aria-hidden="true" />
          Need help? Call {tenant.contact_phone}
        </a>
      )}
    </PropertyShell>
  )
}
