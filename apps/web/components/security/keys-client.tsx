'use client'

import { useState } from 'react'
import { KeyRound, MoreHorizontal, Plus, RotateCcw, SearchX, Trash2, TriangleAlert } from 'lucide-react'

import { PageHeader } from '@/components/ui/page-header'
import { Button, IconButton } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { SearchInput } from '@/components/ui/filter-bar'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { TBody, TD, TH, THead, TR, Table, TableCard } from '@/components/ui/table'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'
import { formatDate } from '@/lib/format'

interface RoomKey {
  id: string
  key_label: string
  key_type: string
  status: string
  issued_at?: string | null
  returned_at?: string | null
  notes?: string | null
  rooms?: { room_number: string; block?: string } | null
  bookings?: { booking_ref: string } | null
  occupants?: { first_name: string; last_name: string } | null
}

interface Room { id: string; room_number: string; block?: string | null }

// Wording and tone for key statuses (lib/status has no "issued"/"damaged").
const KEY_STATUS: Record<string, { status: string; label: string }> = {
  available: { status: 'available', label: 'Available' },
  issued:    { status: 'occupied',  label: 'Issued' },
  lost:      { status: 'lost',      label: 'Lost' },
  damaged:   { status: 'maintenance', label: 'Damaged' },
  retired:   { status: 'archived',  label: 'Retired' },
}
const keyStatus = (s: string) => KEY_STATUS[s] ?? { status: s, label: s.charAt(0).toUpperCase() + s.slice(1) }
const TYPE_LABEL: Record<string, string> = { physical: 'Physical key', card: 'Key card', fob: 'Fob' }
const OVERDUE_MS = 90 * 86400000

export function KeysClient({ initialKeys, rooms }: { initialKeys: RoomKey[]; rooms: Room[] }) {
  const confirm = useConfirm()
  const [keys, setKeys] = useState(initialKeys)
  const [filter, setFilter] = useState('all')
  const [saving, setSaving] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [now] = useState(() => Date.now())

  // Add key form
  const [showAdd, setShowAdd]     = useState(false)
  const [roomId, setRoomId]       = useState(rooms[0]?.id ?? '')
  const [keyLabel, setKeyLabel]   = useState('Key A')
  const [keyType, setKeyType]     = useState('physical')
  const [addNotes, setAddNotes]   = useState('')
  const [adding, setAdding]       = useState(false)
  const [addError, setAddError]   = useState<string | null>(null)

  const count = (s: string) => keys.filter((k) => k.status === s).length
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const displayed = keys.filter((key) => {
    if (filter !== 'all' && key.status !== filter) return false
    if (terms.length === 0) return true
    const haystack = [
      key.key_label,
      key.key_type,
      key.status,
      key.rooms?.room_number,
      key.rooms?.block,
      key.bookings?.booking_ref,
      key.occupants?.first_name,
      key.occupants?.last_name,
      key.notes,
    ].filter(Boolean).join(' ').toLowerCase()
    return terms.every((term) => haystack.includes(term))
  })

  const isOverdue = (k: RoomKey) => k.status === 'issued' && !!k.issued_at && now - new Date(k.issued_at).getTime() > OVERDUE_MS
  const overdueCount = keys.filter(isOverdue).length

  const DONE: Record<string, string> = { issue: 'Key issued', return: 'Key returned', mark_lost: 'Key marked as lost' }

  async function action(key: RoomKey, actionName: string) {
    if (actionName === 'mark_lost') {
      const ok = await confirm({
        title: `Mark ${key.key_label} as lost?`,
        description: 'It can’t be issued again until it’s replaced.',
        confirmLabel: 'Mark as lost',
        tone: 'danger',
      })
      if (!ok) return
    }
    setSaving(key.id)
    try {
      const res = await fetch(`/api/keys/${key.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: actionName }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Try again in a moment')
      setKeys((prev) => prev.map((k) => k.id === key.id ? data : k))
      toast.success(DONE[actionName] ?? 'Key updated', key.key_label)
    } catch (err) {
      toast.error('Couldn’t update the key', err instanceof Error ? err.message : undefined)
    } finally {
      setSaving(null)
    }
  }

  async function remove(key: RoomKey) {
    const ok = await confirm({
      title: `Delete ${key.key_label}?`,
      description: 'The key and its history are removed. This can’t be undone.',
      confirmLabel: 'Delete key',
      tone: 'danger',
    })
    if (!ok) return
    setSaving(key.id)
    try {
      await fetch(`/api/keys/${key.id}`, { method: 'DELETE' })
      setKeys((prev) => prev.filter((k) => k.id !== key.id))
      toast.success('Key deleted', key.key_label)
    } finally {
      setSaving(null)
    }
  }

  async function addKey(e: React.FormEvent) {
    e.preventDefault()
    if (!roomId) { setAddError('Choose a room.'); return }
    if (!keyLabel.trim()) { setAddError('Give the key a label.'); return }
    setAdding(true); setAddError(null)
    try {
      const res = await fetch(`/api/rooms/${roomId}/keys`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key_label: keyLabel.trim(), key_type: keyType, notes: addNotes || undefined }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Try again in a moment')
      setKeys((prev) => [data, ...prev])
      setShowAdd(false)
      toast.success('Key added', keyLabel.trim())
      setKeyLabel('Key A'); setKeyType('physical'); setAddNotes('')
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Couldn’t add the key.')
    } finally {
      setAdding(false)
    }
  }

  const roomText = (k: RoomKey) => (k.rooms ? `Room ${k.rooms.room_number}${k.rooms.block ? ` · Block ${k.rooms.block}` : ''}` : 'No room')
  const holderText = (k: RoomKey) => (k.occupants ? `${k.occupants.first_name} ${k.occupants.last_name}` : k.bookings ? k.bookings.booking_ref : null)

  function rowActions(k: RoomKey) {
    const canDelete = ['available', 'damaged', 'lost'].includes(k.status)
    const busy = saving === k.id
    return (
      <div className="flex items-center justify-end gap-1">
        {k.status === 'available' && (
          <Button size="sm" variant="secondary" className="max-md:h-11" loading={busy} onClick={() => action(k, 'issue')}>Issue</Button>
        )}
        {k.status === 'issued' && (
          <Button size="sm" variant="secondary" className="max-md:h-11" leadingIcon={<RotateCcw />} loading={busy} onClick={() => action(k, 'return')}>Return</Button>
        )}
        {(k.status === 'issued' || canDelete) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <IconButton label={`More actions for ${k.key_label}`} icon={<MoreHorizontal />} size="sm" className="max-md:size-11" disabled={busy} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {k.status === 'issued' && (
                <DropdownMenuItem icon={<TriangleAlert />} tone="danger" onSelect={() => action(k, 'mark_lost')}>Mark as lost</DropdownMenuItem>
              )}
              {canDelete && (
                <DropdownMenuItem icon={<Trash2 />} tone="danger" onSelect={() => remove(k)}>Delete key</DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title="Keys"
        breadcrumbs={[{ label: 'Security', href: '/security' }, { label: 'Keys' }]}
        description={`${count('issued')} issued · ${count('available')} available · ${count('lost')} lost`}
        actions={
          <Button leadingIcon={<Plus />} onClick={() => { setShowAdd(true); setAddError(null) }}>
            Add key
          </Button>
        }
      />

      {overdueCount > 0 && (
        <Alert tone="warning" className="mb-4" title={`${overdueCount} ${overdueCount === 1 ? 'key has' : 'keys have'} been out for over 90 days`}>
          Check with the holder and ask for it back.
        </Alert>
      )}

      <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="w-full lg:max-w-sm">
          <SearchInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onClear={() => setSearch('')}
            placeholder="Search key, room, booking or resident"
            aria-label="Search keys"
          />
        </div>
        <SegmentedControl
          aria-label="Filter by status"
          value={filter}
          onValueChange={setFilter}
          options={[
            { value: 'all', label: 'All' },
            { value: 'available', label: 'Available', count: count('available') },
            { value: 'issued', label: 'Issued', count: count('issued') },
            { value: 'lost', label: 'Lost', count: count('lost') },
            { value: 'damaged', label: 'Damaged', count: count('damaged') },
          ]}
        />
      </div>

      {displayed.length === 0 ? (
        <Card>
          {keys.length === 0 ? (
            <EmptyState
              icon={<KeyRound />}
              title="No keys yet"
              description="Add each room’s keys and cards so you can see who holds them."
              action={<Button leadingIcon={<Plus />} onClick={() => setShowAdd(true)}>Add key</Button>}
            />
          ) : (
            <EmptyState
              icon={<SearchX />}
              title="No keys match"
              description="Try another search or status."
              action={<Button variant="secondary" onClick={() => { setSearch(''); setFilter('all') }}>Clear filters</Button>}
            />
          )}
        </Card>
      ) : (
        <>
          <TableCard className="hidden md:block">
            <Table caption="Room keys">
              <THead>
                <TR>
                  <TH>Key</TH>
                  <TH>Room</TH>
                  <TH>Status</TH>
                  <TH>Holder</TH>
                  <TH className="hidden lg:table-cell">Issued</TH>
                  <TH align="right"><span className="sr-only">Actions</span></TH>
                </TR>
              </THead>
              <TBody>
                {displayed.map((k) => {
                  const st = keyStatus(k.status)
                  const overdue = isOverdue(k)
                  return (
                    <TR key={k.id}>
                      <TD>
                        <span className="block font-medium text-text-primary">{k.key_label}</span>
                        <span className="block text-[13px] text-text-tertiary">{TYPE_LABEL[k.key_type] ?? k.key_type}</span>
                      </TD>
                      <TD muted>{roomText(k)}</TD>
                      <TD>
                        <StatusBadge status={st.status} label={st.label} />
                        {overdue && <span className="mt-1 block text-[13px] text-warning">Out over 90 days</span>}
                        {k.notes && !overdue && <span className="mt-1 block max-w-[16rem] truncate text-[13px] text-text-tertiary">{k.notes}</span>}
                      </TD>
                      <TD muted>{holderText(k) ?? '—'}</TD>
                      <TD muted className="hidden whitespace-nowrap lg:table-cell">{k.issued_at ? formatDate(k.issued_at) : '—'}</TD>
                      <TD actions>{rowActions(k)}</TD>
                    </TR>
                  )
                })}
              </TBody>
            </Table>
          </TableCard>

          <ul className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface md:hidden">
            {displayed.map((k) => {
              const st = keyStatus(k.status)
              const overdue = isOverdue(k)
              return (
                <li key={k.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[15px] font-medium text-text-primary">{k.key_label}</p>
                      <StatusBadge status={st.status} label={st.label} />
                    </div>
                    <p className="truncate text-[13px] text-text-tertiary">
                      {[roomText(k), holderText(k), overdue ? 'Out over 90 days' : null].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  {rowActions(k)}
                </li>
              )
            })}
          </ul>
        </>
      )}

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent title="Add a key" description="Only rooms that are currently available are listed.">
          <form onSubmit={addKey} className="flex flex-col gap-4">
            <Field label="Room" required>
              <NativeSelect value={roomId} onChange={(e) => setRoomId(e.target.value)}>
                {rooms.length === 0 && <option value="">No available rooms</option>}
                {rooms.map((r) => <option key={r.id} value={r.id}>Room {r.room_number}{r.block ? ` · Block ${r.block}` : ''}</option>)}
              </NativeSelect>
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Label" required>
                <Input value={keyLabel} onChange={(e) => setKeyLabel(e.target.value)} />
              </Field>
              <Field label="Type">
                <NativeSelect value={keyType} onChange={(e) => setKeyType(e.target.value)}>
                  <option value="physical">Physical key</option>
                  <option value="card">Key card</option>
                  <option value="fob">Fob</option>
                </NativeSelect>
              </Field>
            </div>
            <Field label="Notes" optional>
              <Input value={addNotes} onChange={(e) => setAddNotes(e.target.value)} placeholder="e.g. Spare kept in the office safe" />
            </Field>
            {addError && <Alert tone="danger">{addError}</Alert>}
            <DialogFooter>
              <Button variant="secondary" onClick={() => setShowAdd(false)}>Cancel</Button>
              <Button type="submit" loading={adding}>Add key</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
