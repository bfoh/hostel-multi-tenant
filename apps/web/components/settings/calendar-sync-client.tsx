'use client'

import { useState } from 'react'
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Check, CheckCircle2, ChevronDown, Copy, Loader2, Plus, RefreshCw } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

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
const INPUT = 'w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand'
const PRIMARY = 'inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-fg hover:bg-brand-hover transition-colors disabled:opacity-60'
const SECONDARY = 'inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-text-secondary hover:bg-surface-raised transition-colors disabled:opacity-60'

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
  return new Date(iso).toLocaleDateString('en-GH', { dateStyle: 'medium' })
}

export function CalendarSyncClient({ rooms }: { rooms: SyncRoom[] }) {
  if (rooms.length === 0) {
    return <p className="text-sm text-text-tertiary">Add your rooms first; each room links to its own calendars.</p>
  }
  const groups = Array.from(new Set(rooms.map((r) => r.roomType)))
  const linked = rooms.filter((r) => r.feeds.length > 0 || r.exportUrl).length
  const failing = rooms.flatMap((r) => r.feeds).filter((f) => f.last_status === 'error').length

  return (
    <div className="space-y-6">
      <HowTo />
      <p className="text-sm text-text-secondary">
        {linked === 0 ? 'No rooms linked yet.' : `${linked} of ${rooms.length} room${rooms.length === 1 ? '' : 's'} linked.`}
        {failing > 0 && <span className="ml-1 font-medium text-danger">{failing} calendar{failing === 1 ? '' : 's'} not syncing.</span>}
      </p>
      {groups.map((g) => (
        <Card key={g}>
          <CardHeader><CardTitle>{g}</CardTitle></CardHeader>
          <CardContent className="space-y-2 pt-0">
            {rooms.filter((r) => r.roomType === g).map((r) => <RoomRow key={r.id} room={r} />)}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function HowTo() {
  return (
    <Card>
      <CardHeader><CardTitle>How it works</CardTitle></CardHeader>
      <CardContent className="space-y-3 pt-0 text-sm text-text-secondary">
        <p>Do this for each room that is listed on another site:</p>
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>
            <span className="font-medium text-text-primary">Bring their bookings in.</span> On the other site, copy the room&apos;s calendar export link and add it below. Airbnb: Calendar → Availability → Connect calendars → Export calendar. Booking.com: Rates &amp; availability → Sync calendars → Export.
          </li>
          <li>
            <span className="font-medium text-text-primary">Send Beddilo&apos;s bookings out.</span> Copy the room&apos;s Beddilo link below and paste it into the other site&apos;s Import calendar.
          </li>
        </ol>
        <p>
          Beddilo checks other sites&apos; calendars every 15 minutes, and other sites check Beddilo&apos;s on their own schedule (Airbnb about every 2 hours). In between, a room can be booked on two sites at once: Beddilo tells you by SMS and email if it sees that happen.
        </p>
      </CardContent>
    </Card>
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
    <details className="group rounded-xl border border-border" open={failing}>
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 text-sm [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-text-primary">{room.label}</span>
          <span className={`block text-xs ${failing ? 'text-danger' : 'text-text-tertiary'}`}>
            {failing ? 'A calendar isn’t syncing' : status}
            {room.onHold && ' · on hold, shown as unavailable'}
          </span>
        </span>
        {!failing && feeds.length > 0 && <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />}
        <ChevronDown className="h-4 w-4 shrink-0 text-text-tertiary transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-5 border-t border-border px-4 py-4">
        <ImportSection roomId={room.id} feeds={feeds} setFeeds={setFeeds} />
        <ExportSection roomId={room.id} link={link} setLink={setLink} />
      </div>
    </details>
  )
}

function ImportSection({ roomId, feeds, setFeeds }: { roomId: string; feeds: SyncFeed[]; setFeeds: (f: SyncFeed[]) => void }) {
  const [site, setSite] = useState('Airbnb')
  const [other, setOther] = useState('')
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [working, setWorking] = useState<string | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)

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

  async function remove(id: string) {
    setWorking(id); setError(null); setNotice(null)
    try {
      await send(`/api/settings/calendar-sync/feeds/${id}`, 'DELETE')
      setFeeds(feeds.filter((f) => f.id !== id))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setWorking(null); setRemoving(null)
    }
  }

  return (
    <section className="space-y-3">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
        <ArrowDownToLine className="h-4 w-4 text-brand" aria-hidden="true" /> Bookings from other sites
      </h3>
      {feeds.length > 0 && (
        <ul className="space-y-2">
          {feeds.map((f) => (
            <li key={f.id} className="rounded-lg bg-surface-raised px-3 py-2.5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-text-primary">{f.name}</p>
                  <p className="truncate font-mono text-[11px] text-text-tertiary">{f.url}</p>
                  {f.last_status === 'error' ? (
                    <p className="mt-1 flex gap-1 text-xs text-danger" suppressHydrationWarning><AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />{f.last_error} Last tried {ago(f.last_synced_at)}.</p>
                  ) : (
                    <p className="mt-1 text-xs text-text-secondary" suppressHydrationWarning>Synced {ago(f.last_synced_at)} · {f.event_count} booked period{f.event_count === 1 ? '' : 's'}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button type="button" onClick={() => syncNow(f.id)} disabled={working === f.id} className={SECONDARY}>
                    {working === f.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
                    Sync now
                  </button>
                  {removing === f.id ? (
                    <>
                      <button type="button" onClick={() => remove(f.id)} className="rounded-lg bg-danger px-2.5 py-1.5 text-xs font-medium text-white">Remove</button>
                      <button type="button" onClick={() => setRemoving(null)} className="rounded-lg px-2 py-1.5 text-xs text-text-secondary">Keep</button>
                    </>
                  ) : (
                    <button type="button" onClick={() => setRemoving(f.id)} className="rounded-lg px-2 py-1.5 text-xs font-medium text-text-secondary hover:text-danger">Remove</button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="grid gap-2 sm:grid-cols-[140px_1fr_auto]">
        <label className="sr-only" htmlFor={`site-${roomId}`}>Site</label>
        <select id={`site-${roomId}`} value={site} onChange={(e) => setSite(e.target.value)} className={INPUT}>
          {SITES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <label className="sr-only" htmlFor={`url-${roomId}`}>Calendar link</label>
        <input id={`url-${roomId}`} value={url} onChange={(e) => setUrl(e.target.value)} required inputMode="url" placeholder="Paste the site's calendar export link (.ics)" className={`${INPUT} font-mono text-xs`} />
        <button type="submit" disabled={busy || !url.trim() || (site === 'Other' && !other.trim())} className={PRIMARY}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
          {busy ? 'Checking…' : 'Link'}
        </button>
        {site === 'Other' && (
          <input value={other} onChange={(e) => setOther(e.target.value)} maxLength={60} placeholder="Site name" aria-label="Site name" className={`${INPUT} sm:col-span-3`} />
        )}
      </form>
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
      {notice && <p className="text-xs text-text-secondary" role="status">{notice}</p>}
    </section>
  )
}

function ExportSection({ roomId, link, setLink }: { roomId: string; link: string | null; setLink: (l: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [confirmNew, setConfirmNew] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function make() {
    setBusy(true); setError(null); setCopied(false)
    try {
      const data = await send('/api/settings/calendar-sync/exports', 'POST', { room_id: roomId })
      setLink(data.url)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false); setConfirmNew(false)
    }
  }

  async function copy() {
    if (!link) return
    await navigator.clipboard.writeText(link).catch(() => {})
    setCopied(true)
  }

  return (
    <section className="space-y-3">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
        <ArrowUpFromLine className="h-4 w-4 text-brand" aria-hidden="true" /> Beddilo&apos;s bookings, for other sites
      </h3>
      {link ? (
        <>
          <div className="flex gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-surface-raised px-3 py-2 font-mono text-xs text-text-primary">{link}</code>
            <button type="button" onClick={copy} className={SECONDARY}>
              {copied ? <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="text-xs text-text-tertiary">
            Paste this into the other site&apos;s Import calendar. It shows dates as booked, never guests&apos; names. Keep it private.{' '}
            {confirmNew ? (
              <span>
                The old link will stop working.{' '}
                <button type="button" onClick={make} disabled={busy} className="font-medium text-danger hover:underline">Make a new link</button>{' '}
                <button type="button" onClick={() => setConfirmNew(false)} className="font-medium text-text-secondary hover:underline">Cancel</button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirmNew(true)} className="font-medium text-text-secondary hover:underline">Make a new link</button>
            )}
          </p>
        </>
      ) : (
        <button type="button" onClick={make} disabled={busy} className={SECONDARY}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
          Make this room&apos;s link
        </button>
      )}
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </section>
  )
}
