import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/admin'
import { XCircle } from 'lucide-react'
import { TenantAdminActions } from '@/components/admin/tenant-admin-actions'
import { TenantStatusBadge, businessTypeLabel, planLabel } from '@/components/admin/tenant-status'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DescriptionList } from '@/components/ui/description-list'
import { Alert } from '@/components/ui/alert'
import { EmptyState } from '@/components/ui/empty-state'
import { TBody, TD, TH, THead, TR, Table, TableCard } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { formatDate, formatNumber } from '@/lib/format'
import { humanizeStatus } from '@/lib/status'
import { memberIdentity, type MemberIdentity } from '@/lib/admin/member-identity'

export const metadata: Metadata = { title: 'Property — Platform admin' }

async function getTenant(id: string) {
  const admin = createAdminClient()

  const [
    { data: tenant },
    { count: roomCount },
    { count: occupantCount },
    { count: bookingCount },
    { data: totalRevenueData },
    { data: members },
    { count: activeCategoryCount },
  ] = await Promise.all([
    admin.from('tenants').select('*').eq('id', id).single(),
    admin.from('rooms').select('*', { count: 'exact', head: true }).eq('tenant_id', id),
    admin.from('occupants').select('*', { count: 'exact', head: true }).eq('tenant_id', id),
    admin.from('bookings').select('*', { count: 'exact', head: true }).eq('tenant_id', id),
    (admin as any).rpc('get_platform_booking_revenue_total', { p_tenant_id: id }),
    admin.from('tenant_members').select('user_id, role, is_active, joined_at').eq('tenant_id', id),
    // Marketplace visibility diagnostic — searchListings() requires at least
    // one active room category (inner join), so a tenant with zero here
    // never appears in the directory regardless of listed_publicly/status.
    admin.from('room_categories').select('*', { count: 'exact', head: true }).eq('tenant_id', id).eq('is_active', true),
  ])

  if (!tenant) return null

  const totalRevenue = Number(totalRevenueData ?? 0)

  // tenant_members has no name or email: read them from each member's
  // sign-in account. A failed lookup just leaves the account ID showing.
  const identities = new Map<string, MemberIdentity>()
  await Promise.all((members ?? []).slice(0, 100).map(async (m) => {
    try {
      const { data } = await admin.auth.admin.getUserById(m.user_id)
      identities.set(m.user_id, memberIdentity(data?.user))
    } catch {
      // leave unnamed
    }
  }))

  return {
    tenant,
    stats: {
      rooms: roomCount ?? 0,
      occupants: occupantCount ?? 0,
      bookings: bookingCount ?? 0,
      revenue: totalRevenue,
      activeCategories: activeCategoryCount ?? 0,
    },
    members: (members ?? []).map((m) => ({
      ...m,
      ...(identities.get(m.user_id) ?? { name: null, email: null }),
    })),
  }
}

const yesNo = (ok: boolean, yes: string, no: string) => (
  <span className={ok ? 'text-text-primary' : 'inline-flex items-center gap-1.5 font-medium text-danger'}>
    {!ok && <XCircle className="size-4" aria-hidden="true" />}
    {ok ? yes : no}
  </span>
)

/** Last 6 characters of an account ID: enough to tell members apart. */
const shortId = (id: string) => `…${id.slice(-6)}`

export default async function TenantAdminPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const data = await getTenant(id)
  if (!data) notFound()

  const { tenant, stats } = data
  // Display order only: owners first, then managers, then everyone else by join date.
  const ROLE_ORDER: Record<string, number> = { owner: 0, manager: 1 }
  const members = [...data.members].sort(
    (a, b) =>
      (ROLE_ORDER[a.role] ?? 2) - (ROLE_ORDER[b.role] ?? 2) || String(a.joined_at ?? '').localeCompare(String(b.joined_at ?? '')),
  )
  const visibleStatus = ['trial', 'active', 'trial_expired'].includes(tenant.status)
  const hiddenFromDirectory = !tenant.listed_publicly || stats.activeCategories === 0 || !visibleStatus

  return (
    <div className="w-full">
      <PageHeader
        breadcrumbs={[{ label: 'Properties', href: '/admin/tenants' }, { label: tenant.name }]}
        title={tenant.name}
        description={<span className="ref-number">{tenant.slug}</span>}
        meta={
          <>
            <Badge tone="neutral">{businessTypeLabel(tenant.business_type)}</Badge>
            <TenantStatusBadge status={tenant.status} />
          </>
        }
      />

      <StatStrip columns={4} className="mb-6 [@container(max-width:759px)]:[&>div]:grid-cols-6">
        <Stat label="Rooms" value={formatNumber(stats.rooms)} className="[@container(max-width:759px)]:col-span-2" />
        <Stat label="Occupants" value={formatNumber(stats.occupants)} className="[@container(max-width:759px)]:col-span-2" />
        {/* Narrow strip: Earned first at full width so amounts never clip, then Rooms, Occupants and Bookings 3-up (6-column grid). */}
        <Stat label="Bookings" value={formatNumber(stats.bookings)} className="[@container(max-width:759px)]:col-span-2" />
        <Stat
          label="Earned (all time)"
          value={<Money value={stats.revenue} />}
          className="[@container(max-width:759px)]:order-first [@container(max-width:759px)]:col-span-6"
        />
      </StatStrip>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle as="h2">Details</CardTitle>
            <CardDescription>Plan, billing and regional settings for this property.</CardDescription>
          </CardHeader>
          <CardContent>
            <DescriptionList
              items={[
                { label: 'Plan', value: planLabel(tenant.plan, tenant.business_type) },
                { label: 'Country', value: tenant.country ?? '—' },
                { label: 'Currency', value: tenant.currency ?? '—' },
                { label: 'Time zone', value: tenant.timezone ?? '—' },
                { label: 'Billing email', value: tenant.billing_email ?? '—' },
                { label: 'Joined Beddilo', value: formatDate(tenant.created_at) },
                ...(tenant.status === 'trial' || tenant.status === 'trial_expired'
                  ? [{ label: tenant.status === 'trial' ? 'Trial ends' : 'Trial ended', value: tenant.trial_ends_at ? formatDate(tenant.trial_ends_at) : '—' }]
                  : []),
              ]}
            />
          </CardContent>
        </Card>

        {/* Marketplace visibility diagnostic — the exact conditions
            lib/directory.ts's searchListings() checks, so a support/admin
            question like "why isn't this tenant showing up" can be answered
            from this page alone. */}
        <Card>
          <CardHeader>
            <CardTitle as="h2">Marketplace visibility</CardTitle>
            <CardDescription>What the public directory checks before it shows this property.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <DescriptionList
              items={[
                { label: 'Listed publicly', value: yesNo(tenant.listed_publicly, 'Yes', 'No') },
                { label: 'Online booking', value: yesNo(tenant.online_booking_enabled !== false, 'Enabled', 'Paused') },
                { label: 'Business type', value: businessTypeLabel(tenant.business_type) },
                ...(tenant.business_type === 'hotel'
                  ? [{ label: 'Marketplace category', value: <span className="capitalize">{tenant.accommodation_type}</span> }]
                  : []),
                {
                  label: 'Status',
                  value: yesNo(visibleStatus, `${humanizeStatus(tenant.status)}: can be shown`, `${humanizeStatus(tenant.status)}: hidden`),
                },
                {
                  label: 'Active room categories',
                  value: yesNo(stats.activeCategories > 0, String(stats.activeCategories), String(stats.activeCategories)),
                },
              ]}
            />
            {hiddenFromDirectory && (
              <Alert tone="danger">This property won&apos;t appear in the public directory until every row above is satisfied.</Alert>
            )}
            {tenant.online_booking_enabled === false && (
              <Alert tone="warning">
                Online booking is paused by the owner. The booking page shows no available rooms, whatever the
                listing visibility.
              </Alert>
            )}
          </CardContent>
        </Card>
      </div>

      <section aria-labelledby="members-heading" className="mt-8">
        <SectionHeader title={<span id="members-heading">Members ({members.length})</span>} />
        {members.length === 0 ? (
          <Card>
            <EmptyState size="sm" title="No members" description="Nobody has joined this property yet." />
          </Card>
        ) : (
          <>
            <TableCard className="hidden md:block">
              <Table caption="Members">
                <THead>
                  <TR>
                    <TH>Member</TH>
                    <TH>Joined</TH>
                    <TH>Active</TH>
                  </TR>
                </THead>
                <TBody>
                  {members.map((m) => (
                    <TR key={m.user_id}>
                      {/* Name and email from the member's account; the short account ID when neither is known. */}
                      <TD>
                        <span className="block font-medium">{m.name ?? m.email ?? humanizeStatus(m.role)}</span>
                        <span className="block text-text-tertiary" title={m.user_id}>
                          {[(m.name || m.email) ? humanizeStatus(m.role) : null, m.name ? m.email : null].filter(Boolean).join(' · ') || <span className="ref-number">Account {shortId(m.user_id)}</span>}
                        </span>
                      </TD>
                      <TD muted className="whitespace-nowrap" label="Joined">
                        {m.joined_at ? formatDate(m.joined_at) : '—'}
                      </TD>
                      <TD label="Active">
                        <StatusBadge status={m.is_active ? 'active' : 'inactive'} label={m.is_active ? 'Yes' : 'No'} />
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </TableCard>
            <div className="md:hidden">
              <ListGroup>
                {members.map((m) => (
                  <ListRow
                    key={m.user_id}
                    title={m.name ?? m.email ?? `${humanizeStatus(m.role)} · ${shortId(m.user_id)}`}
                    subtitle={[(m.name || m.email) ? humanizeStatus(m.role) : null, m.name ? m.email : null, `Joined ${m.joined_at ? formatDate(m.joined_at) : '—'}`].filter(Boolean).join(' · ')}
                    meta={<StatusBadge status={m.is_active ? 'active' : 'inactive'} />}
                  />
                ))}
              </ListGroup>
            </div>
          </>
        )}
      </section>

      {/* Actions (client component) */}
      <div className="mt-8">
        <TenantAdminActions
          tenantId={tenant.id}
          tenantSlug={tenant.slug}
          currentStatus={tenant.status}
          listedPublicly={tenant.listed_publicly}
          businessType={tenant.business_type}
          accommodationType={tenant.accommodation_type}
        />
      </div>
    </div>
  )
}
