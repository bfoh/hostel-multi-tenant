'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Ban, CheckCircle2, MoreHorizontal, Pencil, Trash2, Wrench } from 'lucide-react'

import { Button, IconButton } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'

// 'occupied' and 'reserved' are derived from bookings, not toggled here.
// Only manual-override transitions are exposed.
const TRANSITIONS: Record<string, { label: string; next: string; icon: React.ReactNode; primary?: boolean }[]> = {
  available:   [
    { label: 'Mark for maintenance', next: 'maintenance', icon: <Wrench /> },
    { label: 'Block room',           next: 'blocked',     icon: <Ban /> },
  ],
  partial:     [{ label: 'Mark for maintenance', next: 'maintenance', icon: <Wrench /> }],
  occupied:    [{ label: 'Mark for maintenance', next: 'maintenance', icon: <Wrench /> }],
  maintenance: [{ label: 'Mark available', next: 'available', icon: <CheckCircle2 />, primary: true }],
  blocked:     [{ label: 'Unblock room',   next: 'available', icon: <CheckCircle2 />, primary: true }],
}

const DONE: Record<string, string> = {
  maintenance: 'Room marked for maintenance',
  blocked: 'Room blocked',
  available: 'Room is available again',
}

function useStatusUpdate(roomId: string) {
  const router = useRouter()
  const [pending, setPending] = useState<string | null>(null)
  async function updateStatus(nextStatus: string) {
    setPending(nextStatus)
    try {
      const res = await fetch(`/api/rooms/${roomId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      })
      if (res.ok) {
        toast.success(DONE[nextStatus] ?? 'Room updated')
        router.refresh()
      } else {
        const body = await res.json().catch(() => null)
        toast.error('Couldn’t update the room', body?.error)
      }
    } finally {
      setPending(null)
    }
  }
  return { pending, updateStatus }
}

interface Props {
  roomId: string
  currentStatus: string
}

/**
 * The room's manual status changes as header buttons. When the room is out
 * of service the way back ("Mark available") is the primary action.
 */
export function RoomStatusActions({ roomId, currentStatus }: Props) {
  const { pending, updateStatus } = useStatusUpdate(roomId)
  const actions = TRANSITIONS[currentStatus] ?? []
  if (actions.length === 0) return null

  return (
    <>
      {actions.map((action) => (
        <Button
          key={action.next}
          variant={action.primary ? 'primary' : 'secondary'}
          leadingIcon={action.icon}
          loading={pending === action.next}
          disabled={pending !== null}
          onClick={() => updateStatus(action.next)}
        >
          {action.label}
        </Button>
      ))}
    </>
  )
}

/**
 * Overflow menu for the room page: edit, status changes (phone only, the
 * header shows them as buttons on wider screens) and delete.
 */
export function RoomActionsMenu({
  roomId,
  roomLabel,
  currentStatus,
  includeStatus = false,
  includeEdit = false,
}: {
  roomId: string
  roomLabel: string
  currentStatus: string
  includeStatus?: boolean
  includeEdit?: boolean
}) {
  const router = useRouter()
  const confirm = useConfirm()
  const { updateStatus } = useStatusUpdate(roomId)
  const actions = includeStatus ? TRANSITIONS[currentStatus] ?? [] : []

  async function remove() {
    const ok = await confirm({
      title: `Delete ${roomLabel}?`,
      description: 'Rooms with bookings can’t be deleted. This can’t be undone.',
      confirmLabel: 'Delete room',
      tone: 'danger',
    })
    if (!ok) return
    const res = await fetch(`/api/rooms/${roomId}`, { method: 'DELETE' })
    if (res.ok) {
      toast.success(`${roomLabel} deleted`)
      router.push('/rooms')
      router.refresh()
    } else {
      const body = await res.json().catch(() => null)
      toast.error('Couldn’t delete the room', body?.error ?? 'Delete failed')
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton variant="secondary" label="More actions" icon={<MoreHorizontal />} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {includeEdit && (
          <DropdownMenuItem asChild>
            <Link href={`/rooms/${roomId}/edit`}><Pencil />Edit room</Link>
          </DropdownMenuItem>
        )}
        {actions.map((a) => (
          <DropdownMenuItem key={a.next} icon={a.icon} onSelect={() => updateStatus(a.next)}>
            {a.label}
          </DropdownMenuItem>
        ))}
        {(includeEdit || actions.length > 0) && <DropdownMenuSeparator />}
        <DropdownMenuItem tone="danger" icon={<Trash2 />} onSelect={remove}>
          Delete room
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
