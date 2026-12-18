import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/admin'
import { verifyTransaction } from '@/lib/paystack'
import { Check, AlertCircle, Clock3 } from 'lucide-react'
import { formatMoney } from '@/lib/format'
import { PropertyShell } from '@/components/public/property-shell'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Payment receipt' }

interface PageProps {
  params:       Promise<{ slug: string; pointId: string }>
  searchParams: Promise<{ ref?: string; reference?: string; trxref?: string; token?: string; cash?: string }>
}

export default async function VisitSuccessPage({ params, searchParams }: PageProps) {
  const { slug, pointId } = await params
  const sp = await searchParams
  const reference = sp.ref ?? sp.reference ?? sp.trxref
  const expectedToken = sp.token ?? null
  const isCash = sp.cash === '1'

  const supabase = createAdminClient()

  const { data: tenant } = await supabase
    .from('tenants')
    .select('id, name, slug, logo_url, primary_color, contact_phone')
    .eq('slug', slug)
    .single()

  if (!tenant) notFound()

  const { data: pointRaw } = await supabase
    .from('revenue_points')
    .select('id, name, type, public_config')
    .eq('id', pointId)
    .eq('tenant_id', tenant.id)
    .single()
  const point = pointRaw as any
  if (!point) notFound()

  // Lookup the sale by reference + token in revenue_point_sales — works for
  // both cash and online (webhook writes the row on Paystack success), and
  // gives us a clean fallback when the Paystack hosted page sends the user
  // here with a stale verify cache.
  let sale: { status: string; amount: number; payment_method: string } | null = null
  if (reference) {
    const { data } = await (supabase as any)
      .from('revenue_point_sales')
      .select('status, total_amount, payment_method, entry_token')
      .eq('tenant_id', tenant.id)
      .eq('reference', reference)
      .maybeSingle()
    if (data && (!expectedToken || data.entry_token === expectedToken)) {
      sale = { status: data.status, amount: data.total_amount, payment_method: data.payment_method }
    }
  }

  const looksCash = isCash || sale?.payment_method === 'cash' || sale?.status === 'pending_pickup'

  // Only ping Paystack when we don't already have a settled sale (cash path
  // never needs it; online path doesn't need it once the webhook wrote the
  // row). Avoids the misleading "Could not verify" banner for cash bookings.
  let charge: { status: string; amount: number; channel?: string } | null = null
  if (!looksCash && reference && !sale) {
    try {
      const result = await verifyTransaction(reference)
      charge = { status: result.status, amount: result.amount, channel: (result as any).channel }
    } catch {
      charge = null
    }
  }

  const ok = looksCash ? sale !== null : (sale !== null || charge?.status === 'success')

  return (
    <PropertyShell tenant={tenant} title={point.name}>
        {!reference ? (
          <ErrorCard
            title="No payment reference"
            message="We didn't get a payment reference back. If you were charged, contact the property."
          />
        ) : !looksCash && charge === null && sale === null ? (
          <ErrorCard
            title="We couldn't confirm your payment yet"
            message="Paystack didn't answer in time. Refresh this page in a few seconds."
          />
        ) : !ok ? (
          <ErrorCard
            title="Payment not finished"
            message="The payment didn't go through. Try again, or pay at the counter."
          />
        ) : (
          <SuccessCard
            amountPesewas={sale?.amount ?? charge!.amount}
            entryToken={expectedToken}
            type={point.type as string}
            pointName={point.name}
            contactPhone={tenant.contact_phone}
            turnaroundHours={Number(point.public_config?.turnaround_hours ?? 24)}
            isCash={looksCash}
          />
        )}
    </PropertyShell>
  )
}

const ghs = (p: number) => formatMoney(p)

function SuccessCard({
  amountPesewas, entryToken, type, pointName, contactPhone, turnaroundHours, isCash,
}: {
  amountPesewas:   number
  entryToken:      string | null
  type:            string
  pointName:       string
  contactPhone:    string | null
  turnaroundHours: number
  isCash?:         boolean
}) {
  const onlineInstructions =
    type === 'gym'     ? 'Show this code at the gym entrance.'
  : type === 'sports'  ? 'Show this code at the counter to claim your court.'
  : type === 'laundry' ? `Show this code when you pick up your laundry. It will be ready in about ${turnaroundHours} hours.`
                       : 'Keep this code as your receipt.'

  const cashInstructions =
    type === 'gym'     ? 'Show this code and pay cash at the gym entrance.'
  : type === 'sports'  ? 'Show this code at the counter and pay cash when you claim your court.'
  : type === 'laundry' ? `Drop your items at the counter with this code. Pay cash on pickup — ready in about ${turnaroundHours} hours.`
                       : 'Show this code at the counter and pay cash.'

  const instructions = isCash ? cashInstructions : onlineInstructions
  const headline     = isCash ? 'Booking reserved' : 'Payment received'
  const subline      = isCash ? `${pointName} · ${ghs(amountPesewas)} due on pickup` : `${pointName} · ${ghs(amountPesewas)}`

  return (
    <div>
      <div className="text-center">
        <span
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${isCash ? 'bg-prop-soft text-prop-text' : 'bg-[#E7F4EC] text-bd-success'}`}
          aria-hidden="true"
        >
          {isCash ? <Clock3 className="h-7 w-7" /> : <Check className="h-7 w-7" />}
        </span>
        <h2 className="mt-4 font-display text-[26px] font-bold tracking-[-0.02em] text-bd-ink">{headline}</h2>
        <p className="bd-num mt-1 text-[15px] text-bd-slate">{subline}</p>
      </div>

      <section aria-label="Your code" className="mt-6 overflow-hidden rounded-[20px] bg-white ring-1 ring-bd-ink/[0.08]">
        {entryToken && (
          <div className="px-6 py-7 text-center">
            <p className="text-[14px] font-medium text-bd-slate">{type === 'laundry' ? 'Pickup code' : 'Entry code'}</p>
            <p className="ref-number mt-1.5 font-mono text-[32px] font-bold tracking-[0.2em] text-bd-ink">{entryToken}</p>
          </div>
        )}
        <p className={`px-6 py-4 text-center text-[15px] leading-relaxed text-bd-ink ${entryToken ? 'border-t border-dashed border-bd-ink/15' : ''}`}>
          {instructions}
        </p>
      </section>

      <p className="mt-6 text-center text-[14px] leading-relaxed text-bd-slate">
        We&apos;ve also sent this receipt by text message.
        {contactPhone && (
          <>
            {' '}Need help? Call{' '}
            <a href={`tel:${contactPhone}`} className="prop-text prop-ring font-semibold underline underline-offset-2">
              {contactPhone}
            </a>
            .
          </>
        )}
      </p>
    </div>
  )
}

function ErrorCard({ title, message }: { title: string; message: string }) {
  return (
    <div role="alert" className="rounded-[20px] bg-white px-6 py-10 text-center ring-1 ring-bd-ink/[0.08]">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FDECEC] text-bd-danger" aria-hidden="true">
        <AlertCircle className="h-6 w-6" />
      </span>
      <h2 className="mt-4 font-display text-[20px] font-bold text-bd-ink">{title}</h2>
      <p className="mx-auto mt-1 max-w-sm text-[15px] leading-relaxed text-bd-slate">{message}</p>
    </div>
  )
}
