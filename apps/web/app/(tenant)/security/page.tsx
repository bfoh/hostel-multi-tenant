import type { Metadata } from 'next'
import Link from 'next/link'
import { AlertTriangle, Eye, KeyRound, LogOut, MoreHorizontal, Package, UserX } from 'lucide-react'

import { getVisitorLogPage, getIncidentReportsPage, getLostFoundItemsPage, getSecurityStats } from '@/lib/data/security'
import { formatDate, formatTime } from '@/lib/format'
import { PageHeader } from '@/components/ui/page-header'
import { Button, IconButton } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/feedback'
import { SearchInput } from '@/components/ui/filter-bar'
import { Stat, StatStrip } from '@/components/ui/stat'
import { LinkTabs } from '@/components/ui/tabs'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { TBody, TD, TH, THead, TR, Table, TableCard } from '@/components/ui/table'
import { ListPagination } from '@/components/ui/list-pagination'
import { VisitorCheckIn } from '@/components/security/visitor-checkin'
import { ReportIncidentButton } from '@/components/security/report-incident-button'
import { LogLostFoundButton } from '@/components/security/log-lost-found-button'
import { VisitorPassButton } from '@/components/security/visitor-pass-button'

export const metadata: Metadata = { title: 'Security' }

type Tone = 'danger' | 'warning' | 'neutral'
const SEVERITY: Record<string, { tone: Tone; label: string }> = {
  low:      { tone: 'neutral', label: 'Low' },
  medium:   { tone: 'neutral', label: 'Medium' },
  high:     { tone: 'warning', label: 'High' },
  critical: { tone: 'danger',  label: 'Critical' },
}
const severityOf = (s: string | null | undefined) => SEVERITY[s ?? ''] ?? { tone: 'neutral' as Tone, label: sentence(s) || 'Unrated' }

const SEARCH_HINT: Record<string, string> = {
  visitors:  'Search visitors',
  incidents: 'Search incidents',
  lostfound: 'Search items',
}

function sentence(s: string | null | undefined) {
  if (!s) return ''
  const t = s.replace(/[_-]+/g, ' ').trim()
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** "Room A-101", but leave places like "Front desk" as they are. */
function roomLabel(r: string | null | undefined) {
  if (!r) return null
  return /\d/.test(r) ? `Room ${r}` : r
}

/** When it happened; older reports may only carry the time they were logged. */
const incidentAt = (inc: any): string | null => inc.occurred_at ?? inc.reported_at ?? inc.created_at ?? null

/** One format for every time on this page: "18 Dec, 15:00". */
function when(iso: string | null | undefined) {
  if (!iso) return '—'
  return `${formatDate(iso, 'dayMonth')}, ${formatTime(iso)}`
}

export default async function SecurityPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string; page?: string }>
}) {
  const { tab = 'visitors', q = '', page: rawPage = '1' } = await searchParams
  const page = Number.parseInt(rawPage, 10) || 1
  const emptyPage = { rows: [], total: 0, page: 1, pageSize: 100 }

  const [stats, visitorPage, incidentPage, lostFoundPage] = await Promise.all([
    getSecurityStats(),
    tab === 'visitors'  ? getVisitorLogPage({ search: q, page }) : Promise.resolve(emptyPage),
    tab === 'incidents' ? getIncidentReportsPage({ search: q, page }) : Promise.resolve(emptyPage),
    tab === 'lostfound' ? getLostFoundItemsPage({ search: q, page }) : Promise.resolve(emptyPage),
  ])
  const visitors = visitorPage.rows
  const incidents = incidentPage.rows
  const lostFound = lostFoundPage.rows
  const activePage = tab === 'incidents' ? incidentPage : tab === 'lostfound' ? lostFoundPage : visitorPage

  const tabHref = (id: string) => `/security?tab=${id}`
  const primary =
    tab === 'incidents' ? <ReportIncidentButton /> : tab === 'lostfound' ? <LogLostFoundButton /> : <VisitorCheckIn />

  const clear = q ? (
    <Button variant="secondary" asChild>
      <Link href={tabHref(tab)}>Clear search</Link>
    </Button>
  ) : undefined

  return (
    <div>
      <PageHeader
        title="Security"
        description="Visitors on site, incident reports and lost property."
        actions={
          <>
            <Button variant="secondary" leadingIcon={<UserX />} asChild>
              <Link href="/security/blacklist">Blacklist</Link>
            </Button>
            <Button variant="secondary" leadingIcon={<KeyRound />} asChild>
              <Link href="/security/keys">Keys</Link>
            </Button>
            {primary}
          </>
        }
        mobileActions={
          <div className="flex w-full items-center gap-2">
            <div className="flex min-w-0 flex-1 [&>button]:w-full">{primary}</div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton label="More security pages" icon={<MoreHorizontal />} variant="secondary" className="size-11" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem asChild>
                  <Link href="/security/blacklist">
                    <UserX />
                    <span className="flex-1">Blacklist</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/security/keys">
                    <KeyRound />
                    <span className="flex-1">Keys</span>
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        }
      />

      <StatStrip columns={4} className="mb-6">
        <Stat label="Visitors today" value={stats.todayVisitors} hint="Checked in since midnight" />
        <Stat label="On site now" value={stats.activeVisitors} hint={stats.activeVisitors ? 'Not yet checked out' : 'Everyone has left'} />
        <Stat
          label="Incidents today"
          value={stats.todayIncidents}
          tone={stats.criticalIncidents > 0 ? 'danger' : 'default'}
          hint={stats.criticalIncidents > 0 ? `${stats.criticalIncidents} critical` : 'None critical'}
        />
        <Stat label="Unclaimed items" value={stats.unclaimedItems} hint={stats.unclaimedItems ? 'Waiting to be collected' : 'Nothing waiting'} />
      </StatStrip>

      <LinkTabs
        aria-label="Security records"
        className="mb-4"
        active={tabHref(['incidents', 'lostfound'].includes(tab) ? tab : 'visitors')}
        items={[
          { href: tabHref('visitors'), label: 'Visitor log' },
          { href: tabHref('incidents'), label: 'Incidents' },
          { href: tabHref('lostfound'), label: 'Lost and found' },
        ]}
      />

      <form action="/security" role="search" className="mb-4 w-full lg:max-w-sm">
        <input type="hidden" name="tab" value={tab} />
        <SearchInput name="q" defaultValue={q} placeholder={SEARCH_HINT[tab] ?? SEARCH_HINT.visitors} aria-label="Search security records" />
      </form>

      {/* ── Visitors ─────────────────────────────────────────────── */}
      {tab !== 'incidents' && tab !== 'lostfound' && (
        visitors.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Eye />}
              title={q ? 'No visitors match your search' : 'No visitors logged yet'}
              description={q ? 'Try a name, phone number or room.' : 'Check visitors in at the gate so you always know who is on site.'}
              action={q ? clear : <VisitorCheckIn />}
            />
          </Card>
        ) : (
          <>
            <TableCard className="hidden md:block">
              <Table caption="Visitor log">
                <THead>
                  <TR>
                    <TH>Visitor</TH>
                    <TH>Purpose</TH>
                    <TH>Visiting</TH>
                    <TH>Checked in</TH>
                    <TH>Status</TH>
                    <TH align="right"><span className="sr-only">Check out and pass</span></TH>
                  </TR>
                </THead>
                <TBody>
                  {visitors.map((v) => (
                    <TR key={v.id}>
                      <TD>
                        <span className="block font-medium text-text-primary">{v.visitor_name}</span>
                        {v.visitor_phone && <span className="block text-[13px] text-text-tertiary">{v.visitor_phone}</span>}
                      </TD>
                      <TD muted>{sentence(v.purpose) || '—'}</TD>
                      <TD muted>
                        {v.host_name ?? '—'}
                        {v.room_number && <span className="block whitespace-nowrap text-[13px] text-text-tertiary">{roomLabel(v.room_number)}</span>}
                      </TD>
                      <TD muted className="whitespace-nowrap">{when(v.check_in_at)}</TD>
                      <TD className="whitespace-nowrap">
                        {v.check_out_at ? (
                          <span className="text-text-secondary">Left {when(v.check_out_at)}</span>
                        ) : (
                          <StatusBadge status="active" label="On site" />
                        )}
                      </TD>
                      <TD actions>
                        <div className="flex items-center justify-end gap-1">
                          {!v.check_out_at && <CheckOutButton visitorId={v.id} />}
                          <VisitorPassButton visitorId={v.id} visitorName={v.visitor_name} />
                        </div>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </TableCard>

            <ul className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface md:hidden">
              {visitors.map((v) => (
                <li key={v.id} className="flex flex-col gap-3 px-4 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-medium text-text-primary">{v.visitor_name}</p>
                      <p className="text-[13px] text-text-tertiary">
                        {v.host_name ? `Visiting ${v.host_name}` : sentence(v.purpose)}
                        {v.room_number && (
                          <>
                            {' · '}
                            <span className="whitespace-nowrap">{roomLabel(v.room_number)}</span>
                          </>
                        )}
                      </p>
                    </div>
                    {v.check_out_at ? (
                      <span className="shrink-0 text-[13px] text-text-tertiary">Left {when(v.check_out_at)}</span>
                    ) : (
                      <StatusBadge status="active" label="On site" className="shrink-0" />
                    )}
                  </div>
                  <div className="-my-1 flex items-center justify-between gap-2">
                    <span className="whitespace-nowrap text-[13px] text-text-secondary">Checked in {when(v.check_in_at)}</span>
                    <VisitorPassButton visitorId={v.id} visitorName={v.visitor_name} />
                  </div>
                  {!v.check_out_at && (
                    <div className="[&>form]:w-full [&_button]:w-full">
                      <CheckOutButton visitorId={v.id} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )
      )}

      {/* ── Incidents ────────────────────────────────────────────── */}
      {tab === 'incidents' && (
        incidents.length === 0 ? (
          <Card>
            <EmptyState
              icon={<AlertTriangle />}
              title={q ? 'No incidents match your search' : 'No incidents reported'}
              description={q ? 'Try a reference, a name or a place.' : 'When something goes wrong on site, report it here so there’s a record.'}
              action={q ? clear : undefined}
            />
          </Card>
        ) : (
          <>
            <TableCard className="hidden md:block">
              <Table caption="Incident reports">
                <THead>
                  <TR>
                    <TH>Incident</TH>
                    <TH>Severity</TH>
                    <TH>Location</TH>
                    <TH>When</TH>
                    <TH>Status</TH>
                  </TR>
                </THead>
                <TBody>
                  {incidents.map((inc) => {
                    const sev = severityOf(inc.severity)
                    return (
                      <TR key={inc.id}>
                        <TD className="max-w-[28rem]">
                          <span className="block font-medium text-text-primary">{inc.title}</span>
                          <span className="line-clamp-1 text-[13px] text-text-tertiary">
                            {inc.ref_number && <span className="ref-number mr-1.5">{inc.ref_number}</span>}
                            {inc.description}
                          </span>
                          {inc.police_ref && <span className="block text-[13px] text-text-tertiary">Police ref {inc.police_ref}</span>}
                        </TD>
                        <TD><Badge tone={sev.tone} dot>{sev.label}</Badge></TD>
                        <TD muted>{inc.location ?? '—'}</TD>
                        <TD muted className="whitespace-nowrap">{when(incidentAt(inc))}</TD>
                        <TD>{inc.status ? <StatusBadge status={inc.status} /> : <span className="text-text-tertiary">—</span>}</TD>
                      </TR>
                    )
                  })}
                </TBody>
              </Table>
            </TableCard>

            <ListGroup inset className="md:hidden">
              {incidents.map((inc) => {
                const sev = severityOf(inc.severity)
                return (
                  <ListRow
                    key={inc.id}
                    title={inc.title}
                    subtitle={[inc.location, incidentAt(inc) ? when(incidentAt(inc)) : null].filter(Boolean).join(' · ')}
                    meta={<Badge tone={sev.tone} dot>{sev.label}</Badge>}
                  />
                )
              })}
            </ListGroup>
          </>
        )
      )}

      {/* ── Lost & found ─────────────────────────────────────────── */}
      {tab === 'lostfound' && (
        lostFound.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Package />}
              title={q ? 'No items match your search' : 'Nothing lost or found yet'}
              description={q ? 'Try the item, the owner or where it was found.' : 'Log items handed in at the desk, or reports of things residents have lost.'}
              action={q ? clear : undefined}
            />
          </Card>
        ) : (
          <>
            <TableCard className="hidden md:block">
              <Table caption="Lost and found items">
                <THead>
                  <TR>
                    <TH>Item</TH>
                    <TH>Type</TH>
                    <TH>Owner</TH>
                    <TH>Where</TH>
                    <TH>Status</TH>
                  </TR>
                </THead>
                <TBody>
                  {lostFound.map((item) => (
                    <TR key={item.id}>
                      <TD className="max-w-[24rem]">
                        <span className="block font-medium text-text-primary">{item.item_name}</span>
                        {item.description && <span className="line-clamp-1 text-[13px] text-text-tertiary">{item.description}</span>}
                      </TD>
                      <TD>
                        <Badge tone={item.type === 'lost' ? 'warning' : 'neutral'} dot>{item.type === 'lost' ? 'Lost' : 'Found'}</Badge>
                      </TD>
                      <TD muted>
                        {item.owner_name ?? '—'}
                        {item.owner_phone && <span className="block text-[13px] text-text-tertiary">{item.owner_phone}</span>}
                      </TD>
                      <TD muted>{item.location_found ?? (item.room_number ? `Room ${item.room_number}` : '—')}</TD>
                      <TD><StatusBadge status={item.status} /></TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </TableCard>

            <ListGroup inset className="md:hidden">
              {lostFound.map((item) => (
                <ListRow
                  key={item.id}
                  title={item.item_name}
                  subtitle={[item.type === 'lost' ? 'Lost' : 'Found', item.location_found ?? (item.room_number ? `Room ${item.room_number}` : null), item.owner_name].filter(Boolean).join(' · ')}
                  meta={<StatusBadge status={item.status} />}
                />
              ))}
            </ListGroup>
          </>
        )
      )}

      <div className="mt-4">
        <ListPagination
          pathname="/security"
          page={activePage.page}
          pageSize={activePage.pageSize}
          total={activePage.total}
          params={{ tab, q }}
        />
      </div>
    </div>
  )
}

function CheckOutButton({ visitorId }: { visitorId: string }) {
  return (
    <form action={async () => {
      'use server'
      const { createClient } = await import('@/lib/supabase/server')
      const { headers } = await import('next/headers')
      const { revalidatePath } = await import('next/cache')
      const headersList = await headers()
      const tenantId = headersList.get('x-tenant-id')
      if (!tenantId) return
      const supabase = await createClient()
      await supabase.from('visitor_log').update({ check_out_at: new Date().toISOString() }).eq('id', visitorId).eq('tenant_id', tenantId).is('check_out_at', null)
      revalidatePath('/security')
    }}>
      <Button type="submit" variant="secondary" size="sm" className="max-md:h-11" leadingIcon={<LogOut />}>
        Check out
      </Button>
    </form>
  )
}
