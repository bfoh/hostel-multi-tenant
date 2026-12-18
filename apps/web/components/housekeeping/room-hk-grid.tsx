'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { RoomHKCard } from './room-hk-card'

/** Phones show this many rooms first; tablets and desktop show the whole page. */
const PHONE_LIMIT = 12

const RANK: Record<string, number> = { dirty: 0, inspecting: 1, out_of_order: 2, clean: 3 }

type Room = React.ComponentProps<typeof RoomHKCard>['room']

export function RoomHkGrid({ rooms }: { rooms: Room[] }) {
  const [all, setAll] = useState(false)
  // Rooms that need work first (this page only); the server's room order is kept inside each group.
  const ordered = rooms
    .map((room, i) => ({ room, i, rank: RANK[room.housekeeping_status] ?? 9 }))
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .map((x) => x.room)
  const hidden = rooms.length - PHONE_LIMIT

  return (
    <>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
        {ordered.map((room, i) => (
          <div key={room.id} className={cn('min-w-0 sm:contents', !all && i >= PHONE_LIMIT && 'max-sm:hidden')}>
            <RoomHKCard room={room} />
          </div>
        ))}
      </div>
      {hidden > 0 && (
        <Button variant="secondary" className="w-full sm:hidden" aria-expanded={all} onClick={() => setAll((v) => !v)}>
          {all ? 'Show fewer rooms' : `Show ${hidden} more ${hidden === 1 ? 'room' : 'rooms'}`}
        </Button>
      )}
    </>
  )
}
