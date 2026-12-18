'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2, ListChecks, X } from 'lucide-react'

import { DataTable, type DataTableColumn } from '@/components/ui/data-table'
import { Avatar } from '@/components/ui/avatar'
import { StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FilterChip } from '@/components/ui/filter-bar'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'
import { DeleteOccupantButton } from '@/components/occupants/delete-occupant-button'

export interface OccupantRow {
  id:          string
  first_name:  string
  last_name:   string
  photo_url:   string | null
  student_id:  string | null
  phone:       string | null
  institution: string | null
  status:      string
  roomLabel:   string | null
}

const fullName = (o: OccupantRow) => `${o.first_name} ${o.last_name}`.trim()

/** Bulk delete through the shared endpoint (occupants with bookings are skipped). */
function BulkDelete({ ids, clear }: { ids: string[]; clear: () => void }) {
  const router = useRouter()
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)

  async function run() {
    const noun = `${ids.length} ${ids.length === 1 ? 'occupant' : 'occupants'}`
    const ok = await confirm({
      title: `Delete ${noun}?`,
      description: 'Anyone with bookings is skipped. This can’t be undone.',
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    setBusy(true)
    try {
      const res = await fetch('/api/bulk-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resource: 'occupants', ids }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error('Couldn’t delete', data.error ?? `Failed (${res.status})`); return }
      if (data.blocked > 0) toast.warning(`${data.deleted} deleted · ${data.blocked} skipped`, 'Occupants with bookings were kept.')
      else toast.success(`${noun} deleted`)
      clear()
      router.refresh()
    } catch (e) {
      toast.error('Couldn’t delete', e instanceof Error ? e.message : undefined)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button variant="danger" size="sm" leadingIcon={<Trash2 />} loading={busy} onClick={run}>
      Delete
    </Button>
  )
}

const PHONE_BATCH = 20

/** Past = no longer staying (checked out or made inactive); everyone else is current. */
const isPast = (o: OccupantRow) => o.status === 'checked_out' || o.status === 'inactive'
type Show = 'all' | 'current' | 'past'

export function OccupantsTable({
  occupants,
  isHotel,
  toolbar,
  footer,
  query,
}: {
  occupants: OccupantRow[]
  isHotel?: boolean
  toolbar?: React.ReactNode
  footer?: React.ReactNode
  /** Current search, for the no-results message */
  query?: string
}) {
  // Phones get the first PHONE_BATCH rows, then "Show more" over the rows
  // already loaded (no new request). Desktop keeps the full table.
  const [isPhone, setIsPhone] = useState(false)
  const [shown, setShown] = useState(PHONE_BATCH)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const update = () => setIsPhone(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  // Current / Past: client-side over the rows already loaded for this page.
  const [show, setShow] = useState<Show>('all')
  // Checkboxes only while Select is on (one Tab stop per row otherwise).
  const [selectMode, setSelectMode] = useState(false)
  useEffect(() => setShown(PHONE_BATCH), [occupants, show])
  const pastCount = occupants.filter(isPast).length
  const visible = show === 'all' ? occupants : occupants.filter((o) => (show === 'past' ? isPast(o) : !isPast(o)))
  const rows = isPhone ? visible.slice(0, shown) : visible
  const remaining = visible.length - rows.length
  const phoneMore = isPhone && remaining > 0 ? (
    <div className="flex flex-col items-center gap-1 px-4 py-3">
      <Button variant="secondary" block onClick={() => setShown((n) => n + PHONE_BATCH)}>
        Show {Math.min(PHONE_BATCH, remaining)} more
      </Button>
      <p className="text-xs text-text-tertiary">Showing {rows.length} of {visible.length}</p>
    </div>
  ) : null
  const columns: DataTableColumn<OccupantRow>[] = [
    {
      id: 'name',
      header: 'Name',
      sortValue: (o) => fullName(o).toLowerCase(),
      cell: (o) => (
        <span className="flex min-w-0 items-center gap-3">
          <Avatar name={fullName(o)} src={o.photo_url ?? undefined} size="md" />
          <span className="min-w-0">
            <span className="block truncate font-medium text-text-primary">{fullName(o)}</span>
            {!isHotel && o.student_id && <span className="block truncate text-[13px] text-text-tertiary">ID {o.student_id}</span>}
          </span>
        </span>
      ),
      className: 'min-w-[220px]',
    },
    {
      id: 'phone',
      header: 'Phone',
      cell: (o) => <span className="num whitespace-nowrap text-text-secondary">{o.phone ?? '—'}</span>,
    },
    ...(!isHotel
      ? [{
          id: 'institution',
          header: 'Institution',
          sortValue: (o: OccupantRow) => o.institution ?? '',
          cell: (o: OccupantRow) => <span className="text-text-secondary">{o.institution ?? '—'}</span>,
          hideBelowLg: true,
        }]
      : []),
    {
      id: 'room',
      header: 'Room',
      sortValue: (o) => o.roomLabel ?? '~',
      cell: (o) => o.roomLabel ? <span className="num whitespace-nowrap">{o.roomLabel}</span> : <span className="text-text-tertiary">No room</span>,
    },
    {
      id: 'status',
      header: 'Status',
      sortValue: (o) => o.status,
      cell: (o) => <StatusBadge status={o.status} />,
    },
  ]

  return (
    <DataTable
      rows={rows}
      columns={columns}
      getRowId={(o) => o.id}
      rowHref={(o) => `/occupants/${o.id}`}
      rowActions={(o) => <DeleteOccupantButton occupantId={o.id} occupantName={fullName(o)} />}
      // Remount when Select mode changes so leaving it clears the selection.
      key={selectMode ? 'select' : 'browse'}
      selectable={selectMode}
      bulkActions={(ids, clear) => <BulkDelete ids={ids} clear={clear} />}
      toolbar={
        <div className="flex flex-col gap-2.5">
          {toolbar}
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5">
              <FilterChip active={show === 'all'} count={occupants.length} onClick={() => setShow('all')}>All</FilterChip>
              <FilterChip active={show === 'current'} count={occupants.length - pastCount} onClick={() => setShow('current')}>Current</FilterChip>
              <FilterChip active={show === 'past'} count={pastCount} onClick={() => setShow('past')}>Past</FilterChip>
            </div>
            <Button
              size="sm"
              variant={selectMode ? 'ghost' : 'secondary'}
              leadingIcon={selectMode ? <X /> : <ListChecks />}
              aria-pressed={selectMode}
              onClick={() => setSelectMode((v) => !v)}
              className="ml-auto shrink-0 max-md:h-11"
            >
              {selectMode ? 'Done' : 'Select'}
            </Button>
          </div>
        </div>
      }
      footer={phoneMore || footer ? <>{phoneMore}{(!isPhone || remaining === 0) && footer}</> : undefined}
      caption="Occupants"
      empty={{
        title: query
          ? `No one matches “${query}”`
          : show === 'past'
            ? 'No past occupants on this page'
            : show === 'current'
              ? 'No current occupants on this page'
              : 'No occupants on this page',
        description: query ? 'Check the spelling, or search by phone number or student ID.' : undefined,
      }}
      mobile={{
        leading: (o) => <Avatar name={fullName(o)} src={o.photo_url ?? undefined} size="lg" />,
        // Name, room · phone and status each on their own line; nothing is cut off.
        title: (o) => <span className="block whitespace-normal break-words">{fullName(o)}</span>,
        subtitle: (o) => (
          <span className="flex flex-col items-start gap-1.5 whitespace-normal">
            <span className="break-words">
              {o.roomLabel ?? 'No room'}
              {o.phone && <> · <span className="num whitespace-nowrap">{o.phone}</span></>}
            </span>
            <StatusBadge status={o.status} />
          </span>
        ),
      }}
    />
  )
}
