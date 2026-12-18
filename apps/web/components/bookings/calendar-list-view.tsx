'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, CalendarX2 } from 'lucide-react'

import { SearchInput } from '@/components/ui/filter-bar'
import { NativeSelect } from '@/components/ui/input'
import { StatusBadge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/feedback'
import { Button } from '@/components/ui/button'
import { formatDate, formatDateRange } from '@/lib/format'
import { cn } from '@/lib/utils'

interface CalendarBooking {
  id: string
  bookingRef: string
  guest: string
  status: string
  checkInDate: string
  checkOutDate: string
  roomNumber: string
}

const PAGE = 20

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'pending_payment', label: 'Not paid' },
  { value: 'checked_in', label: 'Checked in' },
  { value: 'checked_out', label: 'Checked out' },
]

/**
 * Flat, searchable agenda for the occupancy calendar (search + status
 * filter, a "due out today" highlight). Receives the already window-scoped
 * bookings as props; the month list and the phone agenda both use it.
 */
export function CalendarListView({
  bookings,
  todayStr,
  emptyLabel = 'this month',
  rangeStart,
  className,
}: {
  bookings: CalendarBooking[]
  todayStr: string
  /** "this month", "these 14 days" — used in the empty message */
  emptyLabel?: string
  /** First day shown; stays that began earlier are grouped as "Already staying". */
  rangeStart?: string
  className?: string
}) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  // Long agendas render 20 rows at a time (client-side, over what's loaded).
  const [limit, setLimit] = useState(PAGE)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return bookings
      .filter((b) => status === 'all' || b.status === status)
      .filter(
        (b) =>
          !q ||
          b.guest.toLowerCase().includes(q) ||
          b.roomNumber.toLowerCase().includes(q) ||
          b.bookingRef.toLowerCase().includes(q),
      )
      .sort((a, b) => a.checkInDate.localeCompare(b.checkInDate))
  }, [bookings, query, status])

  const filtering = query.trim() !== '' || status !== 'all'

  // Within a date range, stays that started earlier read as "already staying",
  // the rest as arrivals, so an August check-in under "17–30 Dec" makes sense.
  const shownRows = filtered.slice(0, limit)
  const groups = rangeStart
    ? [
        { key: 'staying', title: 'Already staying', rows: shownRows.filter((b) => b.checkInDate < rangeStart), count: filtered.filter((b) => b.checkInDate < rangeStart).length },
        { key: 'arriving', title: 'Arriving in these dates', rows: shownRows.filter((b) => b.checkInDate >= rangeStart), count: filtered.filter((b) => b.checkInDate >= rangeStart).length },
      ].filter((g) => g.rows.length > 0)
    : [{ key: 'all', title: null as string | null, rows: shownRows, count: filtered.length }]

  const renderRow = (b: CalendarBooking) => {
    const dueToday = b.checkOutDate === todayStr && b.status === 'checked_in'
    const arrivingToday = b.checkInDate === todayStr && b.status !== 'checked_in' && b.status !== 'checked_out'
    const [day, mon] = formatDate(b.checkInDate, 'dayMonth').split(' ')
    return (
      <li key={b.id}>
        <Link
          href={`/bookings/${b.id}`}
          className="flex min-h-16 items-start gap-3 px-4 py-3 transition-colors duration-fast hover:bg-surface-raised active:bg-surface-sunken focus-visible:outline-offset-[-2px]"
        >
          <span
            aria-hidden="true"
            title="Check-in"
            className="flex size-11 shrink-0 flex-col items-center justify-center rounded-md border border-border bg-surface-raised leading-none"
          >
            <span className="num text-[15px] font-semibold text-text-primary">{day}</span>
            <span className="mt-0.5 text-xs text-text-tertiary">{mon}</span>
          </span>
          {/* Name, room/ref and dates each get their own wrapping line; one status badge. */}
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="break-words text-[15px] font-medium leading-snug text-text-primary">{b.guest}</span>
            <span className="text-[13px] text-text-tertiary">
              Room {b.roomNumber} · <span className="num">{b.bookingRef}</span>
            </span>
            <span className="num text-[13px] text-text-secondary">
              <span className="sr-only">Stay: </span>
              {formatDateRange(b.checkInDate, b.checkOutDate)}
            </span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <StatusBadge status={b.status} />
              {dueToday && <span className="text-[13px] font-medium text-warning">Due out today</span>}
              {arrivingToday && <span className="text-[13px] font-medium text-info">Arrives today</span>}
            </span>
          </span>
          <ChevronRight className="mt-3.5 size-4 shrink-0 text-text-placeholder" aria-hidden="true" />
        </Link>
      </li>
    )
  }

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchInput
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setLimit(PAGE)
          }}
          onClear={() => setQuery('')}
          placeholder="Search guest, room or ref"
          aria-label="Search bookings in this view"
          className="sm:max-w-xs sm:flex-1"
        />
        <NativeSelect
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Filter by status"
          className="sm:w-48"
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </NativeSelect>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        {filtered.length === 0 ? (
          <EmptyState
            size="sm"
            icon={<CalendarX2 />}
            title={filtering ? 'No bookings match these filters' : `No bookings ${emptyLabel}`}
            description={filtering ? 'Try another name, room or status.' : 'Stays that overlap these dates will show here.'}
            action={
              filtering ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setQuery('')
                    setStatus('all')
                  }}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="divide-y divide-border-muted">
            {groups.map((g) => (
              <section key={g.key} aria-labelledby={g.title ? `cal-list-${g.key}` : undefined}>
                {g.title && (
                  <h3 id={`cal-list-${g.key}`} className="flex items-center justify-between bg-surface-raised px-4 py-2 text-[13px] font-medium text-text-secondary">
                    {g.title}
                    <span className="num font-normal text-text-tertiary">{g.count}</span>
                  </h3>
                )}
                <ul role="list" className="divide-y divide-border-muted border-t border-border-muted">
                  {g.rows.map(renderRow)}
                </ul>
              </section>
            ))}
          </div>
        )}
        {filtered.length > limit && (
          <div className="border-t border-border-muted p-3">
            <Button variant="secondary" block onClick={() => setLimit((n) => n + PAGE)}>
              Show {Math.min(PAGE, filtered.length - limit)} more
              <span className="num font-normal text-text-tertiary">({filtered.length - limit} left)</span>
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
