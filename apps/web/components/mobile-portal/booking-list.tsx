'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { CalendarRange, ChevronDown, ChevronRight } from 'lucide-react'
import { Money } from '@/components/ui/money'
import { StatusBadge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/feedback'
import { FilterChip, SearchInput } from '@/components/ui/filter-bar'
import { formatDateRange, toISODate } from '@/lib/format'

export type BookingFilter = 'all' | 'today' | 'in_house' | 'upcoming' | 'owes' | 'past'

const PAST_STATUSES = ['checked_out', 'cancelled', 'no_show']

/** Rows shown per group before "Show more" (client-side, same rows). */
const PAGE = 5

type Bucket = 'late' | 'arriving' | 'overdue_out' | 'departing' | 'in_house' | 'upcoming' | 'past'

const GROUPS: { key: Bucket; label: string }[] = [
  { key: 'late',        label: 'Not yet arrived' },
  { key: 'arriving',    label: 'Arriving today' },
  { key: 'overdue_out', label: 'Overdue check-out' },
  { key: 'departing',   label: 'Leaving today' },
  { key: 'in_house',    label: 'In house' },
  { key: 'upcoming',    label: 'Upcoming' },
  { key: 'past',        label: 'Past' },
]

/** Which groups each filter chip shows. "Owes money" keeps every group. */
const FILTER_BUCKETS: Record<Exclude<BookingFilter, 'all' | 'owes'>, Bucket[]> = {
  today:    ['late', 'arriving', 'overdue_out', 'departing'],
  // Only the "In house" group, so the chip count and the section count agree.
  // Overdue and departing guests sit under "Today".
  in_house: ['in_house'],
  upcoming: ['upcoming'],
  past:     ['past'],
}

function one<T>(v: T | T[] | null | undefined): T | null {
  return Array.isArray(v) ? v[0] ?? null : v ?? null
}

function guestName(b: any) {
  const occ = one<any>(b.occupant)
  return occ ? [occ.first_name, occ.last_name].filter(Boolean).join(' ') || 'Guest' : 'Guest'
}

function amountDue(b: any) {
  if (b.status === 'cancelled' || b.status === 'no_show') return 0
  return Math.max(0, Number(b.final_amount ?? 0) - Number(b.paid_amount ?? 0))
}

/** Places a booking in one group, by its status and dates against today (Accra). Display only. */
function bucketOf(b: any, today: string): Bucket {
  const ci = String(b.check_in_date ?? '').slice(0, 10)
  const co = String(b.check_out_date ?? '').slice(0, 10)
  if (PAST_STATUSES.includes(b.status)) return 'past'
  if (b.status === 'checked_in') {
    if (co && co < today) return 'overdue_out'
    if (co === today) return 'departing'
    return 'in_house'
  }
  if (ci === today) return 'arriving'
  if (ci && ci < today) return 'late'
  return 'upcoming'
}

const byIn  = (a: any, b: any) => String(a.check_in_date ?? '').localeCompare(String(b.check_in_date ?? ''))
const byOut = (a: any, b: any) => String(a.check_out_date ?? '').localeCompare(String(b.check_out_date ?? ''))

/**
 * Shared phone booking list (owner and staff "Bookings" tabs). Rows open the
 * booking. Search, filters, grouping and "Show more" are client-side over
 * the rows already loaded. Amounts (and the "Owes money" filter) show only
 * when `showAmounts` (front desk, money and admin roles); housekeepers see
 * rooms, guests and dates, and start on today's arrivals and departures.
 */
export function BookingList({
  bookings,
  showAmounts = true,
  defaultFilter = 'all',
}: {
  bookings: any[]
  showAmounts?: boolean
  defaultFilter?: BookingFilter
}) {
  const [filter, setFilter] = useState<BookingFilter>(defaultFilter)
  const [q, setQ] = useState('')
  const [expanded, setExpanded] = useState<Partial<Record<Bucket, boolean>>>({})
  // Past stays fold into one row unless asked for (Past chip or a search).
  const [pastOpen, setPastOpen] = useState(false)

  const today = toISODate(new Date())

  const withBucket = useMemo(
    () => bookings.map((b) => ({ b, bucket: bucketOf(b, today) })),
    [bookings, today],
  )

  const counts = useMemo(() => {
    const c: Record<BookingFilter, number> = { all: bookings.length, today: 0, in_house: 0, upcoming: 0, owes: 0, past: 0 }
    for (const { b, bucket } of withBucket) {
      for (const k of Object.keys(FILTER_BUCKETS) as (keyof typeof FILTER_BUCKETS)[]) {
        if (FILTER_BUCKETS[k].includes(bucket)) c[k]++
      }
      if (amountDue(b) > 0) c.owes++
    }
    return c
  }, [withBucket, bookings.length])

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const rows = withBucket.filter(({ b, bucket }) => {
      if (filter === 'owes') { if (amountDue(b) <= 0) return false }
      else if (filter !== 'all' && !FILTER_BUCKETS[filter].includes(bucket)) return false
      if (!needle) return true
      const room = one<any>(b.room)
      return [guestName(b), b.booking_ref, room?.room_number].filter(Boolean).join(' ').toLowerCase().includes(needle)
    })
    return GROUPS.map((g) => {
      const list = rows.filter((r) => r.bucket === g.key).map((r) => r.b)
      // Newest first for past stays; soonest first for everything else.
      const sorted =
        g.key === 'past' ? list.sort((a, b) => byOut(b, a))
        : g.key === 'in_house' || g.key === 'overdue_out' || g.key === 'departing' ? list.sort(byOut)
        : g.key === 'late' ? list.sort((a, b) => byIn(b, a))
        : list.sort(byIn)
      return { ...g, rows: sorted }
    }).filter((g) => g.rows.length > 0)
  }, [withBucket, filter, q])

  if (bookings.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-surface">
        <EmptyState
          icon={<CalendarRange />}
          title="No bookings yet"
          description="New reservations, from the front desk or online, will show up here."
        />
      </div>
    )
  }

  const chips: { value: BookingFilter; label: string; count?: number }[] = [
    { value: 'all', label: 'All' },
    { value: 'today', label: 'Today', count: counts.today },
    // Owes money sits third so its count is never under the edge fade.
    ...(showAmounts ? [{ value: 'owes' as const, label: 'Owes money', count: counts.owes }] : []),
    { value: 'in_house', label: 'In house', count: counts.in_house },
    { value: 'upcoming', label: 'Upcoming', count: counts.upcoming },
    { value: 'past', label: 'Past', count: counts.past },
  ]

  const emptyTitle =
    q ? 'No bookings match'
    : filter === 'today' ? 'No arrivals or departures today'
    : filter === 'in_house' ? 'Nobody is checked in'
    : filter === 'upcoming' ? 'No upcoming bookings'
    : filter === 'owes' ? 'Nobody owes money'
    : 'No past bookings'

  return (
    <div className="flex flex-col gap-3">
      <SearchInput
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onClear={() => setQ('')}
        placeholder="Search guest, room or reference"
        className="[&_input:focus]:border-brand-text [&_input:focus]:ring-1 [&_input:focus]:ring-brand-text [&_input]:h-11 [&_input]:text-base"
      />
      {/* One row that scrolls sideways, never wrapping. Soft fades at both
          edges show there is more to scroll to. */}
      <div
        role="group"
        aria-label="Filter bookings"
        className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 [-webkit-mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-24px),transparent)] [mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-24px),transparent)]"
      >
        {chips.map((c) => (
          <FilterChip
            key={c.value}
            active={filter === c.value}
            count={c.count}
            onClick={() => { setFilter(c.value); setExpanded({}); setPastOpen(false) }}
            className="shrink-0 whitespace-nowrap md:h-11"
          >
            {c.label}
          </FilterChip>
        ))}
      </div>

      {groups.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState
            size="sm"
            icon={<CalendarRange />}
            title={emptyTitle}
            description={q ? 'Try a guest’s first name, a room number or the booking reference.' : undefined}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map((g) => {
            const folded = g.key === 'past' && filter !== 'past' && !q.trim() && !pastOpen
            if (folded) {
              return (
                <section key={g.key} aria-label="Past bookings">
                  <button
                    type="button"
                    onClick={() => setPastOpen(true)}
                    aria-expanded={false}
                    className="flex min-h-12 w-full items-center gap-2 rounded-lg border border-border bg-surface px-4 text-left text-[15px] font-medium text-text-primary transition-colors duration-fast hover:bg-surface-raised"
                  >
                    <span className="flex-1">Past bookings <span className="num font-normal text-text-tertiary">· {g.rows.length}</span></span>
                    <ChevronDown className="size-4 text-text-placeholder" aria-hidden="true" />
                  </button>
                </section>
              )
            }
            const open = expanded[g.key] ?? false
            const shown = open ? g.rows : g.rows.slice(0, PAGE)
            const hidden = g.rows.length - shown.length
            return (
              <section key={g.key} aria-labelledby={`bg-${g.key}`}>
                <h2
                  id={`bg-${g.key}`}
                  className={
                    'sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-10 -mx-4 bg-background px-4 py-2 text-[13px] font-semibold ' +
                    (g.key === 'overdue_out' || g.key === 'late' ? 'text-danger' : 'text-text-secondary')
                  }
                >
                  {g.label} <span className="num font-normal text-text-tertiary">· {g.rows.length}</span>
                </h2>
                <ul role="list" className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface">
                  {shown.map((b) => <BookingRow key={b.id} b={b} showAmounts={showAmounts} />)}
                  {hidden > 0 && (
                    <li>
                      <button
                        type="button"
                        onClick={() => setExpanded((e) => ({ ...e, [g.key]: true }))}
                        className="flex min-h-12 w-full scroll-mt-12 items-center justify-center gap-1.5 px-4 text-sm font-medium text-brand-text transition-colors duration-fast hover:bg-surface-raised focus-visible:outline-offset-[-2px]"
                      >
                        {g.key === 'past' ? `Show ${hidden} earlier` : `Show ${hidden} more`}
                        <ChevronDown className="size-4" aria-hidden="true" />
                      </button>
                    </li>
                  )}
                </ul>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}

function BookingRow({ b, showAmounts }: { b: any; showAmounts: boolean }) {
  const room     = one<any>(b.room)
  const category = one<any>(room?.category)
  const name     = guestName(b)
  const total    = Number(b.final_amount ?? 0)
  const due      = amountDue(b)
  const closed   = b.status === 'cancelled' || b.status === 'no_show'
  const roomNo   = room?.room_number ? String(room.room_number) : null

  const place = [
    roomNo ? `Room ${roomNo}` : 'No room yet',
    room?.block && roomNo && !roomNo.startsWith(room.block) ? `Block ${room.block}` : null,
    category?.name,
  ].filter(Boolean).join(' · ')

  return (
    <li>
      <Link
        href={`/bookings/${b.id}`}
        className="flex scroll-mt-12 items-start gap-2 px-4 py-3 transition-colors duration-fast hover:bg-surface-raised active:bg-surface-sunken focus-visible:outline-offset-[-2px]"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-start justify-between gap-3">
            <span className="min-w-0 text-[15px] font-medium leading-5 text-text-primary">{name}</span>
            <StatusBadge status={b.status} domain="booking" size="sm" label={b.status === 'pending_payment' ? 'Not paid' : b.status === 'pending_confirmation' ? 'To confirm' : undefined} className="shrink-0" />
          </span>
          <span className="text-[13px] leading-[18px] text-text-secondary">{place}</span>
          <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-[13px] leading-[18px]">
            <span className="text-text-tertiary">
              <span className="whitespace-nowrap">{formatDateRange(b.check_in_date, b.check_out_date)}</span>
              {b.booking_ref ? <span className="whitespace-nowrap"> · {b.booking_ref}</span> : null}
            </span>
            {/* Only money still owed is shown; "Paid" on every row was noise. */}
            {showAmounts && !closed && total > 0 && due > 0 && (
              <span className="ml-auto whitespace-nowrap font-medium text-warning"><Money value={due} /> left to pay</span>
            )}
          </span>
        </span>
        <ChevronRight className="mt-0.5 size-4 shrink-0 text-text-placeholder" aria-hidden="true" />
      </Link>
    </li>
  )
}
