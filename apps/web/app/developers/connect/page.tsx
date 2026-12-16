import type { Metadata } from 'next'
import { MarketplaceNav } from '@/components/marketplace/marketplace-nav'
import { MarketplaceFooter } from '@/components/marketplace/marketplace-footer'
import { PageHero } from '@/components/marketplace/page-hero'
import { Section, Bullets } from '@/components/public/legal-layout'
import { CONTACT_EMAIL, SITE_URL } from '@/lib/brand'
import { INDEX } from '@/lib/seo'

export const metadata: Metadata = {
  title: { absolute: 'Beddilo Connect API — Developer guide' },
  description:
    'Connect a property management system to Beddilo: push prices, offers and rooms free to the marketplace, and receive bookings as they happen.',
  alternates: { canonical: `${SITE_URL}/developers/connect` },
  robots: INDEX,
}

const BASE = `${SITE_URL}/api/connect/v1`

function Code({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-2xl bg-bd-plum px-4 py-3.5 text-[13px] leading-relaxed text-white/90">
      <code>{children.trim()}</code>
    </pre>
  )
}

const ENDPOINTS: Array<[string, string, string]> = [
  ['GET', '/property', 'The property this key belongs to, and its room types. Use it to test a key.'],
  ['GET', '/room-types', 'Room types: Beddilo id, your code, name, capacity, rate unit and base price.'],
  ['PUT', '/availability', 'Set rooms free, price, closed and minimum stay for date ranges.'],
  ['GET', '/availability?from=&to=&room_type=', 'Read back the calendar Beddilo holds (at most 400 nights).'],
  ['GET', '/offers', 'Offers your system has sent.'],
  ['PUT', '/offers/{your_id}', 'Create or replace an offer or seasonal price, under your own id.'],
  ['DELETE', '/offers/{your_id}', 'Remove an offer.'],
  ['GET', '/bookings?updated_since=&acknowledged=false', 'Bookings made on Beddilo, oldest change first.'],
  ['GET', '/bookings/{id or reference}', 'One booking, with the guest’s contact details.'],
  ['POST', '/bookings/{id}/acknowledge', 'Confirm your system has the booking, with your reference.'],
  ['POST', '/bookings/{id}/cancel', 'Cancel on Beddilo a booking cancelled in your system.'],
  ['GET', '/enquiries?since=', 'Website and marketplace enquiries.'],
]

export default function ConnectGuidePage() {
  return (
    <div className="min-h-screen bg-white text-bd-ink antialiased">
      <MarketplaceNav />
      <main>
        <PageHero
          id="connect-heading"
          size="compact"
          title="Beddilo Connect API"
          lead="Connect a property management system to Beddilo."
        />

        <div className="mx-auto max-w-6xl px-4 pb-16 pt-28 sm:px-6 sm:pb-24 sm:pt-44">
          <div className="max-w-3xl space-y-9 px-1 sm:space-y-11 sm:px-0">
            <p className="text-[18px] leading-relaxed text-bd-ink">
              Keep a property&apos;s prices, offers and rooms free in step on Beddilo, and receive its Beddilo bookings as they happen.
            </p>
            <Section heading="How a connection works">
              <Bullets items={[
                <><strong>The owner creates an API key</strong> in Beddilo under Settings → Integrations and gives it to you. A key belongs to one property and reaches only that property.</>,
                <><strong>You push the calendar.</strong> Rooms free, nightly price, closed dates and minimum stay per room type, plus offers (discounts and seasonal prices) that guests see with the usual price crossed out.</>,
                <><strong>Beddilo sends each booking to you</strong> by webhook, signed, within about a minute. You fetch the guest&apos;s details, add the booking to your system and acknowledge it with your reference. If you don&apos;t, the owner is told by SMS and email.</>,
                <><strong>Cancellations go both ways:</strong> a cancellation on Beddilo arrives as a webhook, and you can cancel a Beddilo booking that was cancelled in your system.</>,
              ]} />
              <p>
                The owner chooses who decides which rooms are free. With <strong>&ldquo;My own system&rdquo;</strong>, guests can only book nights you have opened, at your prices, and you assign the room. With <strong>&ldquo;Beddilo&rdquo;</strong>, Beddilo&apos;s own rooms decide, and you can still set prices and offers.
              </p>
            </Section>

            <Section heading="Requests">
              <p>Base URL: <code className="font-mono text-[14px] text-bd-ink">{BASE}</code></p>
              <p>Send the key as a bearer token on every request, over HTTPS only. Never put it in a web page or app a guest can see.</p>
              <Code>{`
curl ${BASE}/property \\
  -H "Authorization: Bearer bdl_live_…"
`}</Code>
              <Bullets items={[
                <><strong>Money</strong> is in pesewas (GH₵1 = 100), as whole numbers. Currency is always GHS.</>,
                <><strong>Dates</strong> are <code>YYYY-MM-DD</code> in Ghana time (GMT). Ranges include both ends.</>,
                <><strong>Room types</strong> are named by Beddilo id or by the code the owner sets for each one in Settings → Integrations (not case-sensitive).</>,
                <><strong>Responses</strong> are <code>{'{ "data": … }'}</code>, or <code>{'{ "error": { "code", "message", "details" } }'}</code> with a 4xx or 5xx status. Codes include <code>unauthorized</code>, <code>invalid_body</code>, <code>unknown_room_type</code>, <code>booking_not_found</code>, <code>already_acknowledged</code>, <code>cannot_cancel</code> and <code>rate_limited</code>.</>,
                <><strong>Limits:</strong> 120 requests a minute per key. Over that you get 429 with a <code>Retry-After</code> header. Batch calendar changes into one request.</>,
                <>Every change and every failed request is listed for the owner under Settings → Integrations.</>,
              ]} />
            </Section>

            <Section heading="Endpoints">
              <div className="overflow-x-auto rounded-2xl border border-bd-ink/10">
                <table className="w-full min-w-[560px] text-left text-[14px]">
                  <thead className="bg-bd-lilac text-bd-ink">
                    <tr><th className="px-4 py-2.5 font-semibold">Method</th><th className="px-4 py-2.5 font-semibold">Path</th><th className="px-4 py-2.5 font-semibold">What it does</th></tr>
                  </thead>
                  <tbody className="divide-y divide-bd-ink/10">
                    {ENDPOINTS.map(([m, p, d]) => (
                      <tr key={m + p}>
                        <td className="px-4 py-2.5 font-mono text-[13px] font-semibold text-bd-ink">{m}</td>
                        <td className="px-4 py-2.5 font-mono text-[13px] text-bd-ink">{p}</td>
                        <td className="px-4 py-2.5">{d}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>

            <Section heading="Calendar: rooms free and prices">
              <p>
                Each update covers one room type and a date range, and changes only the fields you send. Send up to 100 updates and 5,000 room-nights a request, for dates from yesterday up to two years ahead.
              </p>
              <Code>{`
PUT ${BASE}/availability
{
  "updates": [
    { "room_type": "DBL-STD", "from": "2027-01-10", "to": "2027-01-31",
      "units_available": 4, "price": 45000 },
    { "room_type": "DBL-STD", "from": "2027-01-15", "to": "2027-01-16",
      "min_stay": 2 },
    { "room_type": "SUITE", "from": "2027-02-01", "to": "2027-02-03",
      "closed": true }
  ]
}
`}</Code>
              <Bullets items={[
                <><code>units_available</code>: rooms (or beds) you will sell on Beddilo that night. <code>null</code> means no limit. A night you send for the first time without it starts at 0, so a price-only update never opens rooms by accident.</>,
                <><code>price</code>: the usual price per rate unit (per night for hotels) in pesewas. <code>null</code> goes back to the room type&apos;s base price. Offers apply on top.</>,
                <><code>closed</code>: stop sales on those nights. <code>min_stay</code>: nights a stay starting that night must last.</>,
                <>When the owner has chosen &ldquo;My own system&rdquo;, a stay can be booked only if every night was sent, isn&apos;t closed and has a room free. Each booking takes one unit from each night at once, and a cancellation gives it back, so two guests can&apos;t book the last room.</>,
                <>Semester and monthly rooms use the check-in date only.</>,
              ]} />
            </Section>

            <Section heading="Offers and seasonal prices">
              <p>Use your own id in the path. Sending the same id again replaces the offer.</p>
              <Code>{`
PUT ${BASE}/offers/xmas-2026
{
  "name": "Christmas offer",
  "room_type": "DBL-STD",
  "type": "percent_off",
  "value": 20,
  "starts_on": "2026-12-20",
  "ends_on": "2026-12-31"
}
`}</Code>
              <Bullets items={[
                <><code>type</code>: <code>percent_off</code> (a discount; guests see the usual price crossed out and the offer&apos;s name), <code>percent_add</code> (a peak-season increase) or <code>fixed_price</code> (<code>value</code> in pesewas).</>,
                <>Leave out <code>room_type</code> for every room type. Set <code>&quot;active&quot;: false</code> to pause an offer.</>,
                <>Offers don&apos;t stack: on a given night, an offer for that room type wins over one for every room type, then the newest wins.</>,
              ]} />
            </Section>

            <Section heading="Receiving bookings">
              <p>
                Ask the owner to add your URL under Settings → Webhooks, with the booking events and <code>enquiry.created</code>. Each delivery is a POST like this:
              </p>
              <Code>{`
POST https://your-system.example/beddilo
X-Beddilo-Event: booking.created
X-Beddilo-Signature: sha256=5d1c…

{
  "event": "booking.created",
  "tenant_id": "…",
  "timestamp": "2026-12-16T10:04:11Z",
  "data": {
    "booking_id": "8f0c…", "booking_ref": "BK-7Q2X",
    "status": "pending_payment", "source": "website",
    "category_id": "…", "room_id": null,
    "check_in_date": "2027-01-10", "check_out_date": "2027-01-12",
    "total_amount": 90000, "final_amount": 81000, "paid_amount": 0,
    "payment_status": "unpaid"
  }
}
`}</Code>
              <Bullets items={[
                <><strong>Check the signature:</strong> HMAC-SHA256 of the raw body with the endpoint&apos;s secret, in hex, after <code>sha256=</code>. Reject anything that doesn&apos;t match.</>,
                <><strong>Events:</strong> <code>booking.created</code>, <code>booking.confirmed</code>, <code>booking.cancelled</code>, <code>booking.checked_in</code>, <code>booking.checked_out</code>, <code>payment.received</code>, <code>enquiry.created</code>.</>,
                <>Delivery is at least once and retried with back-off: use <code>booking_id</code> to ignore repeats, and answer with any 2xx quickly.</>,
                <>A booking waiting for online payment is <code>pending_payment</code> and holds the room for 30 minutes; it becomes <code>confirmed</code> when paid, or is cancelled if not. Pay-at-property bookings start <code>confirmed</code>.</>,
              ]} />
              <p>Then fetch the booking for the guest&apos;s name and contact details, add it to your system, and acknowledge it:</p>
              <Code>{`
GET ${BASE}/bookings/BK-7Q2X

POST ${BASE}/bookings/BK-7Q2X/acknowledge
{ "external_ref": "RES-104233" }
`}</Code>
              <p>
                Acknowledging again with the same reference is fine. If a confirmed booking isn&apos;t acknowledged within the time the owner chose (10 minutes unless changed), the owner gets an SMS and email to add it by hand.
              </p>
              <p>
                No webhooks? Poll <code>GET /bookings?acknowledged=false</code>, or <code>GET /bookings?updated_since=…</code> with the last <code>updated_at</code> you saw (the response gives <code>next_updated_since</code> when there are more).
              </p>
            </Section>

            <Section heading="Cancelling from your system">
              <Code>{`
POST ${BASE}/bookings/BK-7Q2X/cancel
{ "reason": "Guest cancelled by phone" }
`}</Code>
              <p>
                The booking is cancelled on Beddilo as if staff did it: the guest and owner are told, <code>booking.cancelled</code> is sent, and the nights go back on the calendar. Bookings already checked in or out can&apos;t be cancelled. Refunds of online payments are handled by the owner.
              </p>
            </Section>

            <Section heading="Before you go live">
              <Bullets items={[
                <>Call <code>GET /property</code> with the key and match each room type to yours (or ask the owner to set your codes).</>,
                <>Send the calendar for at least the next 12 months, then send changes as they happen.</>,
                <>Set up the webhook, check signatures, and acknowledge a test booking.</>,
                <>Only then should the owner switch &ldquo;Who decides which rooms are free&rdquo; to their own system.</>,
              ]} />
              <p>
                Questions, or a system you&apos;d like us to support out of the box? Email <a href={`mailto:${CONTACT_EMAIL.support}`}>{CONTACT_EMAIL.support}</a>.
              </p>
            </Section>
          </div>
        </div>
      </main>
      <MarketplaceFooter />
    </div>
  )
}
