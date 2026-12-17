import { NextResponse, type NextRequest } from 'next/server'

import { deliverPendingWebhooks } from '@/lib/webhooks'
import { alertUnacknowledgedBookings, pruneConnectRequests } from '@/lib/connect/ack-alerts'
import { syncDueFeeds } from '@/lib/ical/sync'
import { applyDuePayoutChanges } from '@/lib/payouts/change'

// Webhook posts and calendar fetches each stop at 10 seconds; leave room
// for both in one run.
export const maxDuration = 60

export async function POST(req: NextRequest) {
  return handle(req)
}
export async function GET(req: NextRequest) {
  return handle(req)
}

/**
 * Sends webhook events queued by the database triggers in migration 147.
 * Also alerts owners about Beddilo Connect bookings not yet acknowledged,
 * syncs other sites' calendars that are due, applies payout account changes
 * whose 72 hours are over, and trims the Connect request log hourly.
 *
 * Called by Supabase Cron each minute that any of these is due (migrations
 * 148, 158 and 159): a new kind of work here needs its check added to
 * private.invoke_webhook_deliveries(), or it only runs when something else
 * is due. Overlapping runs are safe: claim_webhook_events() hands each
 * event to one run only.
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
    // Calendar sync (migration 157): fetch other sites' calendars that are
    // due, a few per run.
    const calendars = await syncDueFeeds(5).catch((err) => {
      console.error('[ical] sync run failed', err)
      return { synced: 0, failed: 0 }
    })
    const payouts = await applyDuePayoutChanges().catch((err) => {
      console.error('[payouts] applying changes failed', err)
      return { applied: 0, failed: 0 }
    })
    return NextResponse.json({ ...deliveries, connect_alerts: connect.alerted, calendars, payouts })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    )
  }
}
