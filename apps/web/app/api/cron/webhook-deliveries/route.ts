import { NextResponse, type NextRequest } from 'next/server'

import { deliverPendingWebhooks } from '@/lib/webhooks'
import { alertUnacknowledgedBookings, pruneConnectRequests } from '@/lib/connect/ack-alerts'

export async function POST(req: NextRequest) {
  return handle(req)
}
export async function GET(req: NextRequest) {
  return handle(req)
}

/**
 * Also alerts owners about Beddilo Connect bookings not yet acknowledged.
 *
 * Sends webhook events queued by the database triggers in migration 147.
 * Called every minute by Supabase Cron (migration 148). Overlapping runs are
 * safe: claim_webhook_events() hands each event to one run only.
 */
async function handle(req: NextRequest) {
  const secret =
    req.headers.get('x-cron-secret') ??
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ??
    req.nextUrl.searchParams.get('secret')

  // Posts tenant data to external URLs, so it fails closed like the
  // booking-holds sweep when no scheduler secret is configured.
  if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const deliveries = await deliverPendingWebhooks()
    // Beddilo Connect housekeeping: tell owners about bookings their own
    // system hasn't picked up, and keep the request log to 30 days. Never
    // fails the delivery run.
    const connect = await alertUnacknowledgedBookings().catch((err) => {
      console.error('[connect] ack alerts failed', err)
      return { alerted: 0 }
    })
    if (new Date().getUTCMinutes() === 7) await pruneConnectRequests().catch(() => {})
    return NextResponse.json({ ...deliveries, connect_alerts: connect.alerted })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    )
  }
}
