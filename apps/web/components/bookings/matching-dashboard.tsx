'use client'

import { useState, useTransition, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { User, CheckCircle2, AlertTriangle, XCircle, Settings, Home } from 'lucide-react'

import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Badge, StatusBadge, CountBadge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { SearchInput } from '@/components/ui/filter-bar'
import { Select } from '@/components/ui/select'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Textarea } from '@/components/ui/input'
import { formatDateRange } from '@/lib/format'
import { cn } from '@/lib/utils'
import { calculateCompatibility, calculateRoomHarmonyScore, type OccupantMatchingProfile } from '@/lib/matching'
import { isInRoomTonight } from '@/lib/data/room-occupancy'

interface Occupant {
  id: string
  first_name: string
  last_name: string
  other_names: string | null
  phone: string
  email: string | null
  student_id: string | null
  institution: string | null
}

interface Booking {
  id: string
  status: string
  check_in_date: string
  check_out_date: string
  occupant_id: string
  room_id: string | null
  booking_ref: string
  occupant: Occupant | null
}

interface RoomCategory {
  id: string
  name: string
  type: string
  capacity: number
  base_rate: number
  rate_unit: string
}

interface Room {
  id: string
  room_number: string
  block: string | null
  floor: number | null
  status: string
  category: RoomCategory | RoomCategory[] | null
}

interface Props {
  rooms: Room[]
  bookings: Booking[]
  /** yyyy-mm-dd, from the server, so the server and browser agree. */
  today: string
  profiles: OccupantMatchingProfile[]
  matchingEnabled: boolean
}

export function MatchingDashboard({ rooms, bookings, profiles, matchingEnabled, today }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  
  // UI States
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null)
  const [blockFilter, setBlockFilter] = useState<string>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  
  // Dialog / Drawer States
  const [compareRoomId, setCompareRoomId] = useState<string | null>(null)
  const [isConfirmingReassign, setIsConfirmingReassign] = useState(false)
  const [targetRoomId, setTargetRoomId] = useState<string | null>(null)
  const [reassignReason, setReassignReason] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Map profile details for lookup
  const profileMap = useMemo(() => {
    return new Map<string, OccupantMatchingProfile>(
      profiles.map(p => [p.occupant_id!, p])
    )
  }, [profiles])

  // Get active rooms (capacity > 1)
  const sharedRooms = useMemo(() => {
    return rooms.filter(room => {
      const cat = Array.isArray(room.category) ? room.category[0] : room.category
      return cat && cat.capacity > 1
    })
  }, [rooms])

  // Get list of unique blocks for filtering
  const blocks = useMemo(() => {
    const set = new Set(rooms.map(r => r.block).filter(Boolean))
    return Array.from(set) as string[]
  }, [rooms])

  // Get list of shared room categories for filtering
  const categories = useMemo(() => {
    const list: { id: string; name: string }[] = []
    const ids = new Set<string>()
    rooms.forEach(r => {
      const cat = Array.isArray(r.category) ? r.category[0] : r.category
      if (cat && cat.capacity > 1 && !ids.has(cat.id)) {
        ids.add(cat.id)
        list.push({ id: cat.id, name: cat.name })
      }
    })
    return list
  }, [rooms])

  // Map of room_id to every current or future booking in that room. The
  // clash checks need all of them; the room cards show tonight's only.
  const activeBookingsByRoom = useMemo(() => {
    const map = new Map<string, Booking[]>()
    bookings.forEach(b => {
      if (b.room_id) {
        const list = map.get(b.room_id) ?? []
        list.push(b)
        map.set(b.room_id, list)
      }
    })
    return map
  }, [bookings])

  // Selected Booking
  const selectedBooking = useMemo(() => {
    return bookings.find(b => b.id === selectedBookingId) ?? null
  }, [bookings, selectedBookingId])

  const selectedProfile = useMemo(() => {
    if (!selectedBooking) return null
    return profileMap.get(selectedBooking.occupant_id) ?? null
  }, [selectedBooking, profileMap])

  // List of incoming / unassigned bookings for shared rooms
  // Unassigned in this workspace = bookings that are for a shared category, and status is pending_payment or confirmed
  const pendingBookings = useMemo(() => {
    return bookings.filter(b => {
      // Find room category capacity
      let isShared = false
      if (b.room_id) {
        const room = rooms.find(r => r.id === b.room_id)
        const cat = room ? (Array.isArray(room.category) ? room.category[0] : room.category) : null
        isShared = cat ? cat.capacity > 1 : false
      } else {
        // If room_id is null, check category or default to true for waitlists
        isShared = true
      }

      const notCheckedIn = ['pending_payment', 'confirmed'].includes(b.status)
      const name = `${b.occupant?.first_name ?? ''} ${b.occupant?.last_name ?? ''}`.toLowerCase()
      const queryMatches = name.includes(searchQuery.toLowerCase()) || (b.booking_ref.toLowerCase().includes(searchQuery.toLowerCase()))

      return isShared && notCheckedIn && queryMatches
    })
  }, [bookings, rooms, searchQuery])

  // Date overlapping helper
  // Stays share a night only if one starts before the other ends: leaving
  // on the day another arrives is not a clash.
  function doDatesOverlap(checkIn1: string, checkOut1: string, checkIn2: string, checkOut2: string) {
    return checkIn1 < checkOut2 && checkOut1 > checkIn2
  }

  // Calculate compatibility mapping for the selected booking against all shared rooms
  const roomCompatibilityScores = useMemo(() => {
    if (!selectedBooking) return new Map<string, { score: number; overlapsCount: number; isFull: boolean; conflictingBedsCount: number }>()

    const map = new Map<string, { score: number; overlapsCount: number; isFull: boolean; conflictingBedsCount: number }>()

    sharedRooms.forEach(room => {
      const cat = Array.isArray(room.category) ? room.category[0] : room.category
      const capacity = cat?.capacity ?? 1

      // Find current occupants in this room that overlap with selected booking's dates
      const roomBookings = activeBookingsByRoom.get(room.id) ?? []
      const overlappingBookings = roomBookings.filter(b => 
        b.id !== selectedBooking.id && 
        doDatesOverlap(selectedBooking.check_in_date, selectedBooking.check_out_date, b.check_in_date, b.check_out_date)
      )

      const profilesInRoom = overlappingBookings
        .map(b => profileMap.get(b.occupant_id))
        .filter(Boolean) as OccupantMatchingProfile[]

      const score = calculateRoomHarmonyScore(selectedProfile, profilesInRoom)
      const isFull = overlappingBookings.length >= capacity

      map.set(room.id, {
        score,
        overlapsCount: overlappingBookings.length,
        isFull,
        conflictingBedsCount: overlappingBookings.length
      })
    })

    return map
  }, [selectedBooking, selectedProfile, sharedRooms, activeBookingsByRoom, profileMap])

  // Filtered rooms grid
  const filteredRooms = useMemo(() => {
    return sharedRooms.filter(room => {
      const cat = Array.isArray(room.category) ? room.category[0] : room.category
      if (!cat) return false
      
      const blockMatches = blockFilter === 'all' || room.block === blockFilter
      const catMatches = categoryFilter === 'all' || cat.id === categoryFilter
      
      return blockMatches && catMatches
    })
  }, [sharedRooms, blockFilter, categoryFilter])

  // Handle reassigning room
  async function executeReassignment() {
    if (!selectedBookingId || !targetRoomId || !selectedBooking) return
    setErrorMsg(null)

    const res = await fetch(`/api/bookings/${selectedBookingId}/reassign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        room_id: targetRoomId,
        reason: reassignReason,
        expected_room_id: selectedBooking.room_id,
        expected_status: selectedBooking.status,
      })
    })

    const data = await res.json().catch(() => ({}))

    if (!res.ok) {
      setErrorMsg(data.error ?? 'Failed to reassign room.')
    } else {
      setIsConfirmingReassign(false)
      setCompareRoomId(null)
      setSelectedBookingId(null)
      setTargetRoomId(null)
      setReassignReason('')
      startTransition(() => {
        router.refresh()
      })
    }
  }

  // Conflict and Friction analyzer helper
  const frictionAnalysis = useMemo(() => {
    if (!selectedBooking || !compareRoomId) return []
    const room = sharedRooms.find(r => r.id === compareRoomId)
    if (!room) return []

    const roomBookings = activeBookingsByRoom.get(room.id) ?? []
    const overlappingBookings = roomBookings.filter(b => 
      b.id !== selectedBooking.id && 
      doDatesOverlap(selectedBooking.check_in_date, selectedBooking.check_out_date, b.check_in_date, b.check_out_date)
    )

    const analysis: {
      label: string
      guestVal: string
      roommateVals: { name: string; val: string }[]
      severity: 'none' | 'warning' | 'danger'
      explanation: string
    }[] = []

    const gProf = selectedProfile ?? {
      cleanliness: null, sleep_schedule: null, study_preference: null,
      guest_frequency: null, noise_tolerance: null, ac_preference: null,
      hobbies: [], religion: null, religiosity_level: null, relationship_status: null
    }

    // Cleanliness (Scale 1-5)
    if (typeof gProf.cleanliness === 'number') {
      const roommates = overlappingBookings.map(b => {
        const p = profileMap.get(b.occupant_id)
        return {
          name: `${b.occupant?.first_name} ${b.occupant?.last_name}`,
          val: p?.cleanliness ? `${p.cleanliness}/5 Cleanliness` : 'Unspecified'
        }
      })
      
      let severity: 'none' | 'warning' | 'danger' = 'none'
      let explanation = 'Cleanliness preferences are compatible.'
      
      const maxDiff = Math.max(...overlappingBookings.map(b => {
        const p = profileMap.get(b.occupant_id)
        return p?.cleanliness ? Math.abs(gProf.cleanliness! - p.cleanliness) : 0
      }), 0)

      if (maxDiff >= 3) {
        severity = 'danger'
        explanation = 'Significant difference in cleanliness habits. Messy vs neat conflicts may occur.'
      } else if (maxDiff >= 2) {
        severity = 'warning'
        explanation = 'Moderate difference in cleanliness. Simple communication is advised.'
      }

      analysis.push({
        label: 'Cleanliness Habit',
        guestVal: `${gProf.cleanliness}/5 Cleanliness`,
        roommateVals: roommates,
        severity,
        explanation
      })
    }

    // Sleep Schedule
    if (gProf.sleep_schedule) {
      const roommates = overlappingBookings.map(b => {
        const p = profileMap.get(b.occupant_id)
        return {
          name: `${b.occupant?.first_name} ${b.occupant?.last_name}`,
          val: p?.sleep_schedule ? p.sleep_schedule.replace('_', ' ') : 'Unspecified'
        }
      })

      let severity: 'none' | 'warning' | 'danger' = 'none'
      let explanation = 'Sleep schedules are compatible.'

      const hasOpposite = overlappingBookings.some(b => {
        const p = profileMap.get(b.occupant_id)
        return p?.sleep_schedule && (
          (gProf.sleep_schedule === 'early_bird' && p.sleep_schedule === 'night_owl') ||
          (gProf.sleep_schedule === 'night_owl' && p.sleep_schedule === 'early_bird')
        )
      })

      if (hasOpposite) {
        severity = 'danger'
        explanation = 'Opposing sleep schedules (Early Bird vs Night Owl). High risk of noise or light disturbance.'
      }

      analysis.push({
        label: 'Sleep Schedule',
        guestVal: gProf.sleep_schedule.replace('_', ' '),
        roommateVals: roommates,
        severity,
        explanation
      })
    }

    // Study Preference
    if (gProf.study_preference) {
      const roommates = overlappingBookings.map(b => {
        const p = profileMap.get(b.occupant_id)
        return {
          name: `${b.occupant?.first_name} ${b.occupant?.last_name}`,
          val: p?.study_preference ? p.study_preference.replace(/_/g, ' ') : 'Unspecified'
        }
      })

      let severity: 'none' | 'warning' | 'danger' = 'none'
      let explanation = 'Study preferences are compatible.'

      const hasConflict = overlappingBookings.some(b => {
        const p = profileMap.get(b.occupant_id)
        return p?.study_preference && (
          (gProf.study_preference === 'in_room_quiet' && p.study_preference === 'in_room_background_noise') ||
          (gProf.study_preference === 'in_room_background_noise' && p.study_preference === 'in_room_quiet')
        )
      })

      if (hasConflict) {
        severity = 'danger'
        explanation = 'Study noise conflict. One roommate requires silence, another prefers background noise.'
      }

      analysis.push({
        label: 'Study Habits',
        guestVal: gProf.study_preference.replace(/_/g, ' '),
        roommateVals: roommates,
        severity,
        explanation
      })
    }

    // Guest Frequency
    if (gProf.guest_frequency) {
      const roommates = overlappingBookings.map(b => {
        const p = profileMap.get(b.occupant_id)
        return {
          name: `${b.occupant?.first_name} ${b.occupant?.last_name}`,
          val: p?.guest_frequency ? p.guest_frequency : 'Unspecified'
        }
      })

      let severity: 'none' | 'warning' | 'danger' = 'none'
      let explanation = 'Guest preferences are compatible.'

      const hasExtreme = overlappingBookings.some(b => {
        const p = profileMap.get(b.occupant_id)
        return p?.guest_frequency && (
          (gProf.guest_frequency === 'none' && p.guest_frequency === 'frequent') ||
          (gProf.guest_frequency === 'frequent' && p.guest_frequency === 'none')
        )
      })

      if (hasExtreme) {
        severity = 'danger'
        explanation = 'Extreme visitor conflict. One roommate prefers no guests, another welcomes frequent guests.'
      } else if (gProf.guest_frequency === 'frequent' || overlappingBookings.some(b => profileMap.get(b.occupant_id)?.guest_frequency === 'frequent')) {
        severity = 'warning'
        explanation = 'Frequent visitors may create noise or space concerns.'
      }

      analysis.push({
        label: 'Guest Tolerance',
        guestVal: gProf.guest_frequency,
        roommateVals: roommates,
        severity,
        explanation
      })
    }

    // Noise Tolerance (1-5)
    if (typeof gProf.noise_tolerance === 'number') {
      const roommates = overlappingBookings.map(b => {
        const p = profileMap.get(b.occupant_id)
        return {
          name: `${b.occupant?.first_name} ${b.occupant?.last_name}`,
          val: p?.noise_tolerance ? `${p.noise_tolerance}/5 Tolerance` : 'Unspecified'
        }
      })

      let severity: 'none' | 'warning' | 'danger' = 'none'
      let explanation = 'Noise tolerance is aligned.'

      const maxDiff = Math.max(...overlappingBookings.map(b => {
        const p = profileMap.get(b.occupant_id)
        return p?.noise_tolerance ? Math.abs(gProf.noise_tolerance! - p.noise_tolerance) : 0
      }), 0)

      if (maxDiff >= 3) {
        severity = 'danger'
        explanation = 'High noise tolerance mismatch. Might lead to noise complaints or tension.'
      } else if (maxDiff >= 2) {
        severity = 'warning'
        explanation = 'Slight difference in noise tolerance. Respectful boundaries should resolve it.'
      }

      analysis.push({
        label: 'Noise Tolerance',
        guestVal: `${gProf.noise_tolerance}/5 Tolerance`,
        roommateVals: roommates,
        severity,
        explanation
      })
    }

    // AC Preference
    if (gProf.ac_preference) {
      const roommates = overlappingBookings.map(b => {
        const p = profileMap.get(b.occupant_id)
        return {
          name: `${b.occupant?.first_name} ${b.occupant?.last_name}`,
          val: p?.ac_preference ? p.ac_preference.replace(/_/g, ' ') : 'Unspecified'
        }
      })

      let severity: 'none' | 'warning' | 'danger' = 'none'
      let explanation = 'AC air preferences are aligned.'

      const hasConflict = overlappingBookings.some(b => {
        const p = profileMap.get(b.occupant_id)
        return p?.ac_preference && (
          (gProf.ac_preference === 'ac_cold' && p.ac_preference === 'fan_only') ||
          (gProf.ac_preference === 'fan_only' && p.ac_preference === 'ac_cold')
        )
      })

      if (hasConflict) {
        severity = 'danger'
        explanation = 'Opposing temperature styles (Cold AC vs Fan Only). May cause disputes over room temperature.'
      }

      analysis.push({
        label: 'AC & Air Style',
        guestVal: gProf.ac_preference.replace(/_/g, ' '),
        roommateVals: roommates,
        severity,
        explanation
      })
    }

    // Religion & Religiosity
    if (gProf.religion) {
      const roommates = overlappingBookings.map(b => {
        const p = profileMap.get(b.occupant_id)
        return {
          name: `${b.occupant?.first_name} ${b.occupant?.last_name}`,
          val: p?.religion 
            ? `${p.religion.toUpperCase()} (${p.religiosity_level ?? 'moderate'})`
            : 'Unspecified'
        }
      })

      let severity: 'none' | 'warning' | 'danger' = 'none'
      let explanation = 'Religious preferences are compatible.'

      const devoutMismatch = overlappingBookings.some(b => {
        const p = profileMap.get(b.occupant_id)
        return p?.religion && (
          (gProf.religiosity_level === 'devout' && p.religiosity_level === 'not_religious') ||
          (gProf.religiosity_level === 'not_religious' && p.religiosity_level === 'devout')
        )
      })

      if (devoutMismatch) {
        severity = 'warning'
        explanation = 'Difference in religiosity level (Devout vs Not Religious). Roommates should practice mutual respect.'
      }

      analysis.push({
        label: 'Religion & Lifestyle',
        guestVal: `${gProf.religion.toUpperCase()} (${gProf.religiosity_level ?? 'moderate'})`,
        roommateVals: roommates,
        severity,
        explanation
      })
    }

    // Relationship Status
    if (gProf.relationship_status) {
      const roommates = overlappingBookings.map(b => {
        const p = profileMap.get(b.occupant_id)
        return {
          name: `${b.occupant?.first_name} ${b.occupant?.last_name}`,
          val: p?.relationship_status ? p.relationship_status : 'Unspecified'
        }
      })

      analysis.push({
        label: 'Relationship Status',
        guestVal: gProf.relationship_status,
        roommateVals: roommates,
        severity: 'none',
        explanation: 'Status differences have no direct friction triggers.'
      })
    }

    return analysis
  }, [selectedBooking, selectedProfile, compareRoomId, sharedRooms, activeBookingsByRoom, profileMap])

  const [assigning, setAssigning] = useState(false)
  async function confirmAssign() {
    setAssigning(true)
    try {
      await executeReassignment()
    } finally {
      setAssigning(false)
    }
  }

  const scoreVariant = (s: number): 'success' | 'warning' | 'danger' => (s >= 80 ? 'success' : s >= 60 ? 'warning' : 'danger')
  const sleepLabel = (v: string) => (v === 'early_bird' ? 'Early riser' : v === 'night_owl' ? 'Night owl' : 'Flexible sleep')
  const severityIcon = {
    none: <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />,
    warning: <AlertTriangle className="size-4 shrink-0 text-warning" aria-hidden="true" />,
    danger: <XCircle className="size-4 shrink-0 text-danger" aria-hidden="true" />,
  }
  const severityLabel = { none: 'Compatible', warning: 'Watch', danger: 'Conflict' }
  const compareRoom = compareRoomId ? sharedRooms.find((r) => r.id === compareRoomId) : null
  const targetRoom = targetRoomId ? rooms.find((r) => r.id === targetRoomId) : null
  const selectedName = selectedBooking ? `${selectedBooking.occupant?.first_name ?? ''} ${selectedBooking.occupant?.last_name ?? ''}`.trim() : ''

  return (
    <div>
      <PageHeader
        title="Roommate matching"
        breadcrumbs={[{ label: 'Bookings', href: '/bookings' }, { label: 'Roommate matching' }]}
        meta={matchingEnabled ? <Badge variant="success">On</Badge> : <Badge>Off</Badge>}
        description="Place incoming bookings in shared rooms where they fit best, and spot roommate friction before it starts."
      />

      {!matchingEnabled && (
        <Alert
          tone="warning"
          title="Roommate matching is off"
          className="mb-5"
          action={
            <Button asChild variant="secondary" size="sm" leadingIcon={<Settings />}>
              <a href="/settings?tab=branding">Open settings</a>
            </Button>
          }
        >
          Turn it on in settings to collect lifestyle surveys at booking checkout and see match scores here.
        </Alert>
      )}

      <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start">
        {/* ── Incoming bookings ─────────────────────────────────────── */}
        <section aria-labelledby="mq-title" className="overflow-hidden rounded-lg border border-border bg-surface lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
          <div className="border-b border-border-muted px-4 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 id="mq-title" className="text-[15px] font-semibold text-text-primary">Incoming shared bookings</h2>
              <CountBadge count={pendingBookings.length} />
            </div>
            <p className="mt-0.5 text-[13px] text-text-tertiary">Pick one to see how it fits each room.</p>
            <SearchInput
              className="mt-3"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onClear={() => setSearchQuery('')}
              placeholder="Search guest or ref"
              aria-label="Search incoming bookings"
            />
          </div>

          <div className="max-h-[60vh] overflow-y-auto lg:max-h-[calc(100dvh-var(--header-h)-15rem)]">
            {pendingBookings.length === 0 ? (
              <EmptyState
                size="sm"
                icon={<User />}
                title={searchQuery ? 'No bookings match' : 'Nothing to place'}
                description={searchQuery ? 'Try another name or ref.' : 'Pending and confirmed bookings for shared rooms show here.'}
              />
            ) : (
              <ul role="list" className="divide-y divide-border-muted">
                {pendingBookings.map((b) => {
                  const isSelected = b.id === selectedBookingId
                  const hasProfile = profileMap.has(b.occupant_id)
                  const currentRoom = sharedRooms.find((r) => r.id === b.room_id)
                  const name = `${b.occupant?.first_name ?? ''} ${b.occupant?.last_name ?? ''}`.trim()
                  return (
                    <li key={b.id}>
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedBookingId(isSelected ? null : b.id)}
                        className={cn(
                          'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors duration-fast focus-visible:outline-offset-[-2px]',
                          isSelected ? 'bg-brand-subtle shadow-[inset_3px_0_0_hsl(var(--brand))]' : 'hover:bg-surface-raised',
                        )}
                      >
                        <Avatar name={name || '?'} size="md" />
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-medium text-text-primary">{name}</span>
                            {hasProfile ? <Badge variant="success">Surveyed</Badge> : <Badge>No survey</Badge>}
                          </span>
                          <span className="truncate text-[13px] text-text-tertiary">
                            <span className="font-mono">{b.booking_ref}</span> · <span className="num">{formatDateRange(b.check_in_date, b.check_out_date)}</span>
                          </span>
                          {currentRoom && <span className="text-[13px] font-medium text-brand-text">Now in room {currentRoom.room_number}</span>}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </section>

        {/* ── Shared rooms ──────────────────────────────────────────── */}
        <section aria-labelledby="mr-title" className="min-w-0">
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 id="mr-title" className="text-[15px] font-semibold text-text-primary">Shared rooms</h2>
              <p className="text-[13px] text-text-tertiary">
                {selectedBooking ? (
                  <>Match scores for <span className="font-medium text-text-primary">{selectedName}</span>. Select a room to assign.</>
                ) : (
                  `${filteredRooms.length} room${filteredRooms.length === 1 ? '' : 's'} with more than one bed`
                )}
              </p>
            </div>
            <div className="flex gap-2">
              <Select
                value={blockFilter}
                onValueChange={setBlockFilter}
                aria-label="Filter by block"
                size="sm"
                className="w-36"
                options={[{ value: 'all', label: 'All blocks' }, ...blocks.map((b) => ({ value: b, label: `Block ${b}` }))]}
              />
              <Select
                value={categoryFilter}
                onValueChange={setCategoryFilter}
                aria-label="Filter by room type"
                size="sm"
                className="w-44"
                options={[{ value: 'all', label: 'All room types' }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
              />
            </div>
          </div>

          {filteredRooms.length === 0 ? (
            <div className="rounded-lg border border-border bg-surface">
              <EmptyState
                icon={<Home />}
                title="No shared rooms match"
                description="Try another block or room type."
                action={
                  <Button variant="secondary" onClick={() => { setBlockFilter('all'); setCategoryFilter('all') }}>
                    Clear filters
                  </Button>
                }
              />
            </div>
          ) : (
            <ul role="list" className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
              {filteredRooms.map((room) => {
                const cat = Array.isArray(room.category) ? room.category[0] : room.category
                const capacity = cat?.capacity ?? 1
                const roomBookings = activeBookingsByRoom.get(room.id) ?? []
                const liveStats = selectedBooking ? roomCompatibilityScores.get(room.id) : null
                const roommates = selectedBooking
                  ? roomBookings.filter((b) => b.id !== selectedBooking.id && doDatesOverlap(selectedBooking.check_in_date, selectedBooking.check_out_date, b.check_in_date, b.check_out_date))
                  : roomBookings.filter((b) => isInRoomTonight(b, today))
                const occupCount = roommates.length
                const isRoomFull = liveStats?.isFull ?? occupCount >= capacity
                const score = liveStats?.score ?? 100
                const isCurrent = !!selectedBooking && selectedBooking.room_id === room.id
                const canAssign = !!selectedBooking && !isRoomFull && !isCurrent

                return (
                  <li
                    key={room.id}
                    onClick={() => {
                      if (canAssign) {
                        setTargetRoomId(room.id)
                        setIsConfirmingReassign(true)
                      }
                    }}
                    className={cn(
                      'flex flex-col rounded-lg border bg-surface transition-[border-color,box-shadow] duration-fast',
                      isCurrent ? 'border-brand ring-2 ring-brand/15' : 'border-border',
                      canAssign && 'cursor-pointer hover:border-border-strong hover:shadow-sm',
                      selectedBooking && isRoomFull && 'opacity-60',
                    )}
                  >
                    <div className="flex-1 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-[15px] font-semibold text-text-primary">Room {room.room_number}</h3>
                          <p className="truncate text-[13px] text-text-tertiary">
                            {cat?.name}
                            {room.block ? ` · Block ${room.block}` : ''}
                          </p>
                        </div>
                        {selectedBooking ? (
                          isCurrent ? (
                            <Badge variant="brand">Current room</Badge>
                          ) : isRoomFull ? (
                            <Badge variant="danger">Full</Badge>
                          ) : (
                            <Badge variant={scoreVariant(score)} className="num">{score}% match</Badge>
                          )
                        ) : (
                          <span className={cn('num shrink-0 text-[13px]', occupCount > capacity ? 'font-medium text-danger' : 'text-text-secondary')}>
                            {occupCount} of {capacity} beds
                          </span>
                        )}
                      </div>

                      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-sunken" aria-hidden="true">
                        <div
                          className={cn('h-full rounded-full', occupCount > capacity ? 'bg-danger-solid' : occupCount > 0 ? 'bg-brand' : 'bg-transparent')}
                          style={{ width: `${Math.min(100, (occupCount / capacity) * 100)}%` }}
                        />
                      </div>

                      <p className="mt-4 text-[13px] font-medium text-text-secondary">
                        {selectedBooking ? 'Roommates during this stay' : 'Current occupants'}
                      </p>
                      {roommates.length === 0 ? (
                        <p className="mt-1 text-[13px] text-text-tertiary">Nobody booked in for these dates.</p>
                      ) : (
                        <ul role="list" className="mt-2 flex flex-col gap-2">
                          {roommates.map((ocB) => {
                            const oProf = profileMap.get(ocB.occupant_id)
                            return (
                              <li key={ocB.id} className="rounded-md border border-border-muted bg-surface-raised px-2.5 py-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate text-[13px] font-medium text-text-primary">
                                    {ocB.occupant?.first_name} {ocB.occupant?.last_name}
                                  </span>
                                  <StatusBadge status={ocB.status} noDot />
                                </div>
                                {oProf && (oProf.sleep_schedule || oProf.cleanliness || oProf.religion) && (
                                  <p className="mt-1 truncate text-xs text-text-tertiary">
                                    {[
                                      oProf.sleep_schedule ? sleepLabel(oProf.sleep_schedule) : null,
                                      oProf.cleanliness ? `Tidiness ${oProf.cleanliness}/5` : null,
                                      oProf.religion ? oProf.religion.charAt(0).toUpperCase() + oProf.religion.slice(1) : null,
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </p>
                                )}
                              </li>
                            )
                          })}
                        </ul>
                      )}
                    </div>

                    {selectedBooking && (
                      <div className="flex justify-end gap-2 border-t border-border-muted px-4 py-2.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={roommates.length === 0}
                          onClick={(e) => {
                            e.stopPropagation()
                            setCompareRoomId(room.id)
                          }}
                        >
                          Compare
                        </Button>
                        {canAssign && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={(e) => {
                              e.stopPropagation()
                              setTargetRoomId(room.id)
                              setIsConfirmingReassign(true)
                            }}
                          >
                            Assign here
                          </Button>
                        )}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>

      {/* ── Comparison ──────────────────────────────────────────────── */}
      <Dialog open={!!compareRoomId && !!selectedBooking} onOpenChange={(o) => !o && setCompareRoomId(null)}>
        <DialogContent
          size="xl"
          title={`${selectedName} and room ${compareRoom?.room_number ?? ''}`}
          description="How the guest’s lifestyle survey lines up with the roommates staying at the same time."
        >
          {compareRoomId && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-4 rounded-md border border-border bg-surface-raised p-4">
                <span className="num flex size-14 shrink-0 items-center justify-center rounded-full bg-surface text-lg font-semibold text-text-primary ring-1 ring-border">
                  {roomCompatibilityScores.get(compareRoomId)?.score}%
                </span>
                <div>
                  <p className="text-sm font-medium text-text-primary">Overall match</p>
                  <p className="mt-0.5 text-[13px] text-text-secondary">
                    The average across the survey questions. Higher means less day-to-day friction.
                  </p>
                </div>
              </div>

              {frictionAnalysis.length === 0 ? (
                <p className="text-sm text-text-secondary">This guest hasn’t answered the lifestyle survey, so there’s nothing to compare yet.</p>
              ) : (
                <div className="overflow-hidden rounded-md border border-border">
                  <div className="hidden grid-cols-[160px_1fr_1fr_1.4fr] gap-4 border-b border-border bg-surface-raised px-4 py-2 text-xs font-medium text-text-secondary md:grid">
                    <span>Question</span>
                    <span>{selectedBooking?.occupant?.first_name ?? 'Guest'}</span>
                    <span>Roommates</span>
                    <span>Verdict</span>
                  </div>
                  <ul role="list" className="divide-y divide-border-muted">
                    {frictionAnalysis.map((item, idx) => (
                      <li key={idx} className="grid grid-cols-1 gap-2 px-4 py-3 text-[13px] md:grid-cols-[160px_1fr_1fr_1.4fr] md:gap-4">
                        <span className="font-medium text-text-primary">{item.label}</span>
                        <span className="capitalize text-text-secondary">{item.guestVal}</span>
                        <span className="flex flex-col gap-1">
                          {item.roommateVals.map((rm, rIdx) => (
                            <span key={rIdx} className="text-text-secondary">
                              <span className="capitalize">{rm.val}</span>
                              <span className="text-text-tertiary"> · {rm.name}</span>
                            </span>
                          ))}
                        </span>
                        <span className="flex items-start gap-2">
                          {severityIcon[item.severity]}
                          <span className="text-text-secondary">
                            <span className="sr-only">{severityLabel[item.severity]}: </span>
                            {item.explanation}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="secondary" onClick={() => setCompareRoomId(null)}>
              Close
            </Button>
            {selectedBooking && compareRoomId && selectedBooking.room_id !== compareRoomId && (
              <Button
                onClick={() => {
                  setTargetRoomId(compareRoomId)
                  setIsConfirmingReassign(true)
                }}
              >
                Assign to this room
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Confirm reassignment ────────────────────────────────────── */}
      <Dialog
        open={isConfirmingReassign && !!selectedBooking && !!targetRoomId}
        onOpenChange={(o) => {
          if (!o && !assigning) {
            setIsConfirmingReassign(false)
            setReassignReason('')
            setErrorMsg(null)
          }
        }}
      >
        <DialogContent size="sm" title={`Move ${selectedName} to room ${targetRoom?.room_number ?? ''}?`}>
          <div className="flex flex-col gap-4">
            <Field label="Reason" optional>
              <Textarea
                rows={3}
                placeholder="e.g. Asked to change roommate, better lifestyle match"
                value={reassignReason}
                onChange={(e) => setReassignReason(e.target.value)}
              />
            </Field>
            {errorMsg && (
              <Alert tone="danger" title="Couldn’t move the booking" role="alert">
                {errorMsg}
              </Alert>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="secondary"
              disabled={assigning || isPending}
              onClick={() => {
                setIsConfirmingReassign(false)
                setReassignReason('')
                setErrorMsg(null)
              }}
            >
              Cancel
            </Button>
            <Button loading={assigning || isPending} onClick={confirmAssign}>
              Move booking
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
