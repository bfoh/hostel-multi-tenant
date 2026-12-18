'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { MoreHorizontal } from 'lucide-react'

import { Button, IconButton } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { toast } from '@/components/ui/toaster'
import { formatDate } from '@/lib/format'

type HKStatus = 'clean' | 'dirty' | 'inspecting' | 'out_of_order'

/** Same transitions as before: the first is the button, the second the menu. */
const NEXT_ACTIONS: Record<HKStatus, { status: HKStatus; label: string }[]> = {
  dirty:        [{ status: 'inspecting', label: 'Start cleaning' }, { status: 'out_of_order', label: 'Mark out of order' }],
  inspecting:   [{ status: 'clean', label: 'Mark clean' }, { status: 'dirty', label: 'Mark needs cleaning' }],
  clean:        [{ status: 'dirty', label: 'Mark needs cleaning' }, { status: 'inspecting', label: 'Inspect' }],
  out_of_order: [{ status: 'dirty', label: 'Ready to clean' }, { status: 'clean', label: 'Mark clean' }],
}

const OCCUPANCY: Record<string, string> = {
  occupied: 'Occupied',
  reserved: 'Reserved',
  available: 'Vacant',
  maintenance: 'Maintenance',
  blocked: 'Blocked',
}

interface Props {
  room: {
    id: string
    room_number: string
    block: string | null
    floor: number | null
    status: string
    housekeeping_status: HKStatus
    last_cleaned_at: string | null
    last_inspected_at: string | null
    category: { name: string } | { name: string }[] | null
  }
}

export function RoomHKCard({ room }: Props) {
  const router = useRouter()
  const [hkStatus, setHkStatus] = useState<HKStatus>(room.housekeeping_status)
  const [loading, setLoading] = useState<string | null>(null)

  const cat = Array.isArray(room.category) ? room.category[0] : room.category
  const actions = NEXT_ACTIONS[hkStatus] ?? NEXT_ACTIONS.dirty
  const [primary, ...rest] = actions
  const needsWork = hkStatus === 'dirty' || hkStatus === 'inspecting'

  async function updateStatus(newStatus: HKStatus, label: string) {
    setLoading(newStatus)
    const res = await fetch(`/api/rooms/${room.id}/housekeeping`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ housekeeping_status: newStatus }),
    })
    if (res.ok) {
      setHkStatus(newStatus)
      toast.success(`Room ${room.room_number}: ${label.toLowerCase()}`)
      router.refresh()
    } else {
      toast.error('Couldn’t update the room', 'Check your connection and try again.')
    }
    setLoading(null)
  }

  // Occupancy first, so it is the part that never gets cut off.
  const details = [OCCUPANCY[room.status] ?? null, cat?.name, room.floor != null ? `Floor ${room.floor}` : null].filter(Boolean)
  const history = room.last_inspected_at && hkStatus === 'clean'
    ? `Inspected ${formatDate(room.last_inspected_at, 'dayMonth')}`
    : room.last_cleaned_at
      ? `Cleaned ${formatDate(room.last_cleaned_at, 'dayMonth')}`
      : 'Not cleaned yet'

  const menuItems = (items: { status: HKStatus; label: string }[]) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label={`More actions for room ${room.room_number}`} icon={<MoreHorizontal />} variant="secondary" size="sm" disabled={!!loading} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {items.map((a) => (
          <DropdownMenuItem key={a.status} onSelect={() => updateStatus(a.status, a.label)}>
            {a.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const primaryButton = (className?: string) => (
    <Button
      className={className}
      size="sm"
      variant={needsWork ? 'primary' : 'secondary'}
      loading={loading === primary.status}
      disabled={!!loading && loading !== primary.status}
      onClick={() => updateStatus(primary.status, primary.label)}
    >
      {primary.label}
    </Button>
  )

  return (
    <>
      {/* Phone: a compact row. Rooms that need work keep their next step as a
          button; for ready rooms every change sits in the menu. */}
      <div className="flex items-center gap-3 rounded-lg border border-border bg-surface py-2.5 pl-4 pr-2.5 sm:hidden">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2">
            <span className="text-base font-semibold leading-6 text-text-primary">{room.room_number}</span>
            <StatusBadge status={hkStatus} />
          </p>
          <p className="text-[13px] leading-[18px] text-text-secondary">{details.join(' · ')}</p>
          <p className="text-[13px] leading-[18px] text-text-tertiary">{history}</p>
        </div>
        {needsWork && primaryButton()}
        {menuItems(needsWork ? rest : actions)}
      </div>

      <article aria-label={`Room ${room.room_number}`} className="hidden flex-col gap-3 rounded-lg border border-border bg-surface p-4 sm:flex">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-lg font-semibold leading-6 tracking-[-0.01em] text-text-primary">{room.room_number}</p>
            <p className="text-[13px] leading-[18px] text-text-secondary">{details.join(' · ')}</p>
            <p className="text-[13px] leading-[18px] text-text-tertiary">{history}</p>
          </div>
          <StatusBadge status={hkStatus} />
        </div>
        <div className="mt-auto flex items-center gap-2">
          {primaryButton('flex-1')}
          {menuItems(rest)}
        </div>
      </article>
    </>
  )
}
