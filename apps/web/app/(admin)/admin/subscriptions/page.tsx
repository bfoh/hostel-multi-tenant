import type { Metadata } from 'next'
import { CreditCard } from 'lucide-react'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { StatusBadge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { RowLink, TBody, TD, TH, THead, TR, Table, TableCard } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { formatDate, formatNumber } from '@/lib/format'
import { createAdminClient } from '@/lib/supabase/admin'

export const metadata: Metadata = { title: 'Subscriptions — Platform admin' }
export const dynamic = 'force-dynamic'

type SubStatus = 'active' | 'trialing' | 'past_due' | 'canceled' | 'incomplete'

interface Row {
  id: string
  tenant_id: string
  plan_name: string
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
      id, tenant_id, plan_name, amount, currency, status,
      next_payment_at, current_period_end, canceled_at,
      created_at, paystack_subscription_code,
      tenants(name, slug)
    `)
    .order('created_at', { ascending: false })
    .limit(200)
  return ((data as unknown) as Row[]) ?? []
}

export default async function AdminSubscriptionsPage() {
  const subs = await getSubscriptions()

  const counts = subs.reduce<Record<string, number>>((acc, s) => {
    acc[s.status] = (acc[s.status] ?? 0) + 1
    return acc
  }, {})
  const mrr = subs
    .filter((s) => s.status === 'active' || s.status === 'trialing')
    .reduce((n, s) => n + s.amount, 0)
  const pastDue = counts.past_due ?? 0

  return (
    <div className="mx-auto max-w-page">
      <PageHeader
        title="Subscriptions"
        description="Every property's subscription to Beddilo (Flow A)."
      />

      <StatStrip columns={4} className="mb-6">
        <Stat label="Active" value={formatNumber(counts.active ?? 0)} />
        <Stat label="Trialing" value={formatNumber(counts.trialing ?? 0)} />
        <Stat label="Past due" value={formatNumber(pastDue)} tone={pastDue > 0 ? 'danger' : 'default'} />
        <Stat label="Monthly recurring" value={<Money value={mrr} />} hint="Active and trialing" />
      </StatStrip>

      <SectionHeader title={`All subscriptions (${subs.length})`} />
      {subs.length === 0 ? (
        <Card>
          <EmptyState icon={<CreditCard />} title="No subscriptions yet" description="They appear here when a property picks a plan." />
        </Card>
      ) : (
        <>
          <TableCard className="hidden md:block">
            <Table caption="Subscriptions">
              <THead>
                <TR>
                  <TH>Property</TH>
                  <TH>Plan</TH>
                  <TH align="right">Amount</TH>
                  <TH>Status</TH>
                  <TH>Next payment</TH>
                  <TH className="hidden lg:table-cell">Paystack code</TH>
                </TR>
              </THead>
              <TBody>
                {subs.map((s) => (
                  <TR key={s.id} href={`/admin/tenants/${s.tenant_id}`}>
                    <TD>
                      <RowLink href={`/admin/tenants/${s.tenant_id}`}>{s.tenants?.name ?? '—'}</RowLink>
                      <span className="ref-number block text-text-tertiary">{s.tenants?.slug ?? ''}</span>
                    </TD>
                    <TD className="capitalize">{s.plan_name}</TD>
                    <TD align="right">
                      <Money value={s.amount} currency={s.currency} />
                    </TD>
                    <TD>
                      <StatusBadge status={s.status} />
                    </TD>
                    <TD muted className="whitespace-nowrap">{s.next_payment_at ? formatDate(s.next_payment_at) : '—'}</TD>
                    <TD className="ref-number hidden text-text-tertiary lg:table-cell">
                      {s.paystack_subscription_code?.slice(0, 16) ?? '—'}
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
                  title={s.tenants?.name ?? '—'}
                  subtitle={`${s.plan_name}${s.next_payment_at ? ` · next ${formatDate(s.next_payment_at)}` : ''}`}
                  trailing={<Money value={s.amount} currency={s.currency} />}
                  meta={<StatusBadge status={s.status} />}
                />
              ))}
            </ListGroup>
          </div>
        </>
      )}
    </div>
  )
}
