import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import { FileText, SearchX } from 'lucide-react'
import { getInvoicesPage } from '@/lib/data/invoices'
import { calculateInvoiceFinancials, getBookingFinancialSummary } from '@/lib/data/booking-finance'
import { formatDate } from '@/lib/format'
import { ListPagination } from '@/components/ui/list-pagination'
import { PageHeader } from '@/components/ui/page-header'
import { StatStrip, Stat } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { StatusBadge } from '@/components/ui/badge'
import { TableCard, Table, THead, TBody, TR, TH, TD, RowLink } from '@/components/ui/table'
import { RevealProvider, RevealItems, RevealMore } from '@/components/payments/reveal-rows'
import { LinkTabs } from '@/components/ui/tabs'
import { EmptyState } from '@/components/ui/feedback'
import { Button } from '@/components/ui/button'
import { SearchInput } from '@/components/ui/filter-bar'

export const metadata: Metadata = { title: 'Invoices' }

const FILTERS = [
  { value: 'all',     label: 'All' },
  { value: 'unpaid',  label: 'Unpaid' },
  { value: 'partial', label: 'Part paid' },
  { value: 'paid',    label: 'Paid' },
]

function filterHref(value: string, q: string) {
  const params = new URLSearchParams()
  if (value !== 'all') params.set('status', value)
  if (q) params.set('q', q)
  const qs = params.toString()
  return qs ? `/invoices?${qs}` : '/invoices'
}

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string }>
}) {
  const { status = 'all', q = '', page: pageParam } = await searchParams
  const headersList = await headers()
  const tenantName = headersList.get('x-tenant-name') ?? 'your property'

  const [result, summary] = await Promise.all([
    getInvoicesPage({ payment_status: status, search: q, page: Number.parseInt(pageParam ?? '1', 10) }),
    getBookingFinancialSummary(),
  ])
  const { rows: invoices, total, page, pageSize } = result
  const filtered = status !== 'all' || q !== ''

  const rows = invoices.map((inv) => {
    const occupant = Array.isArray(inv.occupant) ? inv.occupant[0] : inv.occupant
    const room     = Array.isArray(inv.room)     ? inv.room[0]     : inv.room
    const cat      = Array.isArray(room?.category) ? room?.category[0] : room?.category
    const financials = calculateInvoiceFinancials(inv)
    const name = [occupant?.first_name, occupant?.last_name].filter(Boolean).join(' ') || 'Guest'
    const roomLabel = room?.room_number
      ? `Room ${room.room_number}${cat ? ` · ${cat.name}` : ''}`
      : cat?.name ?? '—'
    return { inv, name, studentId: occupant?.student_id as string | undefined, roomLabel, financials }
  })

  return (
    <div>
      <PageHeader
        title="Invoices"
        description={`Every booking at ${tenantName} creates an invoice. Track what has been billed and what is still owed.`}
      />

      <StatStrip columns={4} className="mb-6">
        <Stat label="Invoiced · all time" value={<Money value={summary.total_invoiced} />} hint="Every booking except cancelled ones" />
        <Stat label="Received · all time" value={<Money value={summary.invoice_received} />} hint="Payments applied to these invoices" />
        <Stat
          label="Outstanding"
          value={<Money value={summary.outstanding} />}
          tone={summary.outstanding > 0 ? 'warning' : 'default'}
          hint={summary.outstanding > 0 ? 'Still owed by guests' : 'Nothing owed'}
          href={summary.outstanding > 0 ? '/invoices?status=unpaid' : undefined}
        />
        <Stat
          label="Unapplied credit"
          value={<Money value={summary.unapplied_receipts} />}
          hint="Paid but not yet matched to an invoice"
        />
      </StatStrip>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <LinkTabs
          className="[&_nav>a]:min-w-11 [&_nav>a]:justify-center"
          aria-label="Payment status"
          active={filterHref(status, q)}
          items={FILTERS.map((f) => ({ href: filterHref(f.value, q), label: f.label }))}
        />
        <form method="get" role="search" className="w-full lg:max-w-xs">
          {status !== 'all' && <input type="hidden" name="status" value={status} />}
          <SearchInput name="q" defaultValue={q} placeholder="Search guest, invoice, room or phone" aria-label="Search invoices" />
        </form>
      </div>

      {rows.length === 0 ? (
        <TableCard>
          {filtered ? (
            <EmptyState
              icon={<SearchX />}
              title="No invoices match"
              description={q ? `Nothing matches “${q}”. Check the spelling or clear the search.` : 'No invoices have this status right now.'}
              action={<Button asChild variant="secondary"><Link href="/invoices">Show all invoices</Link></Button>}
            />
          ) : (
            <EmptyState
              icon={<FileText />}
              title="No invoices yet"
              description="Invoices are created automatically when you add a booking."
              action={<Button asChild><Link href="/bookings/new">New booking</Link></Button>}
            />
          )}
        </TableCard>
      ) : (
        <RevealProvider total={rows.length} step={20}>
          <TableCard footer={total > pageSize ? <ListPagination pathname="/invoices" page={page} pageSize={pageSize} total={total} params={{ status: status === 'all' ? undefined : status, q }} bare /> : undefined}>
            <div className="hidden md:block">
              <Table caption="Invoices">
                <THead>
                  <TR>
                    <TH>Guest</TH>
                    <TH>Invoice</TH>
                    <TH className="hidden lg:table-cell">Room</TH>
                    <TH className="hidden xl:table-cell">Issued</TH>
                    <TH align="right">Total</TH>
                    <TH align="right">Balance</TH>
                    <TH>Status</TH>
                  </TR>
                </THead>
                <TBody>
                  <RevealItems
                    items={rows.map(({ inv, name, studentId, roomLabel, financials }) => (
                      <TR key={inv.id} href={`/invoices/${inv.id}`}>
                        <TD>
                          <RowLink href={`/invoices/${inv.id}`}>{name}</RowLink>
                          {studentId && <p className="whitespace-nowrap text-xs text-text-tertiary">ID {studentId}</p>}
                        </TD>
                        <TD muted className="whitespace-nowrap"><span className="ref-number">{inv.invoice_number ?? inv.booking_ref}</span></TD>
                        <TD muted className="hidden lg:table-cell">{roomLabel}</TD>
                        <TD muted className="hidden whitespace-nowrap xl:table-cell">{formatDate(inv.created_at)}</TD>
                        <TD align="right"><Money value={financials.invoiceTotal} /></TD>
                        <TD align="right">
                          {financials.outstanding > 0 ? (
                            <Money value={financials.outstanding} className="font-medium" />
                          ) : (
                            <span className="text-text-tertiary" aria-label="Nothing owed">—</span>
                          )}
                        </TD>
                        <TD><StatusBadge status={financials.paymentStatus} /></TD>
                      </TR>
                    ))}
                  />
                </TBody>
              </Table>
            </div>
            <ul role="list" className="divide-y divide-border-muted md:hidden">
              <RevealItems
                items={rows.map(({ inv, name, roomLabel, financials }) => {
                  const owes = financials.outstanding > 0
                  return (
                    <li key={inv.id}>
                      <Link href={`/invoices/${inv.id}`} className="flex min-h-16 items-center gap-3 px-4 py-2.5 active:bg-surface-sunken">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-medium text-text-primary">{name}</span>
                          <span className="block truncate text-[13px] text-text-tertiary">
                            <span className="ref-number whitespace-nowrap">{inv.invoice_number ?? inv.booking_ref}</span> · {roomLabel}
                          </span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1">
                          <span className="flex items-baseline gap-1.5">
                            <span className="text-[13px] text-text-tertiary">{owes ? 'Owes' : 'Total'}</span>
                            <Money value={owes ? financials.outstanding : financials.invoiceTotal} className="text-[15px] font-medium text-text-primary" />
                          </span>
                          <StatusBadge status={financials.paymentStatus} size="sm" />
                        </span>
                      </Link>
                    </li>
                  )
                })}
              />
            </ul>
            <RevealMore noun="invoices" />
          </TableCard>
        </RevealProvider>
      )}
    </div>
  )
}
