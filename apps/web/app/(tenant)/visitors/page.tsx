import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { ChevronLeft, ChevronRight, SearchX, Users } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { formatDateTime, formatNumber, toISODate } from '@/lib/format'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Money } from '@/components/ui/money'
import { EmptyState } from '@/components/ui/feedback'
import { SearchInput } from '@/components/ui/filter-bar'
import { NativeSelect } from '@/components/ui/input'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { TBody, TD, TH, THead, TR, Table, TableCard } from '@/components/ui/table'
import { ExportCsvButton } from '@/components/accounting/export-csv-button'

export const metadata: Metadata = { title: 'Walk-in visitors' }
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
  const nameOf = (v: any) => [v.first_name, v.last_name].filter(Boolean).join(' ') || v.phone || 'Unnamed visitor'

  return (
    <div>
      <PageHeader
        title="Walk-in visitors"
        breadcrumbs={[{ label: 'Revenue points', href: '/revenue-points' }, { label: 'Walk-in visitors' }]}
        description="Everyone who has paid at a revenue point by QR code, one entry per phone number. Use it to reach regulars."
        actions={
          <ExportCsvButton
            filename={`walkin-visitors-${toISODate(new Date())}`}
            headers={['Name', 'Phone', 'Email', 'Type', 'Visits', 'Total spend (GHS)', 'First seen', 'Last seen']}
            rows={csvRows}
            label={`Export ${csvRows.length} for marketing`}
          />
        }
      />

      <form role="search" className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="w-full lg:max-w-xs">
          <SearchInput name="q" defaultValue={q} placeholder="Search name, phone or email" aria-label="Search visitors" />
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex">
          {rps.length > 0 && (
            <NativeSelect name="rp" defaultValue={rpId} aria-label="Revenue point" className="lg:w-52">
              <option value="">All revenue points</option>
              {rps.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </NativeSelect>
          )}
          <NativeSelect name="linked" defaultValue={linkedFilter} aria-label="Visitor type" className="lg:w-48">
            <option value="">Residents and guests</option>
            <option value="occupant">Residents only</option>
            <option value="guest">Outside guests only</option>
          </NativeSelect>
        </div>
        <div className="flex gap-2">
          <Button type="submit" variant="secondary" className="max-lg:flex-1">Apply</Button>
          {filtered && (
            <Button variant="ghost" asChild>
              <Link href="/visitors">Clear</Link>
            </Button>
          )}
        </div>
      </form>

      {visible.length === 0 ? (
        <Card>
          {filtered ? (
            <EmptyState
              icon={<SearchX />}
              title="No visitors match"
              description="Try another name or number, or clear the filters."
              action={<Button variant="secondary" asChild><Link href="/visitors">Clear filters</Link></Button>}
            />
          ) : (
            <EmptyState
              icon={<Users />}
              title="No walk-in visitors yet"
              description="Anyone who pays through a revenue point’s QR code will appear here."
            />
          )}
        </Card>
      ) : (
        <>
          <TableCard className="hidden md:block">
            <Table caption="Walk-in visitors">
              <THead>
                <TR>
                  <TH>Visitor</TH>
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

          <ListGroup inset className="md:hidden">
            {visible.map((v) => (
              <ListRow
                key={v.id}
                href={v.occupant_id ? `/occupants/${v.occupant_id}` : undefined}
                leading={<Avatar name={nameOf(v)} size="lg" />}
                title={nameOf(v)}
                subtitle={`${v.phone ?? ''}${v.phone ? ' · ' : ''}${formatNumber(v.visit_count ?? 0)} ${v.visit_count === 1 ? 'visit' : 'visits'}`}
                trailing={<Money value={v.total_spend ?? 0} />}
                meta={v.occupant_id ? <Badge tone="info" dot>Resident</Badge> : <Badge tone="neutral" dot>Guest</Badge>}
              />
            ))}
          </ListGroup>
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
