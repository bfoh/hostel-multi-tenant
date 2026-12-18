import type { Metadata } from 'next'
import Link from 'next/link'
import { Building2 } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { TenantStatusBadge, businessTypeLabel, planLabel } from '@/components/admin/tenant-status'
import { PageHeader } from '@/components/ui/page-header'
import { SearchInput } from '@/components/ui/filter-bar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { RowLink, TBody, TD, TH, THead, TR, Table, TableCard } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { formatDate } from '@/lib/format'
import { filterChipClass } from '@/components/ui/filter-chip'

export const metadata: Metadata = { title: 'Properties — Platform admin' }

async function getTenants(search: string, status: string, type: string) {
  const admin = createAdminClient()

  let query = admin
    .from('tenants')
    .select('id, name, slug, status, plan, business_type, created_at, trial_ends_at, billing_email')
    .order('created_at', { ascending: false })

  if (status && status !== 'all') {
    query = query.eq('status', status as any)
  }
  if (type && type !== 'all') {
    query = query.eq('business_type', type as any)
  }
  if (search) {
    query = query.ilike('name', `%${search}%`)
  }

  const { data } = await query.limit(100)
  return data ?? []
}

// Shared, server-safe chip style (44 px on phones)
const chip = (active: boolean) => filterChipClass(active)

export default async function AdminTenantsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; type?: string }>
}) {
  const { q = '', status = 'all', type = 'all' } = await searchParams
  const tenants = await getTenants(q, status, type)
  // A column where every row is empty only adds noise.
  const anyBillingEmail = tenants.some((t) => t.billing_email)

  const STATUS_FILTERS = [
    { value: 'all',           label: 'All' },
    { value: 'trial',         label: 'Trial' },
    { value: 'trial_expired', label: 'Trial expired' },
    { value: 'active',        label: 'Active' },
    { value: 'suspended',     label: 'Suspended' },
    { value: 'cancelled',     label: 'Cancelled' },
  ]

  const TYPE_FILTERS = [
    { value: 'all',    label: 'All verticals' },
    { value: 'hostel', label: 'Hostels' },
    { value: 'hotel',  label: 'Hotels' },
  ]

  const statusHref = (v: string) =>
    `/admin/tenants?status=${v}${type !== 'all' ? `&type=${type}` : ''}${q ? `&q=${encodeURIComponent(q)}` : ''}`
  const typeHref = (v: string) =>
    `/admin/tenants?type=${v}${status !== 'all' ? `&status=${status}` : ''}${q ? `&q=${encodeURIComponent(q)}` : ''}`

  const filtered = Boolean(q) || status !== 'all' || type !== 'all'

  return (
    <div className="w-full">
      <PageHeader
        title="Properties"
        description={
          <>
            <span className="num">{tenants.length}</span> {tenants.length === 1 ? 'result' : 'results'}
            {tenants.length === 100 ? ' (showing the newest 100)' : ''}
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-3">
        <form method="GET" role="search" className="w-full lg:max-w-sm">
          <SearchInput name="q" defaultValue={q} placeholder="Search by name" aria-label="Search properties by name" />
          {status !== 'all' && <input type="hidden" name="status" value={status} />}
          {type !== 'all' && <input type="hidden" name="type" value={type} />}
        </form>
        <div className="no-scrollbar scroll-fade-x -mx-4 flex items-center gap-2 overflow-x-auto px-4 pr-8 lg:mx-0 lg:flex-wrap lg:px-0 lg:pr-0">
          <nav aria-label="Filter by status" className="flex items-center gap-2">
            {STATUS_FILTERS.map((f) => {
              const on = status === f.value || (f.value === 'all' && !status)
              return (
                <Link key={f.value} href={statusHref(f.value)} aria-current={on ? 'page' : undefined} className={chip(on)}>
                  {f.label}
                </Link>
              )
            })}
          </nav>
          <span className="mx-1 h-6 w-px shrink-0 bg-border" aria-hidden="true" />
          <nav aria-label="Filter by vertical" className="flex items-center gap-2">
            {TYPE_FILTERS.map((f) => {
              const on = type === f.value || (f.value === 'all' && !type)
              return (
                <Link key={f.value} href={typeHref(f.value)} aria-current={on ? 'page' : undefined} className={chip(on)}>
                  {f.label}
                </Link>
              )
            })}
          </nav>
        </div>
      </div>

      {tenants.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Building2 />}
            title="No properties found"
            description={filtered ? 'Try another name or clear the filters.' : 'Properties appear here when owners sign up.'}
            action={
              filtered ? (
                <Button variant="secondary" asChild>
                  <Link href="/admin/tenants">Clear filters</Link>
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          <TableCard className="hidden md:block">
            <Table caption="Properties">
              <THead>
                <TR>
                  <TH>Property</TH>
                  <TH>Vertical</TH>
                  <TH>Plan</TH>
                  <TH>Status</TH>
                  {anyBillingEmail && <TH className="hidden lg:table-cell">Billing email</TH>}
                  <TH>Joined</TH>
                </TR>
              </THead>
              <TBody>
                {tenants.map((t) => (
                  <TR key={t.id} href={`/admin/tenants/${t.id}`}>
                    <TD>
                      <RowLink href={`/admin/tenants/${t.id}`}>{t.name}</RowLink>
                      <span className="ref-number block text-text-tertiary">{t.slug}</span>
                    </TD>
                    <TD muted>{businessTypeLabel(t.business_type)}</TD>
                    <TD muted>{planLabel(t.plan, t.business_type)}</TD>
                    <TD>
                      <TenantStatusBadge status={t.status} />
                    </TD>
                    {anyBillingEmail && (
                      <TD muted className="hidden max-w-[14rem] truncate lg:table-cell" label="Billing email">
                        {t.billing_email ?? '—'}
                      </TD>
                    )}
                    <TD muted className="whitespace-nowrap">
                      {formatDate(t.created_at)}
                      {/* Only trials have a meaningful end date; paying properties keep an old one */}
                      {t.trial_ends_at && t.status === 'trial' && (
                        <span className="block text-xs text-text-tertiary">Trial ends {formatDate(t.trial_ends_at)}</span>
                      )}
                      {t.trial_ends_at && t.status === 'trial_expired' && (
                        <span className="block text-xs text-text-tertiary">Trial ended {formatDate(t.trial_ends_at)}</span>
                      )}
                    </TD>
                  </TR>
                ))}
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
                  subtitle={`${planLabel(t.plan, t.business_type)} · Joined ${formatDate(t.created_at)}`}
                  meta={<TenantStatusBadge status={t.status} />}
                />
              ))}
            </ListGroup>
          </div>
        </>
      )}
    </div>
  )
}
