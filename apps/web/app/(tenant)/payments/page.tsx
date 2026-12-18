import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import { createTenantAdminClient } from '@/lib/supabase/tenant-admin'
import { formatDate, formatMoney } from '@/lib/format'
import { PaymentRowMenu } from '@/components/payments/payment-row-menu'
import { RevealProvider, RevealItems, RevealMore } from '@/components/payments/reveal-rows'
import {
  getBookingFinancialSummary,
  getBookingRevenueBreakdown,
  getUnappliedBookingReceipts,
} from '@/lib/data/booking-finance'
import { ListPagination } from '@/components/ui/list-pagination'
import { PageHeader } from '@/components/ui/page-header'
import { StatStrip, Stat } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'
import { StatusBadge } from '@/components/ui/badge'
import { TableCard, Table, THead, TBody, TR, TH, TD, RowLink } from '@/components/ui/table'
import { LinkTabs } from '@/components/ui/tabs'
import { LinkSegmentedControl } from '@/components/ui/segmented-control'
import { SearchInput } from '@/components/ui/filter-bar'
import { EmptyState, Alert } from '@/components/ui/feedback'
import { Button } from '@/components/ui/button'
import { ChevronDown, Receipt, SearchX } from 'lucide-react'
import { normalisePage, paginateRows } from '@/lib/data/listing'

export const metadata: Metadata = { title: 'Payments' }

const METHOD_LABEL: Record<string, string> = {
  momo:            'MoMo',
  momo_mtn:        'MTN MoMo',
  momo_vodafone:   'Telecel Cash',
  momo_airteltigo: 'AirtelTigo Money',
  mobile_money:    'MoMo',
  cash:            'Cash',
  bank_transfer:   'Bank transfer',
  bank_draft:      'Bank draft',
  bank_deposit:    'Bank deposit',
  card:            'Card',
  paystack:        'Paystack',
  cheque:          'Cheque',
}

function methodLabel(raw: string | null | undefined) {
  if (!raw) return '—'
  return METHOD_LABEL[raw] ?? raw.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
}

const UNAPPLIED_REASON: Record<string, string> = {
  cancelled_booking_receipt: 'Cancelled booking, money held until resolved',
  customer_credit:           'Paid more than the invoice',
  enquiry_receipt:           'Paid against an enquiry',
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

/** One word for a successful payment, whatever the source system called it. */
function paymentStatus(status: string) {
  return status === 'completed' || status === 'success' || status === 'paid' ? 'success' : status
}

const FILTERS = [
  { value: 'all',      label: 'All' },
  { value: 'success',  label: 'Successful' },
  { value: 'pending',  label: 'Pending' },
  { value: 'failed',   label: 'Failed' },
  { value: 'reversed', label: 'Reversed' },
]

async function getPayments(status: string, search: string, requestedPage: number, tenantId: string) {
  if (!tenantId) return { rows: [] as any[], total: 0, page: 1, pageSize: 100, duplicateCount: 0 }
  const supabase = createTenantAdminClient(tenantId)
  const rows: any[] = []
  const fetchSize = 1000
  for (let from = 0; ; from += fetchSize) {
    let query = supabase
      .from('booking_payments')
      .select(`
        id, amount, method, reference, status, paid_at, notes, created_at,
        booking:bookings(
          id, booking_ref,
          occupant:occupants(first_name, last_name, phone, student_id)
        )
      `)
      .order('created_at', { ascending: false })
      .range(from, from + fetchSize - 1)
    if (status !== 'all') query = query.eq('status', status)
    const { data, error } = await query
    if (error) return { rows: [] as any[], total: 0, page: 1, pageSize: 100, duplicateCount: 0 }
    rows.push(...(data ?? []))
    if ((data ?? []).length < fetchSize) break
  }

  // Flag likely-duplicate manual entries: same booking + amount + method,
  // both successful, recorded on the same calendar day — the exact shape
  // of the accidental-retry duplicate found on ABR-2026-547138. This is a
  // review aid for staff, not an automatic action; a genuine second
  // payment for the same amount on the same day is rare enough for this
  // booking model (semester-lump-sum, not daily installments) to be worth
  // flagging for a human glance either way.
  const groups = new Map<string, string[]>()
  for (const p of rows) {
    if (p.status !== 'success') continue
    const booking = Array.isArray(p.booking) ? p.booking[0] : p.booking
    if (!booking) continue
    const day = (p.paid_at ?? p.created_at).slice(0, 10)
    const key = `${booking.id}|${p.amount}|${p.method}|${day}`
    const arr = groups.get(key) ?? []
    arr.push(p.id)
    groups.set(key, arr)
  }
  const duplicateIds = new Set<string>()
  for (const ids of groups.values()) {
    if (ids.length > 1) ids.forEach((pid) => duplicateIds.add(pid))
  }
  const flagged = rows.map((p) => ({ ...p, possibleDuplicate: duplicateIds.has(p.id) }))

  const searchTerms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const filtered = searchTerms.length > 0
    ? flagged.filter((p) => {
      const booking = Array.isArray(p.booking) ? p.booking[0] : p.booking
      const occupant = Array.isArray(booking?.occupant) ? booking?.occupant[0] : booking?.occupant
      const haystack = [
        booking?.booking_ref,
        occupant?.first_name,
        occupant?.last_name,
        occupant?.phone,
        occupant?.student_id,
        p.reference,
        p.method,
        p.notes,
      ].filter(Boolean).join(' ').toLowerCase()
      return searchTerms.every((term) => haystack.includes(term))
    })
    : flagged

  return {
    ...paginateRows(filtered, normalisePage(requestedPage)),
    duplicateCount: filtered.filter((payment) => payment.possibleDuplicate).length,
  }
}

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string; period?: string }>
}) {
  const { status = 'all', q = '', page: pageParam, period: requestedPeriod } = await searchParams
  const period = requestedPeriod === 'mtd' || requestedPeriod === 'all' ? requestedPeriod : 'ytd'
  const headersList = await headers()
  const tenantId = headersList.get('x-tenant-id') ?? ''
  const callerRole = headersList.get('x-tenant-role')
  const canManage = callerRole === 'owner' || callerRole === 'manager'
  const [result, summary, unappliedRows, allTimeRevenueRows] = await Promise.all([
    getPayments(status, q, Number.parseInt(pageParam ?? '1', 10), tenantId),
    getBookingFinancialSummary(tenantId),
    getUnappliedBookingReceipts(tenantId),
    period === 'all'
      ? getBookingRevenueBreakdown(tenantId, '1970-01-01T00:00:00.000Z', new Date(Date.now() + 86_400_000))
      : Promise.resolve([]),
  ])
  const { rows: payments, total, page, pageSize, duplicateCount } = result
  const periodLabel = period === 'mtd' ? 'Month to date' : period === 'ytd' ? 'Year to date' : 'All time'
  const periodReceived = period === 'mtd'
    ? summary.mtd_received
    : period === 'ytd' ? summary.ytd_received : summary.total_receipts
  const periodRecognized = period === 'mtd'
    ? summary.mtd_recognized
    : period === 'ytd'
      ? summary.ytd_recognized
      : allTimeRevenueRows.reduce((sum, row) => sum + row.total_amount, 0)
  const periodVariance = periodReceived - periodRecognized

  function href(next: { period?: string; status?: string }) {
    const params = new URLSearchParams()
    const st = next.status ?? status
    params.set('period', next.period ?? period)
    if (st !== 'all') params.set('status', st)
    if (q) params.set('q', q)
    return `/payments?${params.toString()}`
  }
  const filtered = status !== 'all' || q !== ''

  const rows = payments.map((p) => {
    const booking  = Array.isArray(p.booking) ? p.booking[0] : p.booking
    const occupant = Array.isArray(booking?.occupant) ? booking?.occupant[0] : booking?.occupant
    const name = occupant ? [occupant.first_name, occupant.last_name].filter(Boolean).join(' ') : 'No guest linked'
    return { p, booking, occupant, name, date: formatDate(p.paid_at ?? p.created_at) }
  })

  return (
    <div>
      <PageHeader
        title="Payments"
        description="Money received from guests, and how it lines up with your books."
        toolbar={
          <LinkSegmentedControl
            aria-label="Period"
            items={([
              ['mtd', 'This month'],
              ['ytd', 'This year'],
              ['all', 'All time'],
            ] as const).map(([value, label]) => ({ href: href({ period: value }), label, active: period === value }))}
          />
        }
      />

      {duplicateCount > 0 && (
        <Alert tone="warning" className="mb-6" title={`${duplicateCount} possible duplicate payment${duplicateCount === 1 ? '' : 's'}`}>
          Same booking, amount and method recorded on the same day. They’re marked in the list below. Check each one and
          {canManage ? ' reverse any genuine mistakes.' : ' correct genuine mistakes from the booking’s Payments card.'}
        </Alert>
      )}

      <StatStrip columns={4} className="mb-4">
        <Stat label={`Received · ${periodLabel.toLowerCase()}`} value={<Money value={periodReceived} />} hint="Successful room and folio payments" />
        <Stat
          label="Pending"
          value={<Money value={summary.pending_payments} />}
          hint={`${summary.pending_payment_count} payment${summary.pending_payment_count === 1 ? '' : 's'} waiting`}
          href={summary.pending_payment_count > 0 ? href({ status: 'pending' }) : undefined}
        />
        <Stat
          label="Reversed or refunded"
          value={<Money value={summary.total_reversed} />}
          hint={`${plural(summary.reversed_payment_count + summary.reversed_charge_count, 'transaction')}${summary.reversed_charges > 0 ? ` · ${formatMoney(summary.reversed_charges)} folio` : ''}`}
        />
        <Stat
          label="Unapplied · all time"
          value={<Money value={summary.unapplied_receipts} />}
          tone={summary.unapplied_receipts > 0 ? 'warning' : 'default'}
          hint={`${unappliedRows.length} booking${unappliedRows.length === 1 ? '' : 's'} to review`}
        />
      </StatStrip>

      {/* Reconciliation: for owners and managers checking the books */}
      <details className="group mb-6 rounded-lg border border-border bg-surface">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 sm:px-5 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-text-primary">Reconciliation · {periodLabel.toLowerCase()}</span>
            <span className="block text-[13px] text-text-tertiary">
              {periodVariance === 0
                ? 'Cash received matches the revenue in your books.'
                : <>Cash and booked revenue differ by <Money value={periodVariance} sign="always" />.</>}
            </span>
          </span>
          <ChevronDown className="size-4 shrink-0 text-text-tertiary transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="border-t border-border-muted px-4 pb-5 pt-4 sm:px-5">
          <dl className="grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-[13px] text-text-secondary">Cash received</dt>
              <dd className="mt-0.5 text-lg font-semibold"><Money value={periodReceived} /></dd>
            </div>
            <div>
              <dt className="text-[13px] text-text-secondary">Revenue in the books</dt>
              <dd className="mt-0.5 text-lg font-semibold"><Money value={periodRecognized} /></dd>
            </div>
            <div>
              <dt className="text-[13px] text-text-secondary">Difference</dt>
              <dd className="mt-0.5 text-lg font-semibold"><Money value={periodVariance} sign="always" /></dd>
              <dd className="text-[13px] text-text-tertiary">Usually timing, cancellations or unapplied payments</dd>
            </div>
          </dl>

          {unappliedRows.length > 0 && (
            <div className="mt-5">
              <h2 className="mb-2 text-sm font-semibold text-text-primary">
                Where the <Money value={summary.unapplied_receipts} /> unapplied sits
              </h2>
              <TableCard>
                <div className="hidden md:block">
                  <Table caption="Unapplied payments by booking" density="compact">
                    <THead>
                      <TR>
                        <TH>Booking</TH>
                        <TH>Guest</TH>
                        <TH>Reason</TH>
                        <TH align="right">Received</TH>
                        <TH align="right">Applied</TH>
                        <TH align="right">Unapplied</TH>
                      </TR>
                    </THead>
                    <TBody>
                      {unappliedRows.map((row) => (
                        <TR key={row.booking_id} href={`/bookings/${row.booking_id}`}>
                          <TD><RowLink href={`/bookings/${row.booking_id}`}><span className="ref-number">{row.booking_ref}</span></RowLink></TD>
                          <TD muted>{row.occupant_name || '—'}</TD>
                          <TD muted>{UNAPPLIED_REASON[row.reason] ?? 'Not yet applied to the invoice'}</TD>
                          <TD align="right"><Money value={row.total_receipts} /></TD>
                          <TD align="right"><Money value={row.invoice_received} /></TD>
                          <TD align="right" className="font-semibold"><Money value={row.unapplied_amount} /></TD>
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                </div>
                <ul role="list" className="divide-y divide-border-muted md:hidden">
                  {unappliedRows.map((row) => (
                    <li key={row.booking_id}>
                      <Link href={`/bookings/${row.booking_id}`} className="flex items-center justify-between gap-3 px-4 py-3">
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-text-primary">{row.occupant_name || row.booking_ref}</span>
                          <span className="block truncate text-[13px] text-text-tertiary">{UNAPPLIED_REASON[row.reason] ?? 'Not yet applied to the invoice'}</span>
                        </span>
                        <Money value={row.unapplied_amount} className="text-sm font-medium" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </TableCard>
            </div>
          )}
        </div>
      </details>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <LinkTabs
          className="[&_nav>a]:min-w-11 [&_nav>a]:justify-center"
          aria-label="Payment status"
          active={href({})}
          items={FILTERS.map((f) => ({ href: href({ status: f.value }), label: f.label }))}
        />
        <form method="GET" action="/payments" role="search" className="w-full lg:max-w-xs">
          {status !== 'all' && <input type="hidden" name="status" value={status} />}
          <input type="hidden" name="period" value={period} />
          <SearchInput name="q" defaultValue={q} placeholder="Search guest, booking or reference" aria-label="Search payments" />
        </form>
      </div>

      {rows.length === 0 ? (
        <TableCard>
          {filtered ? (
            <EmptyState
              icon={<SearchX />}
              title="No payments match"
              description={q ? `Nothing matches “${q}”. Try a guest name, booking reference or payment reference.` : 'No payments have this status.'}
              action={<Button asChild variant="secondary"><Link href={`/payments?period=${period}`}>Show all payments</Link></Button>}
            />
          ) : (
            <EmptyState
              icon={<Receipt />}
              title="No payments yet"
              description="Payments are recorded from a booking, or arrive automatically when guests pay online."
              action={<Button asChild><Link href="/bookings">Go to bookings</Link></Button>}
            />
          )}
        </TableCard>
      ) : (
        <RevealProvider total={rows.length} step={20}>
          <TableCard
            footer={
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[13px] text-text-tertiary">
                  {plural(total, 'payment')}{q ? ` matching “${q}”` : ''}
                </p>
                {total > pageSize && (
                  <ListPagination pathname="/payments" page={page} pageSize={pageSize} total={total} params={{ status: status === 'all' ? undefined : status, q, period }} bare />
                )}
              </div>
            }
          >
            <div className="hidden md:block">
              <Table caption="Payments">
                <THead>
                  <TR>
                    <TH>Guest</TH>
                    <TH>Date</TH>
                    <TH className="hidden lg:table-cell">Booking</TH>
                    <TH>Method</TH>
                    <TH className="hidden xl:table-cell">Reference</TH>
                    <TH align="right">Amount</TH>
                    <TH>Status</TH>
                    <TH><span className="sr-only">Actions</span></TH>
                  </TR>
                </THead>
                <TBody>
                  <RevealItems
                    items={rows.map(({ p, booking, occupant, name, date }) => (
                      <TR key={p.id} href={booking ? `/bookings/${booking.id}` : undefined}>
                        <TD>
                          {booking ? <RowLink href={`/bookings/${booking.id}`}>{name}</RowLink> : <span className="font-medium">{name}</span>}
                          {occupant?.student_id && <p className="whitespace-nowrap text-xs text-text-tertiary">ID {occupant.student_id}</p>}
                        </TD>
                        <TD muted className="whitespace-nowrap">{date}</TD>
                        <TD muted className="hidden whitespace-nowrap lg:table-cell">{booking ? <span className="ref-number">{booking.booking_ref}</span> : '—'}</TD>
                        <TD muted className="whitespace-nowrap">{methodLabel(p.method)}</TD>
                        <TD muted className="hidden whitespace-nowrap xl:table-cell">{p.reference ? <span className="ref-number">{p.reference}</span> : '—'}</TD>
                        <TD align="right" className="whitespace-nowrap font-medium"><Money value={p.amount} /></TD>
                        <TD>
                          {p.possibleDuplicate
                            ? <StatusBadge status="warning" label="Possible duplicate" />
                            : <StatusBadge status={paymentStatus(p.status)} />}
                        </TD>
                        <TD actions>
                          {booking && (
                            <PaymentRowMenu
                              bookingId={booking.id}
                              paymentId={p.id}
                              amount={p.amount}
                              guestName={name}
                              canReverse={canManage && p.status === 'success'}
                            />
                          )}
                        </TD>
                      </TR>
                    ))}
                  />
                </TBody>
              </Table>
            </div>

            <ul role="list" className="divide-y divide-border-muted md:hidden">
              <RevealItems
                items={rows.map(({ p, booking, name, date }) => (
                  <li key={p.id} className="relative flex min-h-16 items-center gap-2 py-2 pl-4 pr-2 has-[a:active]:bg-surface-sunken">
                    <div className="min-w-0 flex-1">
                      <p className="flex items-baseline justify-between gap-3">
                        {booking ? (
                          <Link href={`/bookings/${booking.id}`} className="truncate text-[15px] font-medium text-text-primary after:absolute after:inset-0 after:content-['']">
                            {name}
                          </Link>
                        ) : (
                          <span className="truncate text-[15px] font-medium text-text-primary">{name}</span>
                        )}
                        <Money value={p.amount} className="shrink-0 text-[15px] font-medium text-text-primary" />
                      </p>
                      <p className="mt-0.5 flex items-center justify-between gap-3 text-[13px] text-text-tertiary">
                        <span className="min-w-0 truncate">
                          {date}{booking ? <> · <span className="ref-number whitespace-nowrap">{booking.booking_ref}</span></> : <> · {methodLabel(p.method)}</>}
                        </span>
                        {p.possibleDuplicate
                          ? <StatusBadge status="warning" label="Possible duplicate" size="sm" className="shrink-0" />
                          : <StatusBadge status={paymentStatus(p.status)} size="sm" className="shrink-0" />}
                      </p>
                    </div>
                    {booking ? (
                      <PaymentRowMenu
                        bookingId={booking.id}
                        paymentId={p.id}
                        amount={p.amount}
                        guestName={name}
                        canReverse={canManage && p.status === 'success'}
                      />
                    ) : (
                      <span className="size-11 shrink-0" aria-hidden="true" />
                    )}
                  </li>
                ))}
              />
            </ul>
            <RevealMore noun="payments" />
          </TableCard>
        </RevealProvider>
      )}
    </div>
  )
}
