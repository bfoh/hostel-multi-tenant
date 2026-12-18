import type { Metadata } from 'next'
import Link from 'next/link'
import { ClipboardList, Send } from 'lucide-react'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { formatDate, formatNumber } from '@/lib/format'
import { BroadcastForm } from '@/components/communications/broadcast-form'
import { ListPagination } from '@/components/ui/list-pagination'
import { normalisePage, paginateRows } from '@/lib/data/listing'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { StatStrip, Stat } from '@/components/ui/stat'
import { StatusBadge } from '@/components/ui/badge'
import { TableCard, Table, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { EmptyState } from '@/components/ui/empty-state'
import { SearchInput } from '@/components/ui/filter-bar'

export const metadata: Metadata = { title: 'Announcements' }

const AUDIENCE_LABEL: Record<string, string> = {
  all:             'All active residents',
  all_active:      'All active residents',
  checked_in:      'Checked in now',
  confirmed:       'Confirmed and checked in',
  overdue_balance: 'Overdue balance',
  unpaid:          'Overdue balance',
  block:           'One block',
  occupants:       'Residents',
}

function audienceLabel(b: any): string {
  const key = b.recipient_filter ?? b.recipient_type
  if (!key) return 'Residents'
  const k = String(key)
  return AUDIENCE_LABEL[k] ?? (k.charAt(0).toUpperCase() + k.slice(1)).replace(/_/g, ' ')
}

export default async function CommunicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>
}) {
  const { q = '', page: pageParam } = await searchParams
  const supabase = await createTenantAdminClientFromHeaders()
  const allBlasts: any[] = []
  const fetchSize = 1000
  for (let from = 0; ; from += fetchSize) {
    const { data } = await supabase
      .from('sms_blasts')
      .select('*')
      .order('created_at', { ascending: false })
      .range(from, from + fetchSize - 1)
    allBlasts.push(...(data ?? []))
    if ((data ?? []).length < fetchSize) break
  }
  const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const filtered = terms.length === 0 ? allBlasts : allBlasts.filter((blast) => {
    const haystack = [blast.message, blast.status, blast.recipient_filter, blast.recipient_type]
      .filter(Boolean).join(' ').toLowerCase()
    return terms.every((term) => haystack.includes(term))
  })
  const paged = paginateRows(filtered, normalisePage(pageParam))
  const blasts = paged.rows

  const hasSms   = !!process.env.ARKESEL_API_KEY
  const hasEmail = !!(process.env.BREVO_API_KEY ?? process.env.RESEND_API_KEY)
  const hasPush  = !!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY

  const totals = {
    sent:       filtered.reduce((n, b) => n + (b.sent_count ?? 0), 0),
    recipients: filtered.reduce((n, b) => n + (b.recipient_count ?? b.sent_count ?? 0), 0),
    failed:     filtered.filter((b) => b.status === 'failed').length,
  }
  const noneYet = allBlasts.length === 0

  return (
    <>
      <PageHeader
        title="Announcements"
        description="Send SMS, email or push messages to residents, and see what went out."
        actions={
          <Button asChild variant="secondary" leadingIcon={<ClipboardList />}>
            <Link href="/communications/notices">Notice board</Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-8">
        <BroadcastForm hasSms={hasSms} hasEmail={hasEmail} hasPush={hasPush} />

        <section aria-labelledby="history-h" className="flex flex-col gap-4">
          <SectionHeader title={<span id="history-h">Send history</span>} description="Every broadcast, newest first." />

          {!noneYet && (
            <StatStrip columns={4}>
              <Stat label="Broadcasts" value={formatNumber(filtered.length)} />
              <Stat label="Messages delivered" value={formatNumber(totals.sent)} />
              <Stat label="Recipients" value={formatNumber(totals.recipients)} />
              <Stat label="Failed" value={formatNumber(totals.failed)} tone={totals.failed > 0 ? 'danger' : 'default'} />
            </StatStrip>
          )}

          {noneYet ? (
            <div className="rounded-lg border border-dashed border-border-strong bg-surface">
              <EmptyState
                icon={<Send />}
                title="Nothing sent yet"
                description="Messages you send from the form above will be listed here with their delivery status."
              />
            </div>
          ) : (
            <>
              <form method="get" role="search" className="flex w-full max-w-md gap-2">
                <SearchInput
                  name="q"
                  defaultValue={q}
                  placeholder="Search message, audience or status"
                  aria-label="Search send history"
                  className="flex-1"
                />
                <Button type="submit" variant="secondary">Search</Button>
              </form>

              {blasts.length === 0 ? (
                <div className="rounded-lg border border-border bg-surface">
                  <EmptyState
                    size="sm"
                    title="No broadcasts match"
                    description={`Nothing found for “${q}”.`}
                    action={<Button asChild variant="secondary" size="sm"><Link href="/communications">Clear search</Link></Button>}
                  />
                </div>
              ) : (
                <>
                  <div className="hidden md:block">
                    <TableCard>
                      <Table>
                        <THead>
                          <TR>
                            <TH className="w-[50%]">Message</TH>
                            <TH>Audience</TH>
                            <TH align="right">Delivered</TH>
                            <TH>Date</TH>
                            <TH>Status</TH>
                          </TR>
                        </THead>
                        <TBody>
                          {blasts.map((b) => (
                            <TR key={b.id}>
                              <TD className="max-w-0">
                                <p className="line-clamp-2 whitespace-normal text-text-primary">{b.message}</p>
                              </TD>
                              <TD className="text-text-secondary">{audienceLabel(b)}</TD>
                              <TD align="right">
                                {formatNumber(b.sent_count ?? 0)}
                                <span className="text-text-tertiary"> of {formatNumber(b.recipient_count ?? 0)}</span>
                              </TD>
                              <TD className="whitespace-nowrap text-text-secondary">{formatDate(b.created_at)}</TD>
                              <TD><StatusBadge status={b.status} /></TD>
                            </TR>
                          ))}
                        </TBody>
                      </Table>
                    </TableCard>
                  </div>
                  <div className="md:hidden">
                    <ListGroup>
                      {blasts.map((b) => (
                        <ListRow
                          key={b.id}
                          title={b.message}
                          subtitle={`${audienceLabel(b)} · ${formatDate(b.created_at)}`}
                          trailing={`${formatNumber(b.sent_count ?? 0)} of ${formatNumber(b.recipient_count ?? 0)}`}
                          meta={<StatusBadge status={b.status} />}
                        />
                      ))}
                    </ListGroup>
                  </div>
                </>
              )}
              <ListPagination pathname="/communications" page={paged.page} pageSize={paged.pageSize} total={paged.total} params={{ q }} />
            </>
          )}
        </section>
      </div>
    </>
  )
}
