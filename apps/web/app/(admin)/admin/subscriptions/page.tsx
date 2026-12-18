import type { Metadata } from 'next'
import { CreditCard } from 'lucide-react'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { StatusBadge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { BootstrapPlansButton } from '@/components/admin/bootstrap-plans-button'
import { EmptyState } from '@/components/ui/empty-state'
import { RowLink, TBody, TD, TH, THead, TR, Table, TableCard } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { formatDate, formatNumber } from '@/lib/format'
import { createAdminClient } from '@/lib/supabase/admin'
import { planLabel } from '@/components/admin/tenant-status'
import { monthlyRecurringIncome } from '@/lib/billing-mrr'

export const metadata: Metadata = { title: 'Plans — Platform admin' }
export const dynamic = 'force-dynamic'

type SubStatus = 'active' | 'trialing' | 'past_due' | 'canceled' | 'incomplete'

interface Row {
  id: string
  tenant_id: string
  plan_name: string
  billing_interval: string | null
  amount: number
  currency: string
  status: SubStatus
  next_payment_at: string | null
  current_period_end: string | null
  canceled_at: string | null
  created_at: string
  paystack_subscription_code: string | null
  tenants: { name: string; slug: string } | null
}

async function getSubscriptions(): Promise<Row[]> {
  const admin = createAdminClient()
  const { data } = await admin
    .from('tenant_subscriptions')
    .select(`
      id, tenant_id, plan_name, billing_interval, amount, currency, status,
      next_payment_at, current_period_end, canceled_at,
      created_at, paystack_subscription_code,
      tenants(name, slug)
    `)
    .order('created_at', { ascending: false })
    .limit(200)
  return ((data as unknown) as Row[]) ?? []
}

/** "26 Dec": phone rows have room for the day and month only. */
function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Accra' })
}

export default async function AdminSubscriptionsPage() {
  const subs = await getSubscriptions()

  const counts = subs.reduce<Record<string, number>>((acc, s) => {
    acc[s.status] = (acc[s.status] ?? 0) + 1
    return acc
  }, {})
  // Paying subscriptions only, each spread over its billing period (trials
  // used to count, and a yearly plan counted its full price every month).
  const mrr = monthlyRecurringIncome(subs)
  const pastDue = counts.past_due ?? 0

  return (
    <div className="w-full">
      <PageHeader
        title="Plans"
        description="Each property’s plan and billing status, billed through Paystack."
      />

      <StatStrip columns={4} className="mb-6">
        <Stat label="Active" value={formatNumber(counts.active ?? 0)} hint={(counts.active ?? 0) > 0 ? 'Paying now' : 'None paying yet'} />
        <Stat label="On trial" value={formatNumber(counts.trialing ?? 0)} hint={(counts.trialing ?? 0) > 0 ? 'Not billed yet' : 'None on trial'} />
        <Stat
          label="Past due"
          value={formatNumber(pastDue)}
          tone={pastDue > 0 ? 'danger' : 'default'}
          hint={pastDue > 0 ? 'Last payment failed' : 'None overdue'}
        />
        <Stat label="Monthly recurring" value={<Money value={mrr} />} hint="Paying plans only, per month" />
      </StatStrip>

      <SectionHeader title={`Billing by property (${subs.length})`} />
      {subs.length === 0 ? (
        <Card>
          <EmptyState icon={<CreditCard />} title="No properties on a paid plan yet" description="They appear here when a property picks a plan." />
        </Card>
      ) : (
        <>
          <TableCard className="hidden md:block">
            <Table caption="Billing by property">
              <THead>
                <TR>
                  <TH>Property</TH>
                  <TH>Plan</TH>
                  <TH align="right">Amount</TH>
                  <TH>Status</TH>
                  <TH>Next payment</TH>
                  <TH className="hidden lg:table-cell">Paystack reference</TH>
                </TR>
              </THead>
              <TBody>
                {subs.map((s) => (
                  <TR key={s.id} href={`/admin/tenants/${s.tenant_id}`}>
                    <TD>
                      <RowLink href={`/admin/tenants/${s.tenant_id}`}>{s.tenants?.name ?? `Unknown property (ID …${s.tenant_id.slice(-6)})`}</RowLink>
                      <span className="ref-number block text-text-tertiary">{s.tenants?.slug ?? ''}</span>
                    </TD>
                    <TD>{planLabel(s.plan_name)}</TD>
                    <TD align="right">
                      <Money value={s.amount} currency={s.currency} />
                    </TD>
                    <TD>
                      <StatusBadge status={s.status} />
                    </TD>
                    <TD muted className="whitespace-nowrap">{s.next_payment_at ? formatDate(s.next_payment_at) : '—'}</TD>
                    <TD className="ref-number hidden text-text-tertiary lg:table-cell">
                      {s.paystack_subscription_code?.slice(0, 16) ?? <span className="font-sans">—</span>}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </TableCard>
          <div className="md:hidden">
            <ListGroup>
              {subs.map((s) => (
                <ListRow
                  key={s.id}
                  href={`/admin/tenants/${s.tenant_id}`}
                  title={s.tenants?.name ?? `Unknown property (ID …${s.tenant_id.slice(-6)})`}
                  subtitle={`${planLabel(s.plan_name)}${s.next_payment_at ? ` · next ${shortDate(s.next_payment_at)}` : ''}`}
                  trailing={<Money value={s.amount} currency={s.currency} />}
                  meta={<StatusBadge status={s.status} />}
                />
              ))}
            </ListGroup>
          </div>
        </>
      )}

      {/* One-time Paystack setup lives here, next to the plans it creates, not on the overview. */}
      <section aria-labelledby="plans-setup-heading" className="mt-8 max-w-form">
        <SectionHeader title={<span id="plans-setup-heading">Plans in Paystack</span>} />
        <Card>
          <CardHeader>
            <CardTitle as="h3">Subscription plans</CardTitle>
            <CardDescription>
              One-time setup: creates the 16 plans owners subscribe to. Starter and Growth for hostels, Hotel Starter
              and Hotel Growth for hotels, each billed monthly, quarterly, every 6 months or yearly. Safe to run again:
              plans that already exist are skipped.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BootstrapPlansButton />
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
