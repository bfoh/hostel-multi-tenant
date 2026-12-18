import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createTenantAdminClient } from '@/lib/supabase/tenant-admin'
import { createClient } from '@/lib/supabase/server'
import {
  finalizeOnlineBookingPayment,
  notifyOnlinePayment,
} from '@/lib/payments/record-online-payment'
import { checkVerifiedBookingCharge, isStillProcessing } from '@/lib/payments/verified-charge'
import { PENDING_CHARGE_COOKIE, PENDING_CHARGE_COOKIE_PATH } from '@/lib/payments/pending-charge-guard'

// GET /api/occupant/pay/callback — Paystack redirects here after payment
export async function GET(req: NextRequest) {
  const res = await handle(req)
  // The charge is settled one way or the other, so the guest may start a new
  // one. Keep the guard while it's still pending, or when we couldn't tell.
  const outcome = new URL(res.headers.get('location') ?? '/', 'http://x').searchParams.get('pay')
  if (outcome === 'success' || outcome === 'resolution' || outcome === 'failed') {
    res.cookies.set(PENDING_CHARGE_COOKIE, '', { path: PENDING_CHARGE_COOKIE_PATH, maxAge: 0 })
  }
  return res
}

async function handle(req: NextRequest): Promise<NextResponse> {
  const { searchParams } = req.nextUrl
  const reference = searchParams.get('reference') ?? searchParams.get('trxref')
  const bookingId = searchParams.get('booking_id')

  const host = req.headers.get('host') ?? 'localhost:3000'
  const proto = host.includes('localhost') ? 'http' : 'https'
  const origin = `${proto}://${host}`

  if (!reference || !bookingId) {
    return NextResponse.redirect(new URL('/occupant-portal/payments?pay=error', origin))
  }

  const paystackKey = process.env.PAYSTACK_SECRET_KEY
  if (!paystackKey) {
    return NextResponse.redirect(new URL('/occupant-portal/payments?pay=error', origin))
  }

  // Verify with Paystack
  const verifyRes = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: { Authorization: `Bearer ${paystackKey}` },
    }
  )
  const verifyData = await verifyRes.json()

  // Mobile money can still be waiting for the payer's approval; the webhook
  // records it when it goes through. Saying "failed" made guests pay twice.
  if (isStillProcessing(verifyData)) {
    return NextResponse.redirect(new URL('/occupant-portal/payments?pay=pending', origin))
  }
  if (!verifyData.status || verifyData.data?.status !== 'success') {
    return NextResponse.redirect(new URL('/occupant-portal/payments?pay=failed', origin))
  }

  // Require an authenticated occupant and verify the booking belongs to
  // a tenant the caller is a member of. Without this check any authenticated
  // user could record payments against bookings in other tenants by forging
  // the booking_id query param.
  const auth = await createClient()
  const {
    data: { user },
  } = await auth.auth.getUser()
  if (!user) {
    return NextResponse.redirect(new URL('/occupant-portal/payments?pay=error', origin))
  }

  // First-step lookup uses the raw admin client because we do not yet know
  // which tenant the user belongs to. The query is keyed on the globally
  // unique user_id, so it cannot leak data across tenants.
  const bootstrap = createAdminClient()
  const { data: occupant } = await bootstrap
    .from('occupants')
    .select('tenant_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!occupant) {
    return NextResponse.redirect(new URL('/occupant-portal/payments?pay=error', origin))
  }

  // From here on we know the tenant — use the scoped client.
  const admin = createTenantAdminClient(occupant.tenant_id)

  const { data: booking } = await admin
    .from('bookings')
    .select('id, tenant_id, paid_amount, final_amount, status')
    .eq('id', bookingId)
    .maybeSingle()

  if (!booking) {
    return NextResponse.redirect(new URL('/occupant-portal/payments?pay=error', origin))
  }

  // The reference must be a GHS charge our server initialised for this exact
  // booking and tenant; record Paystack's amount, never the URL's (?amount=
  // on older links is ignored).
  const charge = checkVerifiedBookingCharge(verifyData, { bookingId, tenantId: occupant.tenant_id })
  if (!charge.ok) {
    console.warn('[occupant pay callback] rejected verified charge', { reference, bookingId, reason: charge.reason })
    return NextResponse.redirect(new URL('/occupant-portal/payments?pay=error', origin))
  }
  const amount = charge.amount

  const { recorded, requiresResolution } = await finalizeOnlineBookingPayment(admin, {
    tenantId: occupant.tenant_id,
    bookingId,
    amount,
    reference,
    method: 'card',
    notes: 'Paid via occupant portal (Paystack)',
  })

  if (recorded) {
    notifyOnlinePayment(admin, {
      tenantId: occupant.tenant_id,
      bookingId,
      amount,
      requiresResolution,
    }).catch(() => {})
  }

  return NextResponse.redirect(
    new URL(
      `/occupant-portal/payments?pay=${requiresResolution ? 'resolution' : 'success'}`,
      origin
    )
  )
}
