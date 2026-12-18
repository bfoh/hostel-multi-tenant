'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'

import { DataTable, type DataTableColumn } from '@/components/ui/data-table'
import { Avatar } from '@/components/ui/avatar'
import { StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
  useEffect(() => setShown(PHONE_BATCH), [occupants])
  const rows = isPhone ? occupants.slice(0, shown) : occupants
  const remaining = occupants.length - rows.length
  const phoneMore = isPhone && remaining > 0 ? (
    <div className="flex flex-col items-center gap-1 px-4 py-3">
      <Button variant="secondary" block onClick={() => setShown((n) => n + PHONE_BATCH)}>
        Show {Math.min(PHONE_BATCH, remaining)} more
      </Button>
      <p className="text-xs text-text-tertiary">Showing {rows.length} of {occupants.length}</p>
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
      selectable
      bulkActions={(ids, clear) => <BulkDelete ids={ids} clear={clear} />}
      toolbar={toolbar}
      footer={phoneMore || footer ? <>{phoneMore}{(!isPhone || remaining === 0) && footer}</> : undefined}
      caption="Occupants"
      empty={{
        title: query ? `No one matches “${query}”` : 'No occupants on this page',
        description: query ? 'Check the spelling, or search by phone number or student ID.' : undefined,
      }}
      mobile={{
        leading: (o) => <Avatar name={fullName(o)} src={o.photo_url ?? undefined} size="lg" />,
        title: (o) => fullName(o),
        subtitle: (o) => [o.roomLabel ?? 'No room', o.phone].filter(Boolean).join(' · '),
        meta: (o) => (o.status === 'active' ? undefined : <StatusBadge status={o.status} />),
      }}
    />
  )
}
