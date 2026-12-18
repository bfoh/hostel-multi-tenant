import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { ChevronLeft, ChevronRight, SearchX, Users } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { formatDate, formatDateTime, formatNumber, toISODate } from '@/lib/format'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Money } from '@/components/ui/money'
import { EmptyState } from '@/components/ui/feedback'
import { SearchInput } from '@/components/ui/filter-bar'
import { filterChipClass } from '@/components/ui/filter-chip'
import { LinkTabs } from '@/components/ui/tabs'
import { TBody, TD, TH, THead, TR, Table, TableCard } from '@/components/ui/table'
import { ExportCsvButton } from '@/components/accounting/export-csv-button'

export const metadata: Metadata = { title: 'Walk-in customers' }
export const dynamic = 'force-dynamic'

interface PageProps {
  searchParams: Promise<{ q?: string; cursor?: string; rp?: string; linked?: string }>
}

export default async function VisitorsPage({ searchParams }: PageProps) {
  const sp = await searchParams
  const q       = (sp.q ?? '').trim()
  const cursor  = sp.cursor ?? null
  const rpId    = sp.rp ?? ''
  const linkedFilter = sp.linked ?? '' // '', 'occupant', 'guest'

  const h        = await headers()
  const tenantId = h.get('x-tenant-id')
  if (!tenantId) notFound()

  const supabase = createAdminClient()

  // Revenue point list for the filter chips
  const { data: rpsRaw } = await supabase
    .from('revenue_points')
    .select('id, name, type')
    .eq('tenant_id', tenantId)
    .order('name')
  const rps = (rpsRaw ?? []) as any[]

  // If filtering by RP, prefetch the visitor IDs that have a sale at that RP
  let visitorIdsForRp: string[] | null = null
  if (rpId) {
    const { data } = await (supabase as any)
      .from('revenue_point_sales')
      .select('visitor_id')
      .eq('tenant_id', tenantId)
      .eq('revenue_point_id', rpId)
      .not('visitor_id', 'is', null)
      .limit(5000)
    visitorIdsForRp = Array.from(new Set(((data ?? []) as any[]).map((r) => r.visitor_id as string)))
    if (visitorIdsForRp.length === 0) visitorIdsForRp = ['00000000-0000-0000-0000-000000000000']
  }

  let query = supabase
    .from('revenue_point_visitors')
    .select('id, phone, first_name, last_name, email, occupant_id, visit_count, total_spend, first_seen_at, last_seen_at')
    .eq('tenant_id', tenantId)
    .order('last_seen_at', { ascending: false })
    .limit(51)

  if (q) {
    query = query.or(`phone.ilike.%${q}%,first_name.ilike.%${q}%,last_name.ilike.%${q}%,email.ilike.%${q}%`)
  }
  if (cursor) {
    query = query.lt('last_seen_at', cursor)
  }
  if (visitorIdsForRp) {
    query = query.in('id', visitorIdsForRp)
  }
  if (linkedFilter === 'occupant') {
    query = query.not('occupant_id', 'is', null)
  } else if (linkedFilter === 'guest') {
    query = query.is('occupant_id', null)
  }

  const { data: rowsRaw } = await query
  const rows: any[] = (rowsRaw as any[]) ?? []
  const hasMore = rows.length > 50
  const visible = hasMore ? rows.slice(0, 50) : rows
  const nextCursor = hasMore ? visible[visible.length - 1].last_seen_at : null

  // Paging keeps every filter: the next page used to drop the sales point
  // and resident/guest filters and show everyone.
  function pageHref(toCursor: string | null) {
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (rpId) params.set('rp', rpId)
    if (linkedFilter) params.set('linked', linkedFilter)
    if (toCursor) params.set('cursor', toCursor)
    const qs = params.toString()
    return qs ? `/visitors?${qs}` : '/visitors'
  }

  // Tabs and chips apply at once: each is a link to the same list with one
  // filter changed (paging starts again, the search is kept).
  function filterHref(next: { rp?: string; linked?: string }) {
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    const rp = next.rp ?? rpId
    const linked = next.linked ?? linkedFilter
    if (rp) params.set('rp', rp)
    if (linked) params.set('linked', linked)
    const qs = params.toString()
    return qs ? `/visitors?${qs}` : '/visitors'
  }

  // Full export — independent of page cursor, capped at 5000 for safety
  let exportQuery = (supabase as any)
    .from('revenue_point_visitors')
    .select('phone, first_name, last_name, email, occupant_id, visit_count, total_spend, first_seen_at, last_seen_at')
    .eq('tenant_id', tenantId)
    .order('last_seen_at', { ascending: false })
    .limit(5000)
  if (q) exportQuery = exportQuery.or(`phone.ilike.%${q}%,first_name.ilike.%${q}%,last_name.ilike.%${q}%,email.ilike.%${q}%`)
  if (visitorIdsForRp) exportQuery = exportQuery.in('id', visitorIdsForRp)
  if (linkedFilter === 'occupant') exportQuery = exportQuery.not('occupant_id', 'is', null)
  if (linkedFilter === 'guest')    exportQuery = exportQuery.is('occupant_id', null)
  const { data: exportRows } = await exportQuery
  const csvRows = ((exportRows ?? []) as any[]).map((v) => [
    [v.first_name, v.last_name].filter(Boolean).join(' '),
    v.phone ?? '',
    v.email ?? '',
    v.occupant_id ? 'resident' : 'guest',
    v.visit_count ?? 0,
    ((v.total_spend ?? 0) / 100).toFixed(2),
    v.first_seen_at ? new Date(v.first_seen_at).toISOString().slice(0, 10) : '',
    v.last_seen_at  ? new Date(v.last_seen_at).toISOString().slice(0, 10)  : '',
  ])

  const filtered = Boolean(q || rpId || linkedFilter)
  const nameOf = (v: any) => [v.first_name, v.last_name].filter(Boolean).join(' ') || v.phone || 'Unnamed customer'

  return (
    <div>
      <PageHeader
        title="Walk-in customers"
        breadcrumbs={[{ label: 'Revenue points', href: '/revenue-points' }, { label: 'Walk-in customers' }]}
        description="Everyone who has paid at a revenue point by QR code, one entry per phone number. Use it to reach regulars."
        actions={
          <ExportCsvButton
            filename={`walkin-customers-${toISODate(new Date())}`}
            headers={['Name', 'Phone', 'Email', 'Type', 'Visits', 'Total spend (GHS)', 'First seen', 'Last seen']}
            rows={csvRows}
            label={`Export ${csvRows.length} for marketing`}
          />
        }
      />

      <LinkTabs
        aria-label="Customer type"
        className="mb-4"
        active={filterHref({ linked: linkedFilter })}
        items={[
          { href: filterHref({ linked: '' }), label: 'Everyone' },
          { href: filterHref({ linked: 'occupant' }), label: 'Residents' },
          { href: filterHref({ linked: 'guest' }), label: 'Outside guests' },
        ]}
      />

      <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center">
        <form role="search" action="/visitors" className="w-full lg:max-w-xs">
          {rpId && <input type="hidden" name="rp" value={rpId} />}
          {linkedFilter && <input type="hidden" name="linked" value={linkedFilter} />}
          <SearchInput name="q" defaultValue={q} placeholder="Search name, phone or email" aria-label="Search customers" />
        </form>
        {rps.length > 0 && (
          <nav aria-label="Revenue point" className="scroll-fade-x no-scrollbar -mx-4 flex min-w-0 flex-1 items-center gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0 lg:[mask-image:none]">
            <Link href={filterHref({ rp: '' })} aria-current={!rpId ? 'page' : undefined} className={filterChipClass(!rpId)}>
              All points
            </Link>
            {rps.map((p) => (
              <Link key={p.id} href={filterHref({ rp: p.id })} aria-current={rpId === p.id ? 'page' : undefined} className={filterChipClass(rpId === p.id)}>
                {p.name}
              </Link>
            ))}
          </nav>
        )}
        {filtered && (
          <Button variant="ghost" className="shrink-0 self-start lg:self-auto" asChild>
            <Link href="/visitors">Clear filters</Link>
          </Button>
        )}
      </div>

      {visible.length === 0 ? (
        <Card>
          {filtered ? (
            <EmptyState
              icon={<SearchX />}
              title="No customers match"
              description="Try another name or number, or clear the filters."
              action={<Button variant="secondary" asChild><Link href="/visitors">Clear filters</Link></Button>}
            />
          ) : (
            <EmptyState
              icon={<Users />}
              title="No walk-in customers yet"
              description="Anyone who pays through a revenue point’s QR code will appear here."
            />
          )}
        </Card>
      ) : (
        <>
          <TableCard className="hidden md:block">
            <Table caption="Walk-in customers">
              <THead>
                <TR>
                  <TH>Customer</TH>
                  <TH>Contact</TH>
                  <TH align="right">Visits</TH>
                  <TH align="right">Total spend</TH>
                  <TH>Last seen</TH>
                  <TH>Type</TH>
                </TR>
              </THead>
              <TBody>
                {visible.map((v) => (
                  <TR key={v.id}>
                    <TD>
                      <div className="flex items-center gap-3">
                        <Avatar name={nameOf(v)} size="md" />
                        <span className="font-medium text-text-primary">{nameOf(v)}</span>
                      </div>
                    </TD>
                    <TD muted>
                      <a href={`tel:${v.phone}`} className="block hover:text-text-primary hover:underline">{v.phone}</a>
                      {v.email && <a href={`mailto:${v.email}`} className="block max-w-[16rem] truncate text-[13px] text-text-tertiary hover:underline">{v.email}</a>}
                    </TD>
                    <TD align="right">{formatNumber(v.visit_count ?? 0)}</TD>
                    <TD align="right"><Money value={v.total_spend ?? 0} /></TD>
                    <TD muted className="whitespace-nowrap">{v.last_seen_at ? formatDateTime(v.last_seen_at) : '—'}</TD>
                    <TD>
                      {v.occupant_id ? (
                        <Link href={`/occupants/${v.occupant_id}`} title="Open resident profile" className="inline-flex rounded-full hover:opacity-80 focus-visible:outline-offset-2">
                          <Badge tone="info" dot>Resident</Badge>
                        </Link>
                      ) : (
                        <Badge tone="neutral" dot>Guest</Badge>
                      )}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </TableCard>

          <ul className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface md:hidden">
            {visible.map((v) => (
              <li key={v.id} className="flex items-start gap-3 px-4 py-3">
                <Avatar name={nameOf(v)} size="lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 text-[15px] font-medium leading-5 text-text-primary">{nameOf(v)}</p>
                    <Money value={v.total_spend ?? 0} className="shrink-0 text-sm font-medium text-text-primary" />
                  </div>
                  {v.phone && (
                    <a href={`tel:${v.phone}`} className="mt-0.5 block whitespace-nowrap text-[13px] text-text-secondary">{v.phone}</a>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-text-tertiary">
                    {v.occupant_id ? (
                      <Link href={`/occupants/${v.occupant_id}`} className="inline-flex rounded-full">
                        <Badge tone="info" dot>Resident</Badge>
                      </Link>
                    ) : (
                      <Badge tone="neutral" dot>Guest</Badge>
                    )}
                    <span className="whitespace-nowrap">
                      {formatNumber(v.visit_count ?? 0)} {v.visit_count === 1 ? 'visit' : 'visits'}
                      {v.last_seen_at ? ` · last ${formatDate(v.last_seen_at, 'dayMonth')}` : ''}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {(nextCursor || cursor) && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between">
          {cursor ? (
            <Button variant="secondary" leadingIcon={<ChevronLeft />} asChild>
              <Link href={pageHref(null)}>First page</Link>
            </Button>
          ) : <span />}
          {nextCursor && (
            <Button variant="secondary" trailingIcon={<ChevronRight />} asChild>
              <Link href={pageHref(nextCursor)}>Next page</Link>
            </Button>
          )}
        </nav>
      )}
    </div>
  )
}
