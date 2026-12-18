'use client'

import { useState, useEffect } from 'react'
import { ArrowLeftRight } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Button, type ButtonProps } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogClose } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { SkeletonRows } from '@/components/ui/feedback'
import { toast } from '@/components/ui/toaster'

interface Room { id: string; room_number: string; block: string | null; status: string; room_categories: any }

export const TRANSFERABLE_STATUSES = ['pending_confirmation', 'pending_payment', 'confirmed', 'checked_in']

/**
 * "Transfer room" button + dialog. Pass `open`/`onOpenChange` and
 * `hideTrigger` to open it from somewhere else (e.g. an overflow menu).
 */
export function RoomTransferButton({
  bookingId,
  currentRoomId,
  bookingStatus,
  open: openProp,
  onOpenChange,
  hideTrigger = false,
  variant = 'secondary',
  className,
}: {
  bookingId: string
  currentRoomId: string
  bookingStatus: string
  open?: boolean
  onOpenChange?: (open: boolean) => void
  hideTrigger?: boolean
  variant?: ButtonProps['variant']
  className?: string
}) {
  const router = useRouter()
  const [openState, setOpenState] = useState(false)
  const open = openProp ?? openState
  const setOpen = (v: boolean) => { setOpenState(v); onOpenChange?.(v) }
  const [rooms, setRooms]     = useState<Room[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving]   = useState(false)
  const [selectedRoom, setSelectedRoom] = useState('')
  const [reason, setReason]   = useState('')
  const [error, setError]     = useState<string | null>(null)

  const canTransfer = TRANSFERABLE_STATUSES.includes(bookingStatus)

  useEffect(() => {
    if (!open || rooms.length > 0) return
    setLoading(true)
    fetch(`/api/transfer/available-rooms?booking_id=${encodeURIComponent(bookingId)}`)
      .then((r) => r.json())
      .then((data) => setRooms((Array.isArray(data) ? data : []).filter((r: Room) => r.id !== currentRoomId)))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [open, bookingId, currentRoomId, rooms.length])

  async function transfer() {
    if (!selectedRoom) { setError('Select a room'); return }
    setSaving(true); setError(null)
    try {
      const res = await fetch(`/api/bookings/${bookingId}/transfer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          new_room_id: selectedRoom,
          reason: reason || undefined,
          expected_room_id: currentRoomId,
          expected_status: bookingStatus,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Transfer failed')
      setOpen(false)
      toast.success('Room transferred')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSaving(false)
    }
  }

  if (!canTransfer) return null

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!hideTrigger && (
        <Button
          variant={variant}
          onClick={() => setOpen(true)}
          leadingIcon={<ArrowLeftRight aria-hidden="true" />}
          className={className}
        >
          Transfer room
        </Button>
      )}
      <DialogContent
        title="Transfer to another room"
        description="The guest keeps the rate they agreed. The new room becomes this booking’s room."
      >
        {loading ? (
          <SkeletonRows rows={2} columns={1} />
        ) : (
          <div className="space-y-4">
            <Field label="New room" error={error ?? undefined} help={rooms.length === 0 ? 'No free rooms right now.' : undefined}>
              <NativeSelect value={selectedRoom} onChange={(e) => { setSelectedRoom(e.target.value); setError(null) }}>
                <option value="">Select a room</option>
                {rooms.map((r) => {
                  const cat = Array.isArray(r.room_categories) ? r.room_categories[0] : r.room_categories
                  return (
                    <option key={r.id} value={r.id}>
                      Room {r.room_number}{r.block ? ` (Block ${r.block})` : ''}{cat ? ` · ${cat.name}` : ''}
                    </option>
                  )
                })}
              </NativeSelect>
            </Field>
            <Field label="Reason" optional>
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Maintenance issue, guest request"
              />
            </Field>
          </div>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary" disabled={saving}>Cancel</Button>
          </DialogClose>
          <Button
            onClick={transfer}
            loading={saving}
            disabled={loading || !selectedRoom}
            leadingIcon={<ArrowLeftRight aria-hidden="true" />}
          >
            Transfer room
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
