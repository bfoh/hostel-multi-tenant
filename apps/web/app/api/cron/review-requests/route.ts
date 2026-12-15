/**
 * GET/POST /api/cron/review-requests
 *
 * Daily (17:00 UTC = 17:00 Accra): texts each guest whose stay ended in the
 * last REVIEW_WINDOW_DAYS a one-tap link to rate it, once per booking.
 * Covers every way a stay ends: staff clicking Check out (that SMS already
 * carries the link and sets review_requested_at, so it is skipped here),
 * bulk or assistant check-outs, and the common case where nobody clicks
 * Check out at all (see lib/bookings/stay-over.ts).
 *
 * Skips: bookings already asked or already reviewed, guests without a
 * phone, and properties that aren't active or on trial. Marks a booking
 * asked before sending, so a retried run can't text the same guest twice.
 *
 * ?dry=1 reports who would be asked without sending or marking anything.
 * Auth: the CRON_SECRET convention every cron route here uses.
 */
import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendReviewRequestSms } from '@/lib/sms'
import { bareRootDomain, tenantHost, type BusinessType } from '@/lib/tenant/host-classification'
import { todayInGhana } from '@/lib/bookings/stay-over'

/** Ask only about recent stays: an old stay is hard to rate, and an
 *  unexpected text about it feels like spam. */
export const REVIEW_WINDOW_DAYS = 14
const BATCH_LIMIT = 200

export async function POST(req: NextRequest) {
  return handle(req)
}
export async function GET(req: NextRequest) {
  return handle(req)
}

async function handle(req: NextRequest) {
  const secret =
    req.headers.get('x-cron-secret') ??
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ??
    req.nextUrl.searchParams.get('secret')

  if (process.env.CRON_SECRET && secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const dry = req.nextUrl.searchParams.get('dry') === '1'
  const admin = createAdminClient() as any
  const today = todayInGhana()
  const since = todayInGhana(new Date(Date.parse(today) - REVIEW_WINDOW_DAYS * 86_400_000))

  // Stays that are over (checked out, or checked in with the date passed:
  // check_out_date < today covers both), recent, and not yet asked.
  const { data: rows, error } = await admin
    .from('bookings')
    .select('id, tenant_id, status, check_out_date, review_token, occupants(first_name, phone), tenants(name, slug, business_type, status)')
    .is('review_requested_at', null)
    .in('status', ['checked_in', 'checked_out'])
    .gte('check_out_date', since)
    .lt('check_out_date', today)
    .order('check_out_date')
    .limit(BATCH_LIMIT)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const bookings = (rows ?? []) as any[]
  const ids = bookings.map((b) => b.id)
  const { data: reviewed } = ids.length
    ? await admin.from('occupant_feedback').select('booking_id').in('booking_id', ids)
    : { data: [] }
  const alreadyReviewed = new Set(((reviewed ?? []) as any[]).map((r) => r.booking_id))

  const rootDomain = bareRootDomain(process.env.NEXT_PUBLIC_APP_DOMAIN)
  let sent = 0
  const skipped: Record<string, number> = {}
  const skip = (why: string) => { skipped[why] = (skipped[why] ?? 0) + 1 }

  for (const b of bookings) {
    const occ = Array.isArray(b.occupants) ? b.occupants[0] : b.occupants
    const tenant = Array.isArray(b.tenants) ? b.tenants[0] : b.tenants
    if (alreadyReviewed.has(b.id)) { skip('already reviewed'); continue }
    if (!tenant || !['active', 'trial'].includes(tenant.status)) { skip('property not active'); continue }
    if (!occ?.phone) { skip('no phone'); continue }
    if (!tenant.slug || !tenant.business_type) { skip('no portal address'); continue }
    if (dry) { sent++; continue }

    const token: string = b.review_token ?? crypto.randomUUID()
    // Mark first (and set the token if new): a run that dies mid-way must
    // not text this guest again tomorrow.
    const { error: markError } = await admin
      .from('bookings')
      .update({ review_requested_at: new Date().toISOString(), ...(b.review_token ? {} : { review_token: token }) })
      .eq('id', b.id)
      .is('review_requested_at', null)
    if (markError) { skip('could not mark'); continue }

    const host = tenantHost(tenant.slug, tenant.business_type as BusinessType, rootDomain)
    await sendReviewRequestSms({
      phone: occ.phone,
      firstName: occ.first_name ?? '',
      hostelName: tenant.name,
      reviewUrl: `https://${host}/portal?reviewToken=${token}`,
    }).catch(() => {})
    sent++
  }

  return NextResponse.json({ dry, window: { since, before: today }, considered: bookings.length, sent, skipped })
}
