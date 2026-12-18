import type { Metadata } from 'next'
import Link from 'next/link'
import { Plus, Upload, Shapes, MoreHorizontal } from 'lucide-react'

import { getRoomsWithCurrentBooking } from '@/lib/data/rooms'
import { RoomsGrid, type RoomCardData } from '@/components/rooms/rooms-grid'
import { ListPagination } from '@/components/ui/list-pagination'
import { normalisePage, paginateRows } from '@/lib/data/listing'
import { PageHeader } from '@/components/ui/page-header'
import { Button, IconButton } from '@/components/ui/button'
import { SearchInput } from '@/components/ui/filter-bar'
import { filterChipClass } from '@/components/ui/filter-chip'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { formatNumber, formatPercent } from '@/lib/format'

export const metadata: Metadata = { title: 'Rooms' }

/** Board filters. Presentation only: the same rooms, narrowed on screen. */
const VIEWS = [
  { key: 'all',      label: 'All rooms' },
  { key: 'empty',    label: 'Empty' },
  { key: 'partial',  label: 'Part filled' },
  { key: 'full',     label: 'Full' },
  { key: 'out',      label: 'Out of service' },
  { key: 'cleaning', label: 'Needs cleaning' },
] as const
type ViewKey = (typeof VIEWS)[number]['key']

function inView(room: RoomCardData, view: ViewKey) {
  switch (view) {
    case 'empty':    return room.effectiveStatus === 'available'
    case 'partial':  return room.effectiveStatus === 'partial'
    case 'full':     return room.effectiveStatus === 'occupied'
    case 'out':      return room.effectiveStatus === 'maintenance' || room.effectiveStatus === 'blocked'
    case 'cleaning': return room.housekeeping_status !== 'clean'
    default:         return true
  }
}

export default async function RoomsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; view?: string }>
}) {
  const { q = '', page: pageParam, view: viewParam } = await searchParams
  const view: ViewKey = (VIEWS.find((v) => v.key === viewParam)?.key ?? 'all')
  const rooms = await getRoomsWithCurrentBooking()

  const cards: RoomCardData[] = rooms.map((room) => {
    const category = Array.isArray(room.category) ? room.category[0] : room.category
    const occupants = room.activeBookings.flatMap((booking: any) => {
      const occupant = Array.isArray(booking.occupant)
        ? booking.occupant[0]
        : booking.occupant

      if (!occupant) return []

      const name = `${occupant.first_name ?? ''} ${occupant.last_name ?? ''}`.trim()

      return [{
        bookingId: booking.id,
        name: name || 'Unnamed occupant',
        phone: occupant.phone ?? null,
      }]
    }).sort((a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))

    return {
      id:                  room.id,
      room_number:         room.room_number,
      block:               room.block,
      floor:               room.floor ?? null,
      effectiveStatus:     room.effectiveStatus,
      bedsTaken:           room.bedsTaken,
      capacity:            room.capacity,
      housekeeping_status: room.housekeeping_status,
      categoryName:        category?.name ?? null,
      categoryRate:        category?.base_rate ?? null,
      categoryRateUnit:    category?.rate_unit ?? null,
      occupants,
    }
  })

  // Search: same fields as before (room, block, floor, type, guest name/phone)
  const query = q.trim().toLowerCase()
  const searched = query
    ? cards.filter((room) => [
        room.room_number,
        room.block,
        room.floor == null ? null : String(room.floor),
        room.categoryName,
        ...room.occupants.flatMap((occupant) => [occupant.name, occupant.phone]),
      ].some((value) => value?.toLowerCase().includes(query)))
    : cards
  const counts = Object.fromEntries(VIEWS.map((v) => [v.key, searched.filter((r) => inView(r, v.key)).length])) as Record<ViewKey, number>
  const filtered = searched.filter((r) => inView(r, view))
  const paged = paginateRows(filtered, normalisePage(pageParam))

  const totalBeds = cards.reduce((sum, r) => sum + r.capacity, 0)
  const bedsTaken = cards.reduce((sum, r) => sum + Math.min(r.bedsTaken, r.capacity), 0)
  const occupancy = totalBeds ? (bedsTaken / totalBeds) * 100 : 0
  const isFiltered = Boolean(query) || view !== 'all'

  const viewHref = (key: ViewKey) => {
    const p = new URLSearchParams()
    if (q) p.set('q', q)
    if (key !== 'all') p.set('view', key)
    const s = p.toString()
    return s ? `/rooms?${s}` : '/rooms'
  }

  const toolbar = cards.length > 0 ? (
    <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
      <form method="get" role="search" className="w-full lg:max-w-xs">
        {view !== 'all' && <input type="hidden" name="view" value={view} />}
        <SearchInput name="q" defaultValue={q} placeholder="Search room, block or guest" aria-label="Search rooms" />
      </form>
      <nav aria-label="Filter rooms" className="scroll-fade-x no-scrollbar -mx-4 flex min-w-0 flex-1 items-center gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0 lg:[mask-image:none]">
        {VIEWS.map((v) => {
          const on = v.key === view
          return (
            <Link key={v.key} href={viewHref(v.key)} aria-current={on ? 'page' : undefined} className={filterChipClass(on)}>
              {v.label}
              <span className={on ? 'num text-xs text-brand-fg/80' : 'num text-xs text-text-tertiary'}>{counts[v.key]}</span>
            </Link>
          )
        })}
      </nav>
    </div>
  ) : null

  return (
    <>
      <PageHeader
        title="Rooms"
        description={
          cards.length > 0
            ? <>{formatNumber(cards.length)} rooms · <span className="num">{formatNumber(bedsTaken)}</span> of <span className="num">{formatNumber(totalBeds)}</span> beds taken ({formatPercent(occupancy, 0)})</>
            : 'Your rooms, who is in them and which beds are free.'
        }
        actions={
          <>
            <Button variant="secondary" asChild leadingIcon={<Shapes />}>
              <Link href="/rooms/categories">Room types</Link>
            </Button>
            <Button variant="secondary" asChild leadingIcon={<Upload />}>
              <Link href="/rooms/import">Import</Link>
            </Button>
            <Button asChild leadingIcon={<Plus />}>
              <Link href="/rooms/new">Add room</Link>
            </Button>
          </>
        }
        mobileActions={
          <>
            <Button asChild leadingIcon={<Plus />} className="flex-1">
              <Link href="/rooms/new">Add room</Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton variant="secondary" label="More actions" icon={<MoreHorizontal />} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link href="/rooms/categories"><Shapes />Room types</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/rooms/import"><Upload />Import rooms</Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      <RoomsGrid rooms={paged.rows} toolbar={toolbar} hasRooms={cards.length > 0} isFiltered={isFiltered} />

      {paged.total > paged.pageSize && (
        <ListPagination
          pathname="/rooms"
          page={paged.page}
          pageSize={paged.pageSize}
          total={paged.total}
          params={{ q, view: view === 'all' ? undefined : view }}
        />
      )}
    </>
  )
}
