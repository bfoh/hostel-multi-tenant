'use client'

import { useState } from 'react'
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, BedDouble, CheckCircle2, ChevronDown, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { formatDate, formatNumber } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input, NativeSelect } from '@/components/ui/input'
import { Field } from '@/components/ui/field'
import { EmptyState, Alert } from '@/components/ui/feedback'
import { StatStrip, Stat } from '@/components/ui/stat'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { SettingsGuide, GuideSteps } from '@/components/settings/settings-guide'
import { CopyField } from '@/components/settings/copy-field'

export interface SyncFeed {
  id: string
  room_id: string
  name: string
  url: string
  last_synced_at: string | null
  last_status: 'ok' | 'error' | null
  last_error: string | null
  event_count: number
  created_at: string
}

export interface SyncRoom {
  id: string
  label: string
  roomType: string
  sort: number
  onHold: boolean
  exportUrl: string | null
  feeds: SyncFeed[]
}

const SITES = ['Airbnb', 'Booking.com', 'Expedia', 'Google Calendar', 'Other']

async function send(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Try again.')
  return data
}

function ago(iso: string | null): string {
  if (!iso) return 'not yet'
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} h ago`
  return formatDate(iso)
}

export function CalendarSyncClient({ rooms }: { rooms: SyncRoom[] }) {
  if (rooms.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-surface">
        <EmptyState
          icon={<BedDouble />}
          title="No rooms yet"
          description="Add your rooms first; each room links to its own calendars."
        />
      </div>
    )
  }
  const groups = Array.from(new Set(rooms.map((r) => r.roomType)))
  const linked = rooms.filter((r) => r.feeds.length > 0 || r.exportUrl).length
  const failing = rooms.flatMap((r) => r.feeds).filter((f) => f.last_status === 'error').length
  const imported = rooms.reduce((n, r) => n + r.feeds.length, 0)

  return (
    <div className="flex flex-col gap-6">
      <StatStrip columns={3}>
        <Stat label="Rooms linked" value={`${formatNumber(linked)} of ${formatNumber(rooms.length)}`} />
        <Stat label="Calendars imported" value={formatNumber(imported)} />
        <Stat
          label="Not syncing"
          value={formatNumber(failing)}
          tone={failing > 0 ? 'danger' : 'default'}
          hint={failing > 0 ? 'Open the room to see why' : 'All calendars up to date'}
        />
      </StatStrip>

      <HowTo />

      {groups.map((g) => {
        const list = rooms.filter((r) => r.roomType === g)
        return (
          <section key={g} aria-label={g} className="flex flex-col gap-2">
            <h2 className="px-1 text-[13px] font-semibold text-text-secondary">
              {g} <span className="font-normal text-text-tertiary">· {list.length} room{list.length === 1 ? '' : 's'}</span>
            </h2>
            <ul className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface">
              {list.map((r) => <RoomRow key={r.id} room={r} />)}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function HowTo() {
  return (
    <SettingsGuide title="How calendar sync works">
      <div className="flex flex-col gap-4">
        <p>Do this for each room that is listed on another site:</p>
        <GuideSteps
          steps={[
            <>
              <span className="font-medium text-text-primary">Bring their bookings in.</span> On the other site, copy the room&apos;s calendar export link and add it below. Airbnb: Calendar → Availability → Connect calendars → Export calendar. Booking.com: Rates &amp; availability → Sync calendars → Export.
            </>,
            <>
              <span className="font-medium text-text-primary">Send Beddilo&apos;s bookings out.</span> Copy the room&apos;s Beddilo link below and paste it into the other site&apos;s Import calendar.
            </>,
          ]}
        />
        <p>
          Beddilo checks other sites&apos; calendars every 15 minutes, and other sites check Beddilo&apos;s on their own schedule (Airbnb about every 2 hours). In between, a room can be booked on two sites at once: Beddilo tells you by SMS and email if it sees that happen.
        </p>
      </div>
    </SettingsGuide>
  )
}

function RoomRow({ room }: { room: SyncRoom }) {
  const [feeds, setFeeds] = useState(room.feeds)
  const [link, setLink] = useState(room.exportUrl)
  const failing = feeds.some((f) => f.last_status === 'error')
  const status = feeds.length === 0 && !link
    ? 'Not linked'
    : `${feeds.length} imported · ${link ? 'Beddilo link made' : 'no Beddilo link yet'}`

  return (
    <li>
      <details className="group" open={failing}>
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-2.5 hover:bg-surface-raised sm:px-5 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-text-primary">{room.label}</span>
            <span className={`mt-0.5 flex items-center gap-1 text-[13px] ${failing ? 'text-danger' : 'text-text-secondary'}`}>
              {failing && <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />}
              {failing ? 'A calendar isn’t syncing' : status}
              {room.onHold && ' · on hold, shown as unavailable'}
            </span>
          </span>
          {!failing && feeds.length > 0 && (
            <Badge tone="success" dot className="hidden sm:inline-flex">Syncing</Badge>
          )}
          {!failing && feeds.length > 0 && <CheckCircle2 className="size-4 shrink-0 text-success sm:hidden" aria-label="Syncing" />}
          <ChevronDown className="size-4 shrink-0 text-text-tertiary transition-transform duration-fast group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="flex flex-col gap-6 border-t border-border-muted bg-surface-raised/50 px-4 py-5 sm:px-5">
          <ImportSection roomId={room.id} feeds={feeds} setFeeds={setFeeds} />
          <ExportSection roomId={room.id} link={link} setLink={setLink} />
        </div>
      </details>
    </li>
  )
}

function ImportSection({ roomId, feeds, setFeeds }: { roomId: string; feeds: SyncFeed[]; setFeeds: (f: SyncFeed[]) => void }) {
  const confirm = useConfirm()
  const [site, setSite] = useState('Airbnb')
  const [other, setOther] = useState('')
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [working, setWorking] = useState<string | null>(null)

  async function add(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError(null); setNotice(null)
    try {
      const name = site === 'Other' ? other.trim() : site
      const data = await send('/api/settings/calendar-sync/feeds', 'POST', { room_id: roomId, name, url })
      setFeeds([...feeds, data.feed])
      setUrl(''); setOther('')
      setNotice(data.conflicts > 0
        ? `Linked. ${data.conflicts} of its bookings overlap Beddilo bookings for this room: check your SMS or email.`
        : `Linked. ${data.feed.event_count} booked period${data.feed.event_count === 1 ? '' : 's'} found.`)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function syncNow(id: string) {
    setWorking(id); setError(null); setNotice(null)
    try {
      const data = await send(`/api/settings/calendar-sync/feeds/${id}/sync`, 'POST')
      setFeeds(feeds.map((f) => (f.id === id ? data.feed : f)))
      if (!data.ok && data.error) setError(data.error)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setWorking(null)
    }
  }

  async function remove(f: SyncFeed) {
    if (!(await confirm({
      title: `Remove the ${f.name} calendar?`,
      description: 'Beddilo stops reading bookings from this link. You can add it again later.',
      confirmLabel: 'Remove',
      tone: 'danger',
    }))) return
    setWorking(f.id); setError(null); setNotice(null)
    try {
      await send(`/api/settings/calendar-sync/feeds/${f.id}`, 'DELETE')
      setFeeds(feeds.filter((x) => x.id !== f.id))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setWorking(null)
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-text-primary">
        <ArrowDownToLine className="size-4 text-text-tertiary" aria-hidden="true" /> Bookings from other sites
      </h3>
      {feeds.length > 0 && (
        <ul className="flex flex-col divide-y divide-border-muted rounded-md border border-border bg-surface">
          {feeds.map((f) => (
            <li key={f.id} className="flex flex-col gap-2 px-3 py-3 sm:flex-row sm:items-center sm:gap-4 sm:px-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-text-primary">{f.name}</p>
                <p className="truncate font-mono text-xs text-text-secondary">{f.url}</p>
                {f.last_status === 'error' ? (
                  <p className="mt-1 flex gap-1 text-[13px] text-danger" suppressHydrationWarning>
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    {f.last_error} Last tried {ago(f.last_synced_at)}.
                  </p>
                ) : (
                  <p className="mt-1 text-[13px] text-text-secondary" suppressHydrationWarning>
                    Synced {ago(f.last_synced_at)} · {f.event_count} booked period{f.event_count === 1 ? '' : 's'}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Button size="sm" variant="secondary" leadingIcon={<RefreshCw />} loading={working === f.id} onClick={() => syncNow(f.id)}>
                  Sync now
                </Button>
                <Button size="sm" variant="danger-ghost" leadingIcon={<Trash2 />} disabled={working === f.id} onClick={() => remove(f)}>
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="grid gap-3 sm:grid-cols-[160px_minmax(0,1fr)_auto] sm:items-end">
        <Field label="Site">
          <NativeSelect value={site} onChange={(e) => setSite(e.target.value)}>
            {SITES.map((s) => <option key={s}>{s}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Calendar link">
          <Input value={url} onChange={(e) => setUrl(e.target.value)} required inputMode="url" placeholder="https://… .ics" className="font-mono text-[13px]" />
        </Field>
        <Button type="submit" leadingIcon={<Plus />} loading={busy} disabled={!url.trim() || (site === 'Other' && !other.trim())}>
          {busy ? 'Checking…' : 'Link calendar'}
        </Button>
        {site === 'Other' && (
          <Field label="Site name" className="sm:col-span-3">
            <Input value={other} onChange={(e) => setOther(e.target.value)} maxLength={60} />
          </Field>
        )}
      </form>
      {error && <Alert tone="danger" role="alert">{error}</Alert>}
      {notice && <Alert tone="success" role="status">{notice}</Alert>}
    </section>
  )
}

function ExportSection({ roomId, link, setLink }: { roomId: string; link: string | null; setLink: (l: string) => void }) {
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function make() {
    setBusy(true); setError(null)
    try {
      const data = await send('/api/settings/calendar-sync/exports', 'POST', { room_id: roomId })
      setLink(data.url)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function remake() {
    if (!(await confirm({
      title: 'Make a new link?',
      description: 'The old link will stop working. Paste the new one into every site that uses it.',
      confirmLabel: 'Make a new link',
      tone: 'danger',
    }))) return
    await make()
  }

  return (
    <section className="flex flex-col gap-3">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-text-primary">
        <ArrowUpFromLine className="size-4 text-text-tertiary" aria-hidden="true" /> Beddilo&apos;s bookings, for other sites
      </h3>
      {link ? (
        <>
          <CopyField value={link} label="Copy link" />
          <p className="text-[13px] text-text-secondary">
            Paste this into the other site&apos;s Import calendar. It shows dates as booked, never guests&apos; names. Keep it private.{' '}
            <Button variant="link" size="sm" onClick={remake} loading={busy} className="h-auto p-0 align-baseline text-[13px]">
              Make a new link
            </Button>
          </p>
        </>
      ) : (
        <div>
          <Button size="sm" variant="secondary" leadingIcon={<Plus />} loading={busy} onClick={make}>
            Make this room&apos;s link
          </Button>
        </div>
      )}
      {error && <Alert tone="danger" role="alert">{error}</Alert>}
    </section>
  )
}
