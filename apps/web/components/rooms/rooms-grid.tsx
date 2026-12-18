'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BedDouble, CheckSquare, Plus, SearchX, Trash2, Upload, X } from 'lucide-react'

import { cn } from '@/lib/utils'
import { formatNumber } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { EmptyState } from '@/components/ui/empty-state'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'

interface RoomOccupantSummary {
  bookingId: string
  name:      string
  phone:     string | null
}

export interface RoomCardData {
  id:                 string
  room_number:        string
  block:              string | null
  floor:              number | null
  effectiveStatus:    string
  bedsTaken:          number
  capacity:           number
  housekeeping_status:string
  categoryName:       string | null
  categoryRate:       number | null
  categoryRateUnit:   string | null
  occupants:          RoomOccupantSummary[]
}

/** Room state as one badge. "occupied" means every bed is taken. */
function RoomState({ room }: { room: RoomCardData }) {
  switch (room.effectiveStatus) {
    case 'occupied':    return <StatusBadge status="occupied" label="Full" />
    case 'partial':     return <Badge tone="info" dot>Part filled</Badge>
    case 'available':   return <StatusBadge status="available" label="Empty" />
    default:            return <StatusBadge status={room.effectiveStatus} />
  }
}

/** Beds as segments: filled = taken. Long dorms fall back to one bar. */
function BedMeter({ taken, capacity, muted }: { taken: number; capacity: number; muted?: boolean }) {
  const fill = muted ? 'bg-text-tertiary' : 'bg-brand'
  if (capacity > 8) {
    const pct = capacity ? Math.min(100, (taken / capacity) * 100) : 0
    return (
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-border" aria-hidden="true">
        <div className={cn('h-full rounded-full', fill)} style={{ width: `${pct}%` }} />
      </div>
    )
  }
  return (
    <div className="flex w-full gap-1" aria-hidden="true">
      {Array.from({ length: Math.max(1, capacity) }, (_, i) => (
        <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < taken ? fill : 'bg-border')} />
      ))}
    </div>
  )
}

function guestLine(room: RoomCardData) {
  if (room.effectiveStatus === 'maintenance' || room.effectiveStatus === 'blocked') return 'Out of service'
  if (room.occupants.length === 0) return `${room.capacity} ${room.capacity === 1 ? 'bed' : 'beds'} free`
  const [first, ...rest] = room.occupants
  return rest.length ? `${first.name} +${rest.length}` : first.name
}

function RoomTile({ room, selectMode, selected }: { room: RoomCardData; selectMode: boolean; selected: boolean }) {
  const out = room.effectiveStatus === 'maintenance' || room.effectiveStatus === 'blocked'
  const taken = Math.min(room.bedsTaken, room.capacity)
  const needsCleaning = room.housekeeping_status && room.housekeeping_status !== 'clean'
  return (
    <div
      className={cn(
        'flex h-full min-h-[128px] flex-col gap-2.5 rounded-lg border bg-surface p-3.5 text-left transition-colors duration-fast',
        out && 'bg-surface-sunken/60',
        selected ? 'border-brand ring-2 ring-brand/25' : 'border-border group-hover:border-border-strong group-hover:bg-surface-raised',
      )}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <p className="num max-w-full shrink-0 truncate text-[15px] font-semibold leading-5 text-text-primary">{room.room_number}</p>
          {selectMode ? (
            <Checkbox checked={selected} tabIndex={-1} aria-hidden="true" className="pointer-events-none" />
          ) : (
            <RoomState room={room} />
          )}
        </div>
        <p className="mt-1 truncate text-[13px] leading-[18px] text-text-tertiary">{room.categoryName ?? 'No room type'}</p>
      </div>

      <div className="mt-auto flex flex-col gap-1.5">
        <BedMeter taken={taken} capacity={room.capacity} muted={out} />
        <div className="flex items-center justify-between gap-2 text-[13px] leading-[18px]">
          <span className={cn('min-w-0 truncate', room.occupants.length ? 'text-text-secondary' : 'text-text-tertiary')}>
            {guestLine(room)}
          </span>
          <span className="num shrink-0 text-text-tertiary">{taken}/{room.capacity}</span>
        </div>
        {needsCleaning && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-warning">
            <span className="size-1.5 rounded-full bg-warning-solid" aria-hidden="true" />
            {room.housekeeping_status === 'dirty' ? 'Needs cleaning' : room.housekeeping_status.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())}
          </span>
        )}
      </div>
    </div>
  )
}

export function RoomsGrid({
  rooms,
  toolbar,
  hasRooms = true,
  isFiltered = false,
}: {
  rooms: RoomCardData[]
  /** Search and filter chips, rendered above the board */
  toolbar?: React.ReactNode
  /** False when the property has no rooms at all (first-run state) */
  hasRooms?: boolean
  /** A search or filter is narrowing the list */
  isFiltered?: boolean
}) {
  const router = useRouter()
  const confirm = useConfirm()
  const [selectMode, setSelectMode] = useState(false)
  const [selected, setSelected]     = useState<Set<string>>(new Set())
  const [busy, setBusy]             = useState(false)

  const allSelected = selected.size === rooms.length && rooms.length > 0

  // Group by block, keeping the server's room-number order inside each block.
  const groups = useMemo(() => {
    const map = new Map<string, RoomCardData[]>()
    for (const r of rooms) {
      const key = r.block?.trim() || ''
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(r)
    }
    return Array.from(map.entries()).sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, undefined, { numeric: true })))
  }, [rooms])

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }
  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(rooms.map((r) => r.id)))
  }
  function exitSelect() {
    setSelectMode(false)
    setSelected(new Set())
  }

  async function bulkDelete() {
    if (selected.size === 0) return
    const noun = `${selected.size} room${selected.size === 1 ? '' : 's'}`
    const ok = await confirm({
      title: `Delete ${noun}?`,
      description: 'Rooms that have bookings are skipped. This can’t be undone.',
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    setBusy(true)
    try {
      const res = await fetch('/api/rooms/bulk-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: Array.from(selected) }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error('Couldn’t delete rooms', data.error ?? `Failed (${res.status})`); return }
      if (data.blocked > 0) {
        toast.warning(`${data.deleted} deleted · ${data.blocked} skipped`, 'Rooms with bookings were kept.')
      } else {
        toast.success(`${noun} deleted`)
      }
      setSelected(new Set())
      setSelectMode(false)
      router.refresh()
    } catch (e) {
      toast.error('Couldn’t delete rooms', e instanceof Error ? e.message : undefined)
    } finally {
      setBusy(false)
    }
  }

  if (!hasRooms) {
    return (
      <div className="rounded-lg border border-border bg-surface">
        <EmptyState
          icon={<BedDouble />}
          title="No rooms yet"
          description="Add your rooms one at a time, or import them all from a spreadsheet."
          action={<Button asChild leadingIcon={<Plus />}><Link href="/rooms/new">Add room</Link></Button>}
          secondaryAction={<Button asChild variant="secondary" leadingIcon={<Upload />}><Link href="/rooms/import">Import rooms</Link></Button>}
        />
      </div>
    )
  }

  const selection = !selectMode ? (
    <Button variant="secondary" size="sm" leadingIcon={<CheckSquare />} onClick={() => setSelectMode(true)} disabled={rooms.length === 0}>
      Select
    </Button>
  ) : (
    <div className="flex flex-wrap items-center gap-2" role="region" aria-label="Bulk actions">
      <span className="text-sm font-medium text-text-secondary" aria-live="polite">
        <span className="num">{selected.size}</span> selected
      </span>
      <Button variant="secondary" size="sm" onClick={toggleAll}>
        {allSelected ? 'Clear all' : 'Select all'}
      </Button>
      <Button variant="danger" size="sm" leadingIcon={<Trash2 />} loading={busy} disabled={selected.size === 0} onClick={bulkDelete}>
        Delete{selected.size > 0 ? ` (${selected.size})` : ''}
      </Button>
      <Button variant="ghost" size="sm" leadingIcon={<X />} onClick={exitSelect}>
        Cancel
      </Button>
    </div>
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1">{toolbar}</div>
        <div className="hidden shrink-0 md:block">{selection}</div>
      </div>

      {rooms.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState
            icon={<SearchX />}
            title={isFiltered ? 'No rooms match these filters' : 'No rooms on this page'}
            description={isFiltered ? 'Try another room number, block or guest name, or clear the filters.' : undefined}
            action={<Button asChild variant="secondary"><Link href="/rooms">Clear filters</Link></Button>}
          />
        </div>
      ) : (
        groups.map(([block, list]) => {
          const free = list.reduce((n, r) => n + (['maintenance', 'blocked'].includes(r.effectiveStatus) ? 0 : Math.max(0, r.capacity - r.bedsTaken)), 0)
          return (
            <section key={block || 'none'} aria-labelledby={`block-${block || 'none'}`} className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between gap-3">
                <h2 id={`block-${block || 'none'}`} className="text-base font-semibold text-text-primary">
                  {block ? `Block ${block}` : 'No block'}
                </h2>
                <p className="text-[13px] text-text-tertiary">
                  <span className="num">{formatNumber(list.length)}</span> {list.length === 1 ? 'room' : 'rooms'} · <span className="num">{formatNumber(free)}</span> {free === 1 ? 'bed' : 'beds'} free
                </p>
              </div>
              <ul role="list" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
                {list.map((room) => {
                  const isSel = selected.has(room.id)
                  const label = `Room ${room.room_number}`
                  return (
                    <li key={room.id}>
                      {selectMode ? (
                        <button
                          type="button"
                          onClick={() => toggle(room.id)}
                          aria-pressed={isSel}
                          aria-label={`Select ${label}`}
                          className="group block h-full w-full rounded-lg focus-visible:outline-offset-2"
                        >
                          <RoomTile room={room} selectMode selected={isSel} />
                        </button>
                      ) : (
                        <Link href={`/rooms/${room.id}`} aria-label={label} className="group block h-full rounded-lg focus-visible:outline-offset-2">
                          <RoomTile room={room} selectMode={false} selected={false} />
                        </Link>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })
      )}
    </div>
  )
}
