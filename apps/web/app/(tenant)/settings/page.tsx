import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import {
  Bot, Building2, CalendarRange, CalendarSync, Cable, Code2, Globe, Inbox, KeyRound, Landmark,
  Link2, MapPin, MessageSquare, Bell, Newspaper, Palette, QrCode, Receipt, Store, Webhook, Percent,
} from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { Alert } from '@/components/ui/feedback'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DomainStatusLine } from '@/components/settings/domain-status-line'
import { getSettingsTenant, getPropertyNouns } from '@/components/settings/tenant-settings'

export const metadata: Metadata = { title: 'Settings' }
export const dynamic = 'force-dynamic'

/** Old tabbed URLs (/settings?tab=x) now live on their own routes. */
const TAB_ROUTES: Record<string, string> = {
  profile:       '/settings/profile',
  branding:      '/settings/branding',
  notifications: '/settings/notifications',
  security:      '/settings/security',
  listing:       '/settings/listing',
  digest:        '/settings/digest',
  billing:       '/settings/billing',
}

const PLAN_LABEL: Record<string, string> = {
  trial: 'Free trial',
  starter: 'Starter',
  growth: 'Growth',
  pro: 'Pro',
  hotel_starter: 'Starter',
  hotel_growth: 'Growth',
  hotel_pro: 'Pro',
}

function planLabel(plan: string | null | undefined) {
  if (!plan) return 'Starter'
  return PLAN_LABEL[plan] ?? plan.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const tab = typeof params.tab === 'string' ? params.tab : undefined
  if (tab && TAB_ROUTES[tab]) {
    const rest = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) {
      if (k === 'tab' || v === undefined) continue
      for (const one of Array.isArray(v) ? v : [v]) rest.append(k, one)
    }
    const qs = rest.toString()
    redirect(qs ? `${TAB_ROUTES[tab]}?${qs}` : TAB_ROUTES[tab])
  }

  const tenant = await getSettingsTenant()
  const { nounSingular } = await getPropertyNouns()
  const connected = !!tenant?.paystack_subaccount_code
  const onTrial = tenant?.status === 'trial'

  const on = <Badge tone="success" dot>On</Badge>
  const off = <Badge dot>Off</Badge>

  return (
    <>
      <PageHeader
        title="Settings"
        description={`Everything about how your ${nounSingular} runs on Beddilo, in one place.`}
      />

      {tenant && !connected && (
        <Alert
          tone="warning"
          title="Payouts aren’t set up yet"
          className="mb-6"
          action={
            <Button asChild size="sm">
              <Link href="/settings/payouts">Connect bank account</Link>
            </Button>
          }
        >
          Connect your bank account to accept online payments and turn on Paystack checkout. Until then guests pay at the front desk.
        </Alert>
      )}

      {!tenant && (
        <Alert tone="danger" title="We couldn’t load your settings" className="mb-6">
          Refresh the page. If it keeps happening, contact support.
        </Alert>
      )}

      <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6">
          <ListGroup title="Property">
            <ListRow href="/settings/profile" leading={<Building2 />} title="Profile" subtitle="Name, contact details and address" />
            <ListRow href="/settings/branding" leading={<Palette />} title="Branding" subtitle={<span className="whitespace-normal">Logo, colours, and the bank details guests can pay into by transfer</span>} />
            <ListRow
              href="/settings/listing"
              leading={<Store />}
              title="Public listing"
              subtitle={<span className="whitespace-normal">How you appear on the Beddilo marketplace</span>}
              meta={tenant ? (tenant.listed_publicly ?? true ? <Badge tone="success" dot>Listed</Badge> : <Badge dot>Hidden</Badge>) : undefined}
            />
            <ListRow href="/settings/website" leading={<Globe />} title="Website content" subtitle="Hero, about, gallery and questions" />
            <ListRow
              href="/settings/domain"
              leading={<Link2 />}
              title="Custom domain"
              subtitle={tenant?.custom_domain ? tenant.custom_domain : 'Use your own web address'}
              meta={tenant?.custom_domain ? <DomainStatusLine domain={tenant.custom_domain} /> : undefined}
            />
            <ListRow href="/settings/local-guide" leading={<MapPin />} title="Local guide" subtitle="Nearby places shown to guests" />
          </ListGroup>

          <ListGroup title="Bookings">
            <ListRow href="/settings/rates" leading={<CalendarRange />} title="Seasonal rates" subtitle="Date-range prices and promotions" />
            <ListRow href="/settings/calendar-sync" leading={<CalendarSync />} title="Calendar sync" subtitle="Stay in step with Airbnb and Booking.com" />
            <ListRow href="/settings/widget" leading={<Code2 />} title="Booking widget" subtitle="Take bookings on your own website" />
            <ListRow href="/settings/self-checkin" leading={<QrCode />} title="Self check-in" subtitle="A QR poster for the front desk" />
          </ListGroup>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <ListGroup title="Money">
            <ListRow
              href="/settings/payouts"
              leading={<Landmark />}
              title="Payouts"
              subtitle={<span className="whitespace-normal">The bank account that receives guest payments</span>}
              meta={tenant ? (connected ? <Badge tone="success" dot>Connected</Badge> : <Badge tone="warning" dot>Not connected</Badge>) : undefined}
            />
            <ListRow
              href="/settings/tax"
              leading={<Percent />}
              title="Tax and invoices"
              subtitle={<span className="whitespace-normal">TIN, VAT and the Tourism Levy on your invoices</span>}
              meta={tenant?.is_vat_registered && !tenant?.tin ? <Badge tone="warning" dot>Add TIN</Badge> : undefined}
            />
            <ListRow
              href="/settings/billing"
              leading={<Receipt />}
              title="Plan and billing"
              subtitle="Your Beddilo subscription"
              meta={tenant ? (onTrial ? <StatusBadge status="trial" /> : <Badge tone="neutral">{planLabel(tenant.plan)}</Badge>) : undefined}
            />
          </ListGroup>

          <ListGroup title="Messages">
            <ListRow href="/settings/notifications" leading={<Bell />} title="Notifications" subtitle="SMS, email, MoMo and push" />
            <ListRow href="/settings/notification-templates" leading={<MessageSquare />} title="Message templates" subtitle="The SMS and emails guests receive" />
            <ListRow
              href="/settings/digest"
              leading={<Newspaper />}
              title="Daily digest"
              subtitle="An evening summary for owners"
              meta={tenant ? (tenant.daily_digest_enabled ?? true ? on : off) : undefined}
            />
            <ListRow href="/settings/ai" leading={<Bot />} title="AI assistant" subtitle="Name, tone and what it can do" />
          </ListGroup>

          <ListGroup title="Connections">
            <ListRow href="/settings/integrations" leading={<Cable />} title="Integrations" subtitle="Connect your own booking system" />
            <ListRow href="/settings/webhooks" leading={<Webhook />} title="Webhooks" subtitle="Send events to other systems" />
            <ListRow href="/settings/enquiry-webhook" leading={<Inbox />} title="Enquiry form webhook" subtitle="Bring website enquiries into Beddilo" />
          </ListGroup>

          <ListGroup title="Account">
            <ListRow href="/settings/security" leading={<KeyRound />} title="Password and security" subtitle="Change your password" />
          </ListGroup>
        </div>
      </div>
    </>
  )
}
