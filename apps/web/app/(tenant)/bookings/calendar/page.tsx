import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Plus, CalendarRange, LayoutGrid, List as ListIcon } from 'lucide-react'
import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { CalendarListView } from '@/components/bookings/calendar-list-view'

export const metadata: Metadata = { title: 'Occupancy Calendar' }

/* ── Helpers ─────────────────────────────────────────────────────────────── */

function addDays(date: Date, days: number) {
  const d = new Date(date)
  d.setUTCDate(d.getUTCDate() + days)
  return d
}

function isoDate(d: Date) {
  return d.toISOString().split('T')[0]
}

function dayLabel(d: Date) {
  return d.toLocaleDateString('en-GH', { weekday: 'short', day: 'numeric', timeZone: 'UTC' })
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

/* ── Status colours ──────────────────────────────────────────────────────── */

const STATUS_COLOR: Record<string, string> = {
  confirmed:       'bg-brand/90 text-white',
  pending_payment: 'bg-warning/80 text-white',
  checked_in:      'bg-success/90 text-white',
  checked_out:     'bg-border text-text-secondary',
  cancelled:       'bg-danger/20 text-danger line-through',
  no_show:         'bg-danger/20 text-danger',
}

const STATUS_DOT: Record<string, string> = {
  confirmed:       'bg-brand',
  pending_payment: 'bg-warning',
  checked_in:      'bg-success',
  checked_out:     'bg-text-disabled',
  cancelled:       'bg-danger',
  no_show:         'bg-danger',
}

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

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Link href="/bookings" className="flex items-center gap-1 text-sm text-text-secondary hover:text-text-primary transition-colors">
            Bookings
          </Link>
          <span className="text-text-disabled">/</span>
          <h1 className="text-xl font-bold text-text-primary">Occupancy Calendar</h1>
        </div>
        <div className="flex items-center gap-2">
          {/* View switcher */}
          <div className="flex items-center gap-1 rounded-lg border border-border bg-surface-sunken p-1">
            {([
              { key: 'timeline', label: 'Timeline', icon: CalendarRange },
              { key: 'grid',     label: 'Grid',     icon: LayoutGrid },
              { key: 'list',     label: 'List',      icon: ListIcon },
            ] as const).map((v) => (
              <Link
                key={v.key}
                href={viewHref(v.key)}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  view === v.key ? 'bg-surface shadow-sm text-text-primary' : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <v.icon className="h-3.5 w-3.5" />
                {v.label}
              </Link>
            ))}
          </div>

          {view === 'timeline' ? (
            <>
              <Link
                href={`/bookings/calendar?view=timeline&from=${prevFrom}`}
                className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm text-text-secondary hover:bg-surface-raised transition-colors"
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </Link>
              <Link
                href={`/bookings/calendar?view=timeline&from=${isoDate(today)}`}
                className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-text-primary hover:bg-surface-raised transition-colors"
              >
                Today
              </Link>
              <Link
                href={`/bookings/calendar?view=timeline&from=${nextFrom}`}
                className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm text-text-secondary hover:bg-surface-raised transition-colors"
              >
                Next <ChevronRight className="h-4 w-4" />
              </Link>
            </>
          ) : (
            <>
              <Link
                href={`/bookings/calendar?view=${view}&month=${prevMonth}`}
                className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm text-text-secondary hover:bg-surface-raised transition-colors"
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </Link>
              <Link
                href={`/bookings/calendar?view=${view}&month=${thisMonth}`}
                className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-text-primary hover:bg-surface-raised transition-colors"
              >
                Today
              </Link>
              <Link
                href={`/bookings/calendar?view=${view}&month=${nextMonth}`}
                className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm text-text-secondary hover:bg-surface-raised transition-colors"
              >
                Next <ChevronRight className="h-4 w-4" />
              </Link>
              <span className="px-2 text-sm font-medium text-text-primary">
                {monthDate.toLocaleDateString('en-GH', { month: 'long', year: 'numeric', timeZone: 'UTC' })}
              </span>
            </>
          )}

          <Link
            href="/bookings/new"
            className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" /> New booking
          </Link>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 text-xs">
        {Object.entries({
          confirmed:       'Confirmed',
          checked_in:      'Checked in',
          pending_payment: 'Pending payment',
          checked_out:     'Checked out',
        }).map(([s, label]) => (
          <span key={s} className="flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full ${STATUS_DOT[s]}`} />
            {label}
          </span>
        ))}
      </div>

      {view === 'timeline' && (
        <TimelineView
          rooms={rooms}
          blocks={blocks}
          barsByRoom={barsByRoom}
          elsewhere={elsewhere}
          dayDates={dayDates}
          todayStr={todayStr}
        />
      )}

      {view === 'grid' && (
        <GridView
          monthDate={monthDate}
          dayDates={dayDates}
          bars={bars}
          todayStr={todayStr}
        />
      )}

      {view === 'list' && (
        <CalendarListView
          bookings={bars
            .filter((b) => {
              // List view shows bookings whose stay overlaps the actual
              // month, not the grid's padding days.
              const monthStart = isoDate(new Date(Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth(), 1)))
              const monthEnd   = isoDate(new Date(Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth() + 1, 0)))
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
            }))}
          todayStr={todayStr}
        />
      )}

      {view === 'timeline' && (
        <p className="text-xs text-text-tertiary text-center">
          Showing {TIMELINE_DAYS} days from {windowStart.toLocaleDateString('en-GH', { dateStyle: 'medium', timeZone: 'UTC' })}.
          Click any booking bar to open it. Click an empty cell to create a booking for that room and date.
        </p>
      )}
    </div>
  )
}

/* ── Timeline view (existing Gantt-style table) ─────────────────────────── */

function TimelineView({ rooms, blocks, barsByRoom, elsewhere, dayDates, todayStr }: {
  rooms: RoomRow[]
  blocks: string[]
  barsByRoom: Map<string, BookingBar[]>
  elsewhere: Map<string, Map<string, string>>
  dayDates: Date[]
  todayStr: string
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-surface">
      {rooms.length === 0 ? (
        <div className="p-12 text-center">
          <p className="text-sm text-text-secondary">No rooms found. Add rooms to see the calendar.</p>
        </div>
      ) : (
        <table className="min-w-full border-collapse text-xs">
          <thead>
            <tr>
              <th className="sticky left-0 z-20 min-w-[120px] border-b border-r border-border bg-surface-raised px-3 py-2 text-left text-xs font-semibold text-text-secondary">
                Room
              </th>
              {dayDates.map(d => {
                const ds     = isoDate(d)
                const isToday = ds === todayStr
                const isWeekend = d.getUTCDay() === 0 || d.getUTCDay() === 6
                return (
                  <th
                    key={ds}
                    className={`min-w-[80px] border-b border-r border-border px-1 py-2 text-center font-medium ${
                      isToday
                        ? 'bg-primary/10 text-primary'
                        : isWeekend
                          ? 'bg-surface-sunken text-text-tertiary'
                          : 'bg-surface-raised text-text-secondary'
                    }`}
                  >
                    {dayLabel(d)}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {blocks.map(block => {
              const blockRooms = rooms.filter(r => (r.block ?? 'Main') === block)
              return (
                <>
                  <tr key={`block-${block}`}>
                    <td
                      colSpan={dayDates.length + 1}
                      className="border-b border-border bg-surface-sunken px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-text-tertiary"
                    >
                      {block}
                    </td>
                  </tr>

                  {blockRooms.map(room => {
                    const roomBars = barsByRoom.get(room.id) ?? []
                    return (
                      <tr key={room.id} className="group">
                        <td className="sticky left-0 z-10 border-b border-r border-border bg-surface px-3 py-0 group-hover:bg-surface-raised transition-colors">
                          <div className="py-2 leading-tight">
                            <p className="font-semibold text-text-primary">{room.room_number}</p>
                            <p className="text-[10px] text-text-tertiary truncate max-w-[100px]">{room.category}</p>
                          </div>
                        </td>

                        {dayDates.map((d, colIdx) => {
                          const ds      = isoDate(d)
                          const isToday = ds === todayStr
                          const isWeekend = d.getUTCDay() === 0 || d.getUTCDay() === 6

                          const bar = roomBars.find(b => b.colStart === colIdx)
                          const coveredByBar = roomBars.some(
                            b => b.colStart < colIdx && b.colStart + b.colSpan > colIdx
                          )

                          if (coveredByBar) return null

                          if (bar) {
                            return (
                              <td
                                key={ds}
                                colSpan={bar.colSpan}
                                className="border-b border-r border-border px-0.5 py-0.5"
                              >
                                <Link
                                  href={`/bookings/${bar.id}`}
                                  className={`flex h-full min-h-[44px] flex-col justify-center rounded px-2 py-1 transition-opacity hover:opacity-80 ${STATUS_COLOR[bar.status] ?? 'bg-border text-text-secondary'}`}
                                  title={`${bar.guest} · ${bar.booking_ref} · ${bar.check_in_date} → ${bar.check_out_date}`}
                                >
                                  <p className="font-semibold truncate leading-tight">{bar.guest.split(' ')[0]}</p>
                                  <p className="text-[10px] opacity-80 truncate">{bar.booking_ref}</p>
                                </Link>
                              </td>
                            )
                          }

                          const site = elsewhere.get(room.id)?.get(ds)
                          if (site) {
                            return (
                              <td key={ds} className="border-b border-r border-border px-0.5 py-0.5">
                                <span
                                  className="flex h-full min-h-[44px] items-center justify-center rounded border border-dashed border-border bg-surface-sunken px-1 text-[10px] font-medium text-text-tertiary"
                                  title={`Booked on ${site} (Calendar sync)`}
                                >
                                  <span className="truncate">{site}</span>
                                </span>
                              </td>
                            )
                          }

                          return (
                            <td
                              key={ds}
                              className={`border-b border-r border-border h-[44px] ${
                                isToday
                                  ? 'bg-primary/5'
                                  : isWeekend
                                    ? 'bg-surface-sunken/60'
                                    : ''
                              }`}
                            >
                              <Link
                                href={`/bookings/new?room_id=${room.id}&check_in_date=${ds}`}
                                className="block h-full w-full opacity-0 group-hover:opacity-100 transition-opacity"
                                title="Create booking"
                              >
                                <span className="flex h-full items-center justify-center text-text-disabled hover:text-primary">
                                  +
                                </span>
                              </Link>
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                </>
              )
            })}
          </tbody>
        </table>
      )}
    </div>
  )
}

/* ── Grid view (month calendar, AMP Lodge-style day pills) ──────────────── */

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
    <div className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className="grid grid-cols-7 border-b border-border bg-surface-raised">
        {WEEKDAY_LABELS.map((w) => (
          <div key={w} className="px-2 py-2 text-center text-xs font-semibold text-text-secondary">{w}</div>
        ))}
      </div>
      <div className="divide-y divide-border">
        {weeks.map((week, wi) => (
          <div key={wi} className="grid grid-cols-7 divide-x divide-border">
            {week.map((d) => {
              const ds = isoDate(d)
              const isToday = ds === todayStr
              const inMonth = d.getUTCMonth() === month
              const dayBars = bars.filter((b) => ds >= b.check_in_date && ds < b.check_out_date)
              return (
                <div
                  key={ds}
                  className={`min-h-[120px] p-1.5 ${inMonth ? '' : 'bg-surface-sunken/40'} ${isToday ? 'bg-primary/5' : ''}`}
                >
                  <p className={`mb-1 text-[11px] font-medium ${inMonth ? 'text-text-secondary' : 'text-text-disabled'} ${isToday ? 'text-primary font-bold' : ''}`}>
                    {d.getUTCDate()}
                  </p>
                  <div className="space-y-1">
                    {dayBars.slice(0, 3).map((b) => (
                      <Link
                        key={b.id}
                        href={`/bookings/${b.id}`}
                        title={`${b.guest} · ${b.booking_ref} · Room ${b.room_number}`}
                        className={`block truncate rounded px-1.5 py-0.5 text-[10px] font-medium transition-opacity hover:opacity-80 ${STATUS_COLOR[b.status] ?? 'bg-border text-text-secondary'}`}
                      >
                        {b.guest.split(' ')[0]} · {b.room_number}
                      </Link>
                    ))}
                    {dayBars.length > 3 && (
                      <p className="px-1.5 text-[10px] text-text-tertiary">+{dayBars.length - 3} more</p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
