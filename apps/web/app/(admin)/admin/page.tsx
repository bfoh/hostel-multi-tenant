import type { Metadata } from 'next'
import Link from 'next/link'
import { createAdminClient } from '@/lib/supabase/admin'
import { ArrowRight } from 'lucide-react'
import { TenantStatusBadge, planLabel } from '@/components/admin/tenant-status'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { Button } from '@/components/ui/button'
import { RowLink, TBody, TD, TH, THead, TR, Table, TableCard, TableMessageRow } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { formatDate, formatNumber } from '@/lib/format'

export const metadata: Metadata = { title: 'Platform overview — Platform admin' }

async function getPlatformStats() {
  const admin = createAdminClient()

  const [
    { count: totalTenants },
    { count: activeTenants },
    { count: trialTenants },
    { count: trialExpiredTenants },
    { count: suspendedTenants },
    { count: totalRooms },
    { count: totalBookings },
    { data: totalRevenueData },
  ] = await Promise.all([
    admin.from('tenants').select('*', { count: 'exact', head: true }),
    admin.from('tenants').select('*', { count: 'exact', head: true }).eq('status', 'active'),
    admin.from('tenants').select('*', { count: 'exact', head: true }).eq('status', 'trial'),
    admin.from('tenants').select('*', { count: 'exact', head: true }).eq('status', 'trial_expired'),
    admin.from('tenants').select('*', { count: 'exact', head: true }).eq('status', 'suspended'),
    admin.from('rooms').select('*', { count: 'exact', head: true }),
    admin.from('bookings').select('*', { count: 'exact', head: true }),
    (admin as any).rpc('get_platform_booking_revenue_total', { p_tenant_id: null }),
  ])

  const totalRevenue = Number(totalRevenueData ?? 0)

  return {
    totalTenants: totalTenants ?? 0,
    activeTenants: activeTenants ?? 0,
    trialTenants: trialTenants ?? 0,
    trialExpiredTenants: trialExpiredTenants ?? 0,
    suspendedTenants: suspendedTenants ?? 0,
    totalRooms: totalRooms ?? 0,
    totalBookings: totalBookings ?? 0,
    totalRevenue,
  }
}

async function getRecentTenants() {
  const admin = createAdminClient()
  const { data } = await admin
    .from('tenants')
    .select('id, name, slug, status, plan, created_at')
    .order('created_at', { ascending: false })
    .limit(10)
  return data ?? []
}

export default async function AdminOverviewPage() {
  const [stats, tenants] = await Promise.all([getPlatformStats(), getRecentTenants()])

  return (
    <div className="w-full">
      <PageHeader title="Platform overview" description="Live numbers across every property on Beddilo." />

      <h2 className="sr-only">Properties</h2>
      <StatStrip columns={4} className="mb-4">
        <Stat label="Properties" value={formatNumber(stats.totalTenants)} hint={stats.totalTenants > 0 ? `${formatNumber(stats.activeTenants)} out of trial` : undefined} href="/admin/tenants" />
        <Stat label="On trial" value={formatNumber(stats.trialTenants)} hint={stats.trialTenants > 0 ? 'Trial running' : 'None on trial'} href="/admin/tenants?status=trial" />
        <Stat
          label="Trial expired"
          value={formatNumber(stats.trialExpiredTenants)}
          hint={stats.trialExpiredTenants > 0 ? 'Lapsed, still listed' : 'None lapsed'}
          tone={stats.trialExpiredTenants > 0 ? 'warning' : 'default'}
          href="/admin/tenants?status=trial_expired"
        />
        <Stat
          label="Suspended"
          value={formatNumber(stats.suspendedTenants)}
          hint={stats.suspendedTenants > 0 ? 'Need attention' : 'None suspended'}
          tone={stats.suspendedTenants > 0 ? 'danger' : 'default'}
          href="/admin/tenants?status=suspended"
        />
      </StatStrip>
      <h2 className="sr-only">Activity</h2>
      <StatStrip columns={3} className="mb-8">
        <Stat label="Rooms" value={formatNumber(stats.totalRooms)} hint="Across all properties" />
        <Stat label="Bookings" value={formatNumber(stats.totalBookings)} hint="All time" />
        <Stat
          label="Earned (all time)"
          value={<Money value={stats.totalRevenue} />}
          hint="Booking income, all properties"
          className="[@container(max-width:599px)]:col-span-2"
        />
      </StatStrip>

      <div>
        <section aria-labelledby="recent-heading" className="min-w-0">
          <SectionHeader
            title={<span id="recent-heading">Newest properties</span>}
            actions={
              <Button variant="link" size="sm" asChild trailingIcon={<ArrowRight aria-hidden="true" />}>
                <Link href="/admin/tenants">View all</Link>
              </Button>
            }
          />
          <TableCard className="hidden md:block">
            <Table caption="Newest properties">
              <THead>
                <TR>
                  <TH>Property</TH>
                  <TH>Plan</TH>
                  <TH>Status</TH>
                  <TH>Joined</TH>
                </TR>
              </THead>
              <TBody>
                {tenants.length === 0 ? (
                  <TableMessageRow colSpan={4}>No properties yet</TableMessageRow>
                ) : (
                  tenants.map((t) => (
                    <TR key={t.id} href={`/admin/tenants/${t.id}`}>
                      <TD>
                        <RowLink href={`/admin/tenants/${t.id}`}>{t.name}</RowLink>
                        <span className="ref-number block text-text-tertiary">{t.slug}</span>
                      </TD>
                      <TD muted>{planLabel(t.plan)}</TD>
                      <TD>
                        <TenantStatusBadge status={t.status} />
                      </TD>
                      <TD muted className="whitespace-nowrap">{formatDate(t.created_at)}</TD>
                    </TR>
                  ))
                )}
              </TBody>
            </Table>
          </TableCard>
          <div className="md:hidden">
            <ListGroup>
              {tenants.map((t) => (
                <ListRow
                  key={t.id}
                  href={`/admin/tenants/${t.id}`}
                  title={t.name}
                  subtitle={`${planLabel(t.plan)} · Joined ${formatDate(t.created_at)}`}
                  meta={<TenantStatusBadge status={t.status} />}
                />
              ))}
            </ListGroup>
          </div>
        </section>

      </div>
    </div>
  )
}
