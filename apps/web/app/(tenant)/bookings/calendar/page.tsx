import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Plus, CalendarRange, LayoutGrid, List as ListIcon, BedDouble } from 'lucide-react'
import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { CalendarListView } from '@/components/bookings/calendar-list-view'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { LinkSegmentedControl } from '@/components/ui/segmented-control'
import { EmptyState } from '@/components/ui/feedback'
import { getStatus, type StatusTone } from '@/lib/status'
import { formatDate, formatDateRange } from '@/lib/format'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Occupancy calendar' }

/* ── Helpers ─────────────────────────────────────────────────────────────── */

function addDays(date: Date, days: number) {
  const d = new Date(date)
  d.setUTCDate(d.getUTCDate() + days)
  return d
}

function isoDate(d: Date) {
  return d.toISOString().split('T')[0]
}

/** Day-of-week / day / month read from the ISO key, so labels match the data. */
function isoParts(ds: string) {
  const u = new Date(ds + 'T12:00:00Z')
  return {
    dow: u.getUTCDay(),
    day: u.getUTCDate(),
    weekday: u.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }),
    month: u.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }).replace('Sept', 'Sep'),
  }
}

function monthParam(d: Date) {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

function parseMonthParam(s: string | undefined): Date {
  const m = s ? /^(\d{4})-(\d{2})$/.exec(s) : null
  const today = new Date()
  if (!m) return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1))
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1))
}

/* ── Status colours (from the shared status tones) ──────────────────────── */

const BAR_TONE: Record<StatusTone, string> = {
  success: 'bg-success-subtle text-success before:bg-success-solid',
  info: 'bg-info-subtle text-info before:bg-info-solid',
  warning: 'bg-warning-subtle text-warning before:bg-warning-solid',
  danger: 'bg-danger-subtle text-danger before:bg-danger-solid',
  neutral: 'bg-neutral-subtle text-neutral before:bg-neutral-solid',
  brand: 'bg-brand-subtle text-brand before:bg-brand',
}

const DOT_TONE: Record<StatusTone, string> = {
  success: 'bg-success-solid',
  info: 'bg-info-solid',
  warning: 'bg-warning-solid',
  danger: 'bg-danger-solid',
  neutral: 'bg-neutral-solid',
  brand: 'bg-brand',
}

function barTone(status: string) {
  return BAR_TONE[getStatus(status).tone]
}

function dotTone(status: string) {
  return DOT_TONE[getStatus(status).tone]
}

const LEGEND = ['pending_payment', 'confirmed', 'checked_in', 'checked_out'] as const

/* ── Data ────────────────────────────────────────────────────────────────── */

interface RoomRow {
  id: string
  room_number: string
  block: string | null
  category: string
  status: string
}

interface BookingBar {
  id: string
  booking_ref: string
  guest: string
  status: string
  check_in_date: string
  check_out_date: string
  room_id: string
  room_number: string
  /** 0-indexed column start within the visible window */
  colStart: number
  /** span (number of day columns) */
  colSpan: number
}

async function getCalendarData(tenantId: string, windowStart: Date, days: number) {
  const supabase    = createAdminClient()
  const windowEnd   = addDays(windowStart, days - 1)
  const startStr    = isoDate(windowStart)
  const endStr      = isoDate(windowEnd)

  const [{ data: roomsRaw }, { data: bookingsRaw }, { data: blocksRaw }] = await Promise.all([
    supabase
      .from('rooms')
      .select('id, room_number, block, status, room_categories(name)')
      .eq('tenant_id', tenantId)
      .not('status', 'eq', 'out_of_order')
      .order('room_number'),

    supabase
      .from('bookings')
      .select('id, booking_ref, check_in_date, check_out_date, status, room_id, occupants(first_name, last_name), rooms(room_number)')
      .eq('tenant_id', tenantId)
      .not('status', 'in', '("cancelled","no_show")')
      .lte('check_in_date', endStr)
      .gte('check_out_date', startStr)
      .order('check_in_date'),

    // Dates other sites' calendars say are taken (Settings → Calendar sync;
    // none before migration 157 is applied).
    (supabase as any)
      .from('room_blocks')
      .select('room_id, starts_on, ends_on, room_calendar_feeds(name)')
      .eq('tenant_id', tenantId)
      .lte('starts_on', endStr)
      .gt('ends_on', startStr),
  ])

  // roomId → date → the site it's booked on.
  const elsewhere = new Map<string, Map<string, string>>()
  for (const b of (blocksRaw ?? []) as Array<{ room_id: string; starts_on: string; ends_on: string; room_calendar_feeds: { name: string } | Array<{ name: string }> | null }>) {
    const feed = Array.isArray(b.room_calendar_feeds) ? b.room_calendar_feeds[0] : b.room_calendar_feeds
    const days = elsewhere.get(b.room_id) ?? new Map<string, string>()
    for (let d = new Date(b.starts_on + 'T00:00:00Z'); isoDate(d) < b.ends_on; d = addDays(d, 1)) {
      if (isoDate(d) > endStr) break
      days.set(isoDate(d), feed?.name ?? 'another site')
    }
    elsewhere.set(b.room_id, days)
  }

  const rooms: RoomRow[] = (roomsRaw ?? []).map(r => ({
    id:          r.id,
    room_number: r.room_number,
    block:       r.block ?? null,
    category:    (r.room_categories as any)?.name ?? 'Unknown',
    status:      r.status,
  }))

  const bars: BookingBar[] = (bookingsRaw ?? []).map(b => {
    const occ = Array.isArray(b.occupants) ? b.occupants[0] : b.occupants
    const guest = occ ? `${occ.first_name} ${occ.last_name}` : 'Guest'
    const room = Array.isArray(b.rooms) ? b.rooms[0] : b.rooms

    // Clamp to visible window
    const checkIn  = new Date(Math.max(new Date(b.check_in_date).getTime(),  windowStart.getTime()))
    const checkOut = new Date(Math.min(new Date(b.check_out_date).getTime(), windowEnd.getTime()))

    const colStart = Math.round((checkIn.getTime()  - windowStart.getTime()) / 86400000)
    const colSpan  = Math.max(1, Math.round((checkOut.getTime() - checkIn.getTime())  / 86400000))

    return {
      id:             b.id,
      booking_ref:    b.booking_ref,
      guest,
      status:         b.status,
      check_in_date:  b.check_in_date,
      check_out_date: b.check_out_date,
      room_id:        b.room_id,
      room_number:    room?.room_number ?? '—',
      colStart,
      colSpan,
    }
  })

  return { rooms, bars, elsewhere }
}

/* ── Page ────────────────────────────────────────────────────────────────── */

const TIMELINE_DAYS = 14
type ViewMode = 'timeline' | 'grid' | 'list'

export default async function OccupancyCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; view?: string; month?: string }>
}) {
  const { from, view: rawView, month: rawMonth } = await searchParams
  const view: ViewMode = rawView === 'grid' || rawView === 'list' ? rawView : 'timeline'

  // Every date here is a UTC calendar day (Ghana's time). Mixing the server's
  // local midnight with UTC dates shifted the calendar a day on any server
  // whose clock is ahead of UTC.
  const now = new Date()
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const todayStr = isoDate(today)

  const headersList = await headers()
  const tenantId    = headersList.get('x-tenant-id') ?? ''

  // Each view scopes its own data-fetch window rather than "fetch every
  // booking ever" — a genuine efficiency improvement over AMP Lodge's own
  // calendar, which loads its entire bookings table up front regardless of
  // what's visible.
  let rooms: RoomRow[]
  let bars: BookingBar[]
  let elsewhere: Map<string, Map<string, string>>
  let windowStart: Date
  let windowDays: number
  let monthDate = parseMonthParam(rawMonth)

  if (view === 'timeline') {
    windowStart = from
      ? (() => { const d = new Date(from + 'T00:00:00Z'); return isNaN(d.getTime()) ? today : d })()
      : today
    windowDays = TIMELINE_DAYS
  } else {
    // Pad the month out to full weeks (Sun–Sat) so the grid view has
    // complete rows; the list view just ignores the padding days.
    const monthStart = new Date(Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth(), 1))
    const monthEnd   = new Date(Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth() + 1, 0))
    windowStart = addDays(monthStart, -monthStart.getUTCDay())
    const gridEnd = addDays(monthEnd, 6 - monthEnd.getUTCDay())
    windowDays = Math.round((gridEnd.getTime() - windowStart.getTime()) / 86400000) + 1
  }

  ;({ rooms, bars, elsewhere } = await getCalendarData(tenantId, windowStart, windowDays))

  const dayDates = Array.from({ length: windowDays }, (_, i) => addDays(windowStart, i))
  const prevFrom = isoDate(addDays(windowStart, -TIMELINE_DAYS))
  const nextFrom = isoDate(addDays(windowStart, TIMELINE_DAYS))
  const prevMonth = monthParam(new Date(Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth() - 1, 1)))
  const nextMonth = monthParam(new Date(Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth() + 1, 1)))
  const thisMonth = monthParam(today)

  // Group rooms by block (timeline/grid)
  const blocks = [...new Set(rooms.map(r => r.block ?? 'Main'))].sort()

  // Build a lookup: roomId → bars (timeline)
  const barsByRoom = new Map<string, BookingBar[]>()
  for (const bar of bars) {
    const list = barsByRoom.get(bar.room_id) ?? []
    list.push(bar)
    barsByRoom.set(bar.room_id, list)
  }

  function viewHref(v: ViewMode) {
    if (v === 'timeline') return `/bookings/calendar?view=timeline&from=${isoDate(today)}`
    return `/bookings/calendar?view=${v}&month=${monthParam(monthDate)}`
  }

  const windowEndStr = isoDate(addDays(windowStart, windowDays - 1))
  // Prev/next keep the phone's default agenda when no view was chosen.
  const timelineHref = (f: string) => (rawView ? `/bookings/calendar?view=timeline&from=${f}` : `/bookings/calendar?from=${f}`)
  const monthLabel = monthDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const rangeLabel = view === 'timeline' ? formatDateRange(isoDate(windowStart), windowEndStr) : monthLabel
  const nav =
    view === 'timeline'
      ? { prev: timelineHref(prevFrom), today: timelineHref(todayStr), next: timelineHref(nextFrom) }
      : {
          prev: `/bookings/calendar?view=${view}&month=${prevMonth}`,
          today: `/bookings/calendar?view=${view}&month=${thisMonth}`,
          next: `/bookings/calendar?view=${view}&month=${nextMonth}`,
        }
  const showingToday = view === 'timeline' ? todayStr >= isoDate(windowStart) && todayStr <= windowEndStr : monthParam(monthDate) === thisMonth
  // Phones open on the agenda unless a view was picked explicitly.
  const phoneAgenda = view === 'timeline' && !rawView

  const viewItems = (activeView: ViewMode) =>
    ([
      { key: 'timeline', label: 'Timeline', icon: CalendarRange },
      { key: 'grid', label: 'Month', icon: LayoutGrid },
      { key: 'list', label: 'List', icon: ListIcon },
    ] as const).map((v) => ({
      href: viewHref(v.key),
      active: activeView === v.key,
      label: (
        <>
          <v.icon className="size-4" aria-hidden="true" />
          {v.label}
        </>
      ),
    }))

  const listBookings = (filterToMonth: boolean) =>
    bars
      .filter((b) => {
        // Phone agenda: only stays that touch the 14 days in the header.
        if (!filterToMonth) return b.check_in_date <= windowEndStr && b.check_out_date >= isoDate(windowStart)
        // List view shows bookings whose stay overlaps the actual
        // month, not the grid's padding days.
        const monthStart = isoDate(new Date(Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth(), 1)))
        const monthEnd = isoDate(new Date(Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth() + 1, 0)))
        return b.check_in_date <= monthEnd && b.check_out_date >= monthStart
      })
      .map((b) => ({
        id: b.id,
        bookingRef: b.booking_ref,
        guest: b.guest,
        status: b.status,
        checkInDate: b.check_in_date,
        checkOutDate: b.check_out_date,
        roomNumber: b.room_number,
      }))

  const newBooking = (
    <Button asChild leadingIcon={<Plus />}>
      <Link href="/bookings/new">New booking</Link>
    </Button>
  )

  return (
    <div>
      <PageHeader
        title="Occupancy calendar"
        breadcrumbs={[{ label: 'Bookings', href: '/bookings' }, { label: 'Calendar' }]}
        actions={newBooking}
        toolbar={
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <LinkSegmentedControl aria-label="Calendar view" items={viewItems(view)} className={cn(phoneAgenda && 'hidden md:inline-flex')} />
            {phoneAgenda && <LinkSegmentedControl aria-label="Calendar view" items={viewItems('list')} className="md:hidden" />}
            <div className="flex items-center gap-2">
              <Button asChild variant="secondary" size="icon-md">
                <Link href={nav.prev} aria-label={view === 'timeline' ? 'Previous 14 days' : 'Previous month'}>
                  <ChevronLeft aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="secondary">
                <Link href={nav.today} aria-current={showingToday ? 'date' : undefined}>
                  Today
                </Link>
              </Button>
              <Button asChild variant="secondary" size="icon-md">
                <Link href={nav.next} aria-label={view === 'timeline' ? 'Next 14 days' : 'Next month'}>
                  <ChevronRight aria-hidden="true" />
                </Link>
              </Button>
              <p className="num ml-1 min-w-0 truncate text-sm font-medium text-text-primary" aria-live="polite">
                {rangeLabel}
              </p>
            </div>
          </div>
        }
      />

      {view !== 'list' && (
        <ul
          aria-label="Legend"
          className={cn('mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-text-secondary', phoneAgenda && 'hidden md:flex')}
        >
          {LEGEND.map((s) => (
            <li key={s} className="flex items-center gap-2">
              <span aria-hidden="true" className={cn('relative h-3 w-5 overflow-hidden rounded-[3px]', barTone(s), 'before:absolute before:inset-y-0 before:left-0 before:w-[3px]')} />
              {getStatus(s).label}
            </li>
          ))}
          {view === 'timeline' && (
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="h-3 w-5 rounded-[3px] border border-dashed border-border-strong bg-surface-sunken" />
              Booked on another site
            </li>
          )}
        </ul>
      )}

      {view === 'timeline' && (
        <>
          <div className={cn(phoneAgenda && 'hidden md:block')}>
            <TimelineView
              rooms={rooms}
              blocks={blocks}
              barsByRoom={barsByRoom}
              elsewhere={elsewhere}
              dayDates={dayDates}
              todayStr={todayStr}
              windowStartStr={isoDate(windowStart)}
              windowEndStr={windowEndStr}
            />
            <p className="mt-3 text-[13px] text-text-tertiary">
              Select a booking to open it, or an empty day to start a booking for that room and date.
            </p>
          </div>
          {phoneAgenda && (
            <CalendarListView className="md:hidden" bookings={listBookings(false)} todayStr={todayStr} rangeStart={isoDate(windowStart)} emptyLabel="in these 14 days" />
          )}
        </>
      )}

      {view === 'grid' && <GridView monthDate={monthDate} dayDates={dayDates} bars={bars} todayStr={todayStr} />}

      {view === 'list' && <CalendarListView bookings={listBookings(true)} todayStr={todayStr} />}
    </div>
  )
}

/* ── Timeline view (tape chart) ──────────────────────────────────────────── */

const ROOM_COL = 168
const DAY_MIN = 64

function blockLabel(block: string) {
  return block.length <= 3 ? `Block ${block}` : block
}

function TimelineView({ rooms, blocks, barsByRoom, elsewhere, dayDates, todayStr, windowStartStr, windowEndStr }: {
  rooms: RoomRow[]
  blocks: string[]
  barsByRoom: Map<string, BookingBar[]>
  elsewhere: Map<string, Map<string, string>>
  dayDates: Date[]
  todayStr: string
  windowStartStr: string
  windowEndStr: string
}) {
  if (rooms.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-surface">
        <EmptyState
          icon={<BedDouble />}
          title="No rooms to show"
          description="Add rooms to see who is staying where, day by day."
          action={
            <Button asChild variant="secondary">
              <Link href="/rooms">Go to rooms</Link>
            </Button>
          }
        />
      </div>
    )
  }

  const cols = `${ROOM_COL}px repeat(${dayDates.length}, minmax(${DAY_MIN}px, 1fr))`
  const todayIdx = dayDates.findIndex((d) => isoDate(d) === todayStr)
  const n = dayDates.length

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-surface">
      <div className="min-w-max text-[13px]" style={{ minWidth: ROOM_COL + n * DAY_MIN }}>
        {/* Day header */}
        <div className="grid border-b border-border bg-surface-raised" style={{ gridTemplateColumns: cols }}>
          <div className="sticky left-0 z-20 flex items-end border-r border-border bg-surface-raised px-4 pb-2 pt-3 text-xs font-medium text-text-secondary">
            Room
          </div>
          {dayDates.map((d, i) => {
            const ds = isoDate(d)
            const p = isoParts(ds)
            const isToday = ds === todayStr
            const isWeekend = p.dow === 0 || p.dow === 6
            const showMonth = i === 0 || p.day === 1
            return (
              <div
                key={ds}
                className={cn(
                  'relative flex flex-col items-center justify-end gap-0.5 border-r border-border-muted pb-2 pt-2 last:border-r-0',
                  isWeekend && 'bg-surface-sunken/60',
                )}
              >
                <span className={cn('text-xs', isToday ? 'font-medium text-brand-text' : 'text-text-tertiary')}>
                  {showMonth ? `${p.weekday} · ${p.month}` : p.weekday}
                </span>
                <span
                  className={cn(
                    'num flex size-7 items-center justify-center rounded-full text-sm font-semibold',
                    isToday ? 'bg-brand text-brand-fg' : 'text-text-primary',
                  )}
                  aria-label={isToday ? `Today, ${formatDate(ds)}` : formatDate(ds)}
                >
                  {p.day}
                </span>
              </div>
            )
          })}
        </div>

        {blocks.map((block) => {
          const blockRooms = rooms.filter((r) => (r.block ?? 'Main') === block)
          const occupiedToday =
            todayIdx >= 0
              ? blockRooms.filter((r) =>
                  (barsByRoom.get(r.id) ?? []).some((b) => b.check_in_date <= todayStr && b.check_out_date > todayStr && b.status !== 'checked_out'),
                ).length
              : null
          return (
            <section key={`block-${block}`} aria-label={blockLabel(block)}>
              <div className="border-b border-border bg-surface-raised/70">
                <div className="sticky left-0 inline-flex items-center gap-2 px-4 py-1.5">
                  <h2 className="text-[13px] font-semibold text-text-primary">{blockLabel(block)}</h2>
                  <span className="num text-xs text-text-tertiary">
                    {occupiedToday !== null
                      ? `${occupiedToday} of ${blockRooms.length} occupied today`
                      : `${blockRooms.length} room${blockRooms.length === 1 ? '' : 's'}`}
                  </span>
                </div>
              </div>

              {blockRooms.map((room) => {
                const roomBars = barsByRoom.get(room.id) ?? []
                const roomElsewhere = elsewhere.get(room.id)
                // Shared rooms hold several stays at once: give each
                // overlapping stay its own lane instead of drawing them on
                // top of one another.
                const laneEnds: number[] = []
                const placed = [...roomBars]
                  .sort((a, b) => a.colStart - b.colStart)
                  .map((bar) => {
                    const endsIn = bar.check_out_date <= windowEndStr
                    // A stay running past the window fills it to the last day.
                    const span = endsIn ? bar.colSpan : Math.max(1, n - bar.colStart)
                    let lane = laneEnds.findIndex((end) => end <= bar.colStart)
                    if (lane === -1) lane = laneEnds.length
                    laneEnds[lane] = bar.colStart + span
                    return { bar, span, endsIn, lane }
                  })
                const lanes = Math.max(1, laneEnds.length)
                const rowH = lanes === 1 ? 52 : 40
                return (
                  <div
                    key={room.id}
                    className={cn('group grid border-b border-border-muted last:border-b-0', lanes > 1 && 'py-1')}
                    style={{ gridTemplateColumns: cols, gridTemplateRows: `repeat(${lanes}, ${rowH}px)` }}
                  >
                    <div
                      className="sticky left-0 z-10 flex flex-col justify-center border-r border-border bg-surface px-4 transition-colors duration-fast group-hover:bg-surface-raised"
                      style={{ gridColumn: 1, gridRow: '1 / -1', marginBlock: lanes > 1 ? -4 : 0 }}
                    >
                      <p className="font-medium leading-5 text-text-primary">{room.room_number}</p>
                      <p className="truncate text-xs leading-4 text-text-tertiary">{room.category}</p>
                    </div>

                    {/* Day cells: weekend shade, "start a booking" target, other-site blocks */}
                    {dayDates.map((d, i) => {
                      const ds = isoDate(d)
                      const dow = isoParts(ds).dow
                      const isWeekend = dow === 0 || dow === 6
                      const site = roomElsewhere?.get(ds)
                      return (
                        <div
                          key={ds}
                          className={cn('relative border-r border-border-muted last:border-r-0', isWeekend && 'bg-surface-sunken/60')}
                          style={{ gridColumn: i + 2, gridRow: '1 / -1', marginBlock: lanes > 1 ? -4 : 0 }}
                        >
                          {site ? (
                            <span
                              className="absolute inset-x-0.5 inset-y-1.5 flex items-center justify-center truncate rounded-md border border-dashed border-border-strong bg-surface-sunken px-1 text-xs font-medium text-text-tertiary"
                              title={`Booked on ${site} (Calendar sync)`}
                            >
                              <span className="truncate">{site}</span>
                            </span>
                          ) : (
                            <Link
                              href={`/bookings/new?room_id=${room.id}&check_in_date=${ds}`}
                              aria-label={`New booking: room ${room.room_number}, ${formatDate(ds)}`}
                              className="absolute inset-1 flex items-center justify-center rounded-md text-text-tertiary opacity-0 transition-opacity duration-fast hover:bg-brand-subtle hover:text-brand-text focus-visible:opacity-100 group-hover:opacity-100"
                            >
                              <Plus className="size-4" aria-hidden="true" />
                            </Link>
                          )}
                        </div>
                      )
                    })}

                    {/* Booking bars */}
                    {placed.map(({ bar, span, endsIn, lane }) => {
                      const startsIn = bar.check_in_date >= windowStartStr
                      const status = getStatus(bar.status)
                      return (
                        <Link
                          key={bar.id}
                          href={`/bookings/${bar.id}`}
                          aria-label={`${bar.guest}, ${bar.booking_ref}, ${formatDateRange(bar.check_in_date, bar.check_out_date)}, ${status.label}`}
                          title={`${bar.guest} · ${bar.booking_ref} · ${formatDateRange(bar.check_in_date, bar.check_out_date)} · ${status.label}`}
                          className={cn(
                            'relative z-[2] flex min-w-0 flex-col justify-center overflow-hidden px-2.5 transition-[filter] duration-fast hover:brightness-[0.97]',
                            lanes === 1 ? 'my-1.5' : 'my-0.5',
                            barTone(bar.status),
                            startsIn ? 'ml-1 rounded-l-md before:absolute before:inset-y-0 before:left-0 before:w-[3px]' : 'rounded-l-none',
                            endsIn ? 'mr-1 rounded-r-md' : 'rounded-r-none',
                            bar.status === 'checked_out' && 'opacity-80',
                          )}
                          style={{ gridColumn: `${bar.colStart + 2} / span ${span}`, gridRow: lane + 1 }}
                        >
                          <span className="truncate font-medium leading-4 text-text-primary">{bar.guest}</span>
                          <span className="truncate font-mono text-xs leading-4 opacity-90">{bar.booking_ref}</span>
                        </Link>
                      )
                    })}

                    {/* Today line */}
                    {todayIdx >= 0 && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none relative z-[1] w-0.5 bg-brand/70"
                        style={{ gridColumn: todayIdx + 2, gridRow: '1 / -1', justifySelf: 'center', marginBlock: lanes > 1 ? -4 : 0 }}
                      />
                    )}
                  </div>
                )
              })}
            </section>
          )
        })}
      </div>
    </div>
  )
}

/* ── Month grid view ─────────────────────────────────────────────────────── */

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function GridView({ monthDate, dayDates, bars, todayStr }: {
  monthDate: Date
  dayDates: Date[]
  bars: BookingBar[]
  todayStr: string
}) {
  const month = monthDate.getUTCMonth()
  const weeks: Date[][] = []
  for (let i = 0; i < dayDates.length; i += 7) weeks.push(dayDates.slice(i, i + 7))

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      <div className="grid grid-cols-7 border-b border-border bg-surface-raised">
        {WEEKDAY_LABELS.map((w) => (
          <div key={w} className="px-2 py-2 text-center text-xs font-medium text-text-secondary">
            {w}
          </div>
        ))}
      </div>
      <div className="divide-y divide-border-muted">
        {weeks.map((week, wi) => (
          <div key={wi} className="grid grid-cols-7 divide-x divide-border-muted">
            {week.map((d) => {
              const ds = isoDate(d)
              const p = isoParts(ds)
              const isToday = ds === todayStr
              const inMonth = new Date(ds + 'T12:00:00Z').getUTCMonth() === month
              const isWeekend = p.dow === 0 || p.dow === 6
              const dayBars = bars.filter((b) => ds >= b.check_in_date && ds < b.check_out_date)
              return (
                <div
                  key={ds}
                  className={cn(
                    'min-h-[72px] p-1.5 sm:min-h-[124px]',
                    !inMonth && 'bg-surface-sunken/50',
                    inMonth && isWeekend && 'bg-surface-raised/60',
                  )}
                >
                  <p className="mb-1 flex items-center justify-between">
                    <span
                      className={cn(
                        'num flex size-6 items-center justify-center rounded-full text-xs font-medium',
                        isToday ? 'bg-brand font-semibold text-brand-fg' : inMonth ? 'text-text-primary' : 'text-text-tertiary',
                      )}
                      aria-label={isToday ? `Today, ${formatDate(ds)}` : undefined}
                    >
                      {p.day}
                    </span>
                    {dayBars.length > 0 && (
                      <span className="num text-xs text-text-tertiary sm:hidden" aria-label={`${dayBars.length} bookings`}>
                        {dayBars.length}
                      </span>
                    )}
                  </p>
                  <div className="hidden space-y-1 sm:block">
                    {dayBars.slice(0, 3).map((b) => (
                      <Link
                        key={b.id}
                        href={`/bookings/${b.id}`}
                        title={`${b.guest} · ${b.booking_ref} · Room ${b.room_number}`}
                        className={cn(
                          'relative block truncate rounded px-1.5 py-0.5 pl-2 text-xs font-medium text-text-primary transition-[filter] duration-fast hover:brightness-[0.97]',
                          barTone(b.status),
                          'before:absolute before:inset-y-0 before:left-0 before:w-[3px]',
                        )}
                      >
                        {b.guest.split(' ')[0]} · {b.room_number}
                      </Link>
                    ))}
                    {dayBars.length > 3 && <p className="px-1.5 text-xs text-text-tertiary">+{dayBars.length - 3} more</p>}
                  </div>
                  {dayBars.length > 0 && (
                    <div className="flex flex-wrap gap-0.5 sm:hidden" aria-hidden="true">
                      {dayBars.slice(0, 4).map((b) => (
                        <span key={b.id} className={cn('h-1.5 w-1.5 rounded-full', dotTone(b.status))} />
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
