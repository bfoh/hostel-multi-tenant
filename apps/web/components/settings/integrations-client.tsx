'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, Check, Copy, ExternalLink, KeyRound, Loader2, Plus } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

interface Settings { inventory_source: 'beddilo' | 'external'; system_name: string | null; ack_timeout_minutes: number }
interface ApiKey { id: string; name: string; key_prefix: string; created_at: string; last_used_at: string | null; revoked_at: string | null }
interface RoomType { id: string; name: string; external_code: string | null; is_active: boolean }
interface LogLine { id: number; method: string; path: string; status: number; summary: string | null; created_at: string }
interface Waiting {
  id: string; booking_ref: string; check_in_date: string; check_out_date: string; created_at: string
  occupants: { first_name: string; last_name: string } | Array<{ first_name: string; last_name: string }> | null
  room_categories: { name: string } | Array<{ name: string }> | null
}

const INPUT = 'w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand'
const PRIMARY = 'inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-fg hover:bg-brand-hover transition-colors disabled:opacity-60'
const SECONDARY = 'inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium text-text-secondary hover:bg-surface-raised transition-colors disabled:opacity-60'

const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v)
const when = (iso: string) => new Date(iso).toLocaleString('en-GH', { dateStyle: 'medium', timeStyle: 'short' })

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

export function IntegrationsClient({
  initialSettings, initialKeys, roomTypes, requests, waiting, openNights, webhookCount,
}: {
  initialSettings: Settings
  initialKeys: ApiKey[]
  roomTypes: RoomType[]
  requests: LogLine[]
  waiting: Waiting[]
  openNights: number
  webhookCount: number
}) {
  return (
    <div className="space-y-6">
      <HowItWorks webhookCount={webhookCount} />
      <KeysCard initialKeys={initialKeys} />
      <SourceCard initialSettings={initialSettings} openNights={openNights} />
      <CodesCard roomTypes={roomTypes} />
      {waiting.length > 0 && <WaitingCard waiting={waiting} />}
      <LogCard requests={requests} />
    </div>
  )
}

function HowItWorks({ webhookCount }: { webhookCount: number }) {
  return (
    <Card>
      <CardHeader><CardTitle>How it works</CardTitle></CardHeader>
      <CardContent className="space-y-3 pt-0 text-sm text-text-secondary">
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>Create an API key below and give it to whoever runs your system (or its support team).</li>
          <li>Your system sends Beddilo your prices, offers and rooms free, using the key.</li>
          <li>
            Beddilo sends each new booking to your system as it happens, through a{' '}
            <Link href="/settings/webhooks" className="font-medium text-brand hover:underline">webhook</Link>
            {webhookCount > 0 ? ` (${webhookCount} active)` : ' (none set up yet)'}. Your system confirms it has the booking.
          </li>
        </ol>
        <Link href="/developers/connect" target="_blank" className="inline-flex items-center gap-1 font-medium text-brand hover:underline">
          Developer guide <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </CardContent>
    </Card>
  )
}

function KeysCard({ initialKeys }: { initialKeys: ApiKey[] }) {
  const [keys, setKeys] = useState(initialKeys)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [secret, setSecret] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [revoking, setRevoking] = useState<string | null>(null)

  async function create(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError(null); setCopied(false)
    try {
      const data = await send('/api/settings/connect/keys', 'POST', { name })
      setKeys((k) => [data.key, ...k])
      setSecret(data.secret)
      setName('')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function revoke(id: string) {
    setError(null)
    try {
      const data = await send(`/api/settings/connect/keys/${id}`, 'DELETE')
      setKeys((k) => k.map((x) => (x.id === id ? { ...x, revoked_at: data.key.revoked_at } : x)))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setRevoking(null)
    }
  }

  async function copy() {
    if (!secret) return
    await navigator.clipboard.writeText(secret).catch(() => {})
    setCopied(true)
  }

  return (
    <Card>
      <CardHeader><CardTitle>API keys</CardTitle></CardHeader>
      <CardContent className="space-y-4 pt-0">
        <p className="text-sm text-text-secondary">
          A key lets a system change your prices and rooms on Beddilo and read your bookings and guests&apos; contact details. Give it only to a system you trust, and revoke it if it might have leaked.
        </p>

        {secret && (
          <div className="space-y-2 rounded-xl border border-warning/30 bg-warning-subtle px-4 py-3">
            <p className="text-sm font-medium text-text-primary">Copy this key now. It won&apos;t be shown again.</p>
            <div className="flex gap-2">
              <code className="min-w-0 flex-1 break-all rounded-lg bg-surface px-3 py-2 font-mono text-xs text-text-primary">{secret}</code>
              <button type="button" onClick={copy} className={SECONDARY}>
                {copied ? <Check className="h-4 w-4 text-success" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <button type="button" onClick={() => setSecret(null)} className="text-xs font-medium text-text-secondary hover:underline">
              I&apos;ve saved it
            </button>
          </div>
        )}

        <form onSubmit={create} className="flex flex-col gap-2 sm:flex-row">
          <label htmlFor="key-name" className="sr-only">Key name</label>
          <input
            id="key-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required
            placeholder="Name it after the system, e.g. Front desk PMS" className={INPUT}
          />
          <button type="submit" disabled={busy || !name.trim()} className={`${PRIMARY} shrink-0 justify-center`}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
            Create key
          </button>
        </form>
        {error && <p className="text-xs text-danger" role="alert">{error}</p>}

        {keys.length > 0 && (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {keys.map((k) => (
              <li key={k.id} className={`flex items-center gap-3 px-4 py-3 ${k.revoked_at ? 'opacity-60' : ''}`}>
                <KeyRound className="h-4 w-4 shrink-0 text-text-tertiary" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-text-primary">{k.name}</p>
                  <p className="text-xs text-text-tertiary">
                    <span className="font-mono">{k.key_prefix}…</span> ·{' '}
                    {k.revoked_at ? `Revoked ${when(k.revoked_at)}` : k.last_used_at ? `Last used ${when(k.last_used_at)}` : 'Not used yet'}
                  </p>
                </div>
                {!k.revoked_at && (revoking === k.id ? (
                  <div className="flex shrink-0 gap-2">
                    <button type="button" onClick={() => revoke(k.id)} className="rounded-lg bg-danger px-3 py-1.5 text-xs font-medium text-white">Revoke now</button>
                    <button type="button" onClick={() => setRevoking(null)} className="rounded-lg px-2 py-1.5 text-xs text-text-secondary">Keep</button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setRevoking(k.id)} className="shrink-0 text-xs font-medium text-text-secondary hover:text-danger">Revoke</button>
                ))}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function SourceCard({ initialSettings, openNights }: { initialSettings: Settings; openNights: number }) {
  const [settings, setSettings] = useState(initialSettings)
  const [saved, setSaved] = useState(initialSettings)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const dirty = JSON.stringify(settings) !== JSON.stringify(saved)
  const system = settings.system_name?.trim() || 'your system'

  async function save() {
    setBusy(true); setError(null); setDone(false)
    try {
      const data = await send('/api/settings/connect', 'PATCH', {
        inventory_source: settings.inventory_source,
        system_name: settings.system_name?.trim() || null,
        ack_timeout_minutes: settings.ack_timeout_minutes,
      })
      setSettings(data.settings); setSaved(data.settings); setDone(true)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const option = (value: Settings['inventory_source'], title: string, body: string) => (
    <label className={`flex cursor-pointer gap-3 rounded-xl border px-4 py-3 ${settings.inventory_source === value ? 'border-brand bg-brand-subtle' : 'border-border'}`}>
      <input
        type="radio" name="inventory_source" value={value} checked={settings.inventory_source === value}
        onChange={() => setSettings((s) => ({ ...s, inventory_source: value }))} className="mt-1 accent-brand"
      />
      <span>
        <span className="block text-sm font-medium text-text-primary">{title}</span>
        <span className="block text-xs text-text-secondary">{body}</span>
      </span>
    </label>
  )

  return (
    <Card>
      <CardHeader><CardTitle>Who decides which rooms are free</CardTitle></CardHeader>
      <CardContent className="space-y-4 pt-0">
        <div className="space-y-2">
          {option('beddilo', 'Beddilo', 'Your rooms and bookings in Beddilo decide what guests can book. Your system can still set prices and offers.')}
          {option('external', 'My own system', `${system === 'your system' ? 'Your system' : system} sends the rooms free and prices for each night. Guests can only book nights it has opened, and it assigns the room.`)}
        </div>

        {settings.inventory_source === 'external' && openNights === 0 && (
          <p className="flex gap-2 rounded-xl border border-warning/30 bg-warning-subtle px-4 py-3 text-sm text-text-primary">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
            {system === 'your system' ? 'Your system' : system} hasn&apos;t opened any nights yet. Until it does, guests will see every room as fully booked.
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="system-name" className="mb-1 block text-xs text-text-tertiary">Your system&apos;s name (optional)</label>
            <input
              id="system-name" value={settings.system_name ?? ''} maxLength={80} placeholder="e.g. Cloudbeds, eZee, our own app"
              onChange={(e) => setSettings((s) => ({ ...s, system_name: e.target.value }))} className={INPUT}
            />
          </div>
          <div>
            <label htmlFor="ack-timeout" className="mb-1 block text-xs text-text-tertiary">Tell me if a booking hasn&apos;t reached it after</label>
            <select
              id="ack-timeout" value={settings.ack_timeout_minutes}
              onChange={(e) => setSettings((s) => ({ ...s, ack_timeout_minutes: Number(e.target.value) }))} className={INPUT}
            >
              {[5, 10, 15, 30, 60, 120].map((m) => <option key={m} value={m}>{m < 60 ? `${m} minutes` : `${m / 60} hour${m > 60 ? 's' : ''}`}</option>)}
            </select>
          </div>
        </div>
        <p className="text-xs text-text-tertiary">
          Applies when your system has been connected: you get an SMS and email for a booking it hasn&apos;t confirmed in time, so a room is never sold twice.
        </p>

        <div className="flex items-center gap-3">
          <button type="button" onClick={save} disabled={busy || !dirty} className={PRIMARY}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Save
          </button>
          {done && !dirty && <span className="text-xs text-text-secondary" role="status">Saved</span>}
          {error && <span className="text-xs text-danger" role="alert">{error}</span>}
        </div>
      </CardContent>
    </Card>
  )
}

function CodesCard({ roomTypes }: { roomTypes: RoomType[] }) {
  const [codes, setCodes] = useState<Record<string, string>>(() => Object.fromEntries(roomTypes.map((r) => [r.id, r.external_code ?? ''])))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  async function save() {
    setBusy(true); setError(null); setDone(false)
    try {
      await send('/api/settings/connect/room-codes', 'PUT', {
        codes: roomTypes.map((r) => ({ category_id: r.id, code: codes[r.id]?.trim() || null })),
      })
      setDone(true)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (roomTypes.length === 0) return null
  return (
    <Card>
      <CardHeader><CardTitle>Room type codes</CardTitle></CardHeader>
      <CardContent className="space-y-4 pt-0">
        <p className="text-sm text-text-secondary">
          The code your system uses for each room type, so it can refer to them in its own words. Optional: it can also use the Beddilo id shown here.
        </p>
        <div className="divide-y divide-border rounded-xl border border-border">
          {roomTypes.map((r) => (
            <div key={r.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[1fr_200px] sm:items-center">
              <div className="min-w-0">
                <label htmlFor={`code-${r.id}`} className="block text-sm font-medium text-text-primary">
                  {r.name}{!r.is_active && <span className="ml-1 text-xs font-normal text-text-tertiary">(hidden)</span>}
                </label>
                <p className="truncate font-mono text-[11px] text-text-tertiary">{r.id}</p>
              </div>
              <input
                id={`code-${r.id}`} value={codes[r.id] ?? ''} maxLength={64} placeholder="e.g. DBL-STD"
                onChange={(e) => { setCodes((c) => ({ ...c, [r.id]: e.target.value })); setDone(false) }}
                className={`${INPUT} font-mono`}
              />
            </div>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <button type="button" onClick={save} disabled={busy} className={PRIMARY}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Save codes
          </button>
          {done && <span className="text-xs text-text-secondary" role="status">Saved</span>}
          {error && <span className="text-xs text-danger" role="alert">{error}</span>}
        </div>
      </CardContent>
    </Card>
  )
}

function WaitingCard({ waiting }: { waiting: Waiting[] }) {
  return (
    <Card>
      <CardHeader><CardTitle>Waiting for your system</CardTitle></CardHeader>
      <CardContent className="space-y-3 pt-0">
        <p className="text-sm text-text-secondary">Bookings your system hasn&apos;t confirmed it has yet. Check they&apos;re in it.</p>
        <ul className="divide-y divide-border rounded-xl border border-border">
          {waiting.map((b) => {
            const guest = one(b.occupants)
            return (
              <li key={b.id}>
                <Link href={`/bookings/${b.id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-surface-raised">
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-text-primary">{guest ? `${guest.first_name} ${guest.last_name}` : 'Guest'} · {one(b.room_categories)?.name ?? 'Room'}</span>
                    <span className="block text-xs text-text-tertiary">{b.booking_ref} · {b.check_in_date} to {b.check_out_date}</span>
                  </span>
                  <span className="shrink-0 text-xs text-text-tertiary">Booked {when(b.created_at)}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}

function LogCard({ requests }: { requests: LogLine[] }) {
  return (
    <Card>
      <CardHeader><CardTitle>Recent activity</CardTitle></CardHeader>
      <CardContent className="pt-0">
        {requests.length === 0 ? (
          <p className="text-sm text-text-tertiary">No changes from your system yet. Its updates and any errors will show here.</p>
        ) : (
          <ul className="space-y-1.5">
            {requests.map((r) => (
              <li key={r.id} className="flex items-start gap-2 text-xs">
                <span className={`mt-px shrink-0 rounded px-1.5 py-0.5 font-mono ${r.status < 400 ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'}`}>{r.status}</span>
                <span className="min-w-0 flex-1 text-text-secondary">
                  <span className="font-mono text-text-tertiary">{r.method} {r.path}</span>
                  {r.summary && <span className="block text-text-primary">{r.summary}</span>}
                </span>
                <span className="shrink-0 text-text-disabled">{when(r.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
