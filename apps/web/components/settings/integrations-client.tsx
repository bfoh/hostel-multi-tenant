'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ExternalLink, KeyRound, Plus, Activity } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { FormGrid } from '@/components/ui/form-layout'
import { RadioGroup, RadioCard } from '@/components/ui/radio'
import { EmptyState, Alert } from '@/components/ui/feedback'
import { ListRow } from '@/components/ui/list-row'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'
import { formatDate, formatDateRange, formatDateTime } from '@/lib/format'
import { SettingsGuide, GuideSteps } from '@/components/settings/settings-guide'
import { CopyField } from '@/components/settings/copy-field'

interface Settings { inventory_source: 'beddilo' | 'external'; system_name: string | null; ack_timeout_minutes: number }
interface ApiKey { id: string; name: string; key_prefix: string; created_at: string; last_used_at: string | null; revoked_at: string | null }
interface RoomType { id: string; name: string; external_code: string | null; is_active: boolean }
interface LogLine { id: number; method: string; path: string; status: number; summary: string | null; created_at: string }
interface Waiting {
  id: string; booking_ref: string; check_in_date: string; check_out_date: string; created_at: string
  occupants: { first_name: string; last_name: string } | Array<{ first_name: string; last_name: string }> | null
  room_categories: { name: string } | Array<{ name: string }> | null
}


const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v)
const when = (iso: string) => formatDateTime(iso)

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
    <div className="flex flex-col gap-6">
      <HowItWorks webhookCount={webhookCount} open={initialKeys.length === 0} />
      <KeysCard initialKeys={initialKeys} />
      <SourceCard initialSettings={initialSettings} openNights={openNights} />
      <CodesCard roomTypes={roomTypes} />
      {waiting.length > 0 && <WaitingCard waiting={waiting} />}
      <LogCard requests={requests} />
    </div>
  )
}

function HowItWorks({ webhookCount, open }: { webhookCount: number; open: boolean }) {
  return (
    <SettingsGuide title="How connecting your system works" defaultOpen={open}>
      <div className="flex flex-col gap-4">
        <GuideSteps
          steps={[
            'Create an API key below and give it to whoever runs your system (or its support team).',
            'Your system sends Beddilo your prices, offers and rooms free, using the key.',
            <>
              Beddilo sends each new booking to your system as it happens, through a{' '}
              <Link href="/settings/webhooks" className="font-medium text-brand-text underline-offset-4 hover:underline">webhook</Link>
              {webhookCount > 0 ? ` (${webhookCount} active)` : ' (none set up yet)'}. Your system confirms it has the booking.
            </>,
          ]}
        />
        <Link href="/developers/connect" target="_blank" className="inline-flex items-center gap-1 self-start text-sm font-medium text-brand-text underline-offset-4 hover:underline">
          Developer guide <ExternalLink className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </SettingsGuide>
  )
}

function KeysCard({ initialKeys }: { initialKeys: ApiKey[] }) {
  const confirm = useConfirm()
  const [keys, setKeys] = useState(initialKeys)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [secret, setSecret] = useState<string | null>(null)

  async function create(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError(null)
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

  async function revoke(k: ApiKey) {
    if (!(await confirm({
      title: `Revoke “${k.name}”?`,
      description: 'The system using this key loses access straight away. This can’t be undone.',
      confirmLabel: 'Revoke key',
      tone: 'danger',
    }))) return
    setError(null)
    try {
      const data = await send(`/api/settings/connect/keys/${k.id}`, 'DELETE')
      setKeys((list) => list.map((x) => (x.id === k.id ? { ...x, revoked_at: data.key.revoked_at } : x)))
      toast.success('Key revoked', k.name)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">API keys</CardTitle>
        <CardDescription>
          A key lets a system change your prices and rooms on Beddilo and read your bookings and guests&apos; contact details. Give it only to a system you trust, and revoke it if it might have leaked.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {secret && (
          <Alert tone="warning" title="Copy this key now. It won’t be shown again.">
            <div className="mt-2 flex flex-col gap-2">
              <CopyField value={secret} label="Copy key" />
              <div>
                <Button size="sm" variant="secondary" onClick={() => setSecret(null)}>I&apos;ve saved it</Button>
              </div>
            </div>
          </Alert>
        )}

        <form onSubmit={create} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <Field label="Key name" help="Name it after the system, so you know which key is which." className="flex-1">
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required placeholder="Front desk system" />
          </Field>
          <Button type="submit" leadingIcon={<Plus />} loading={busy} disabled={!name.trim()} className="sm:mb-[26px]">
            Create key
          </Button>
        </form>
        {error && <Alert tone="danger" role="alert">{error}</Alert>}

        {keys.length > 0 && (
          <ul className="divide-y divide-border-muted rounded-md border border-border">
            {keys.map((k) => (
              <li key={k.id} className="flex items-center gap-3 px-4 py-3">
                <KeyRound className="size-4 shrink-0 text-text-tertiary" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-sm font-medium ${k.revoked_at ? 'text-text-tertiary line-through' : 'text-text-primary'}`}>{k.name}</p>
                  <p className="text-[13px] text-text-secondary">
                    <span className="font-mono">{k.key_prefix}…</span> ·{' '}
                    {k.revoked_at ? `Revoked ${when(k.revoked_at)}` : k.last_used_at ? `Last used ${when(k.last_used_at)}` : 'Not used yet'}
                  </p>
                </div>
                {k.revoked_at ? (
                  <Badge tone="neutral">Revoked</Badge>
                ) : (
                  <Button size="sm" variant="danger-ghost" onClick={() => revoke(k)}>Revoke</Button>
                )}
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

  const label = system === 'your system' ? 'Your system' : system

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Who decides which rooms are free</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <RadioGroup
          name="inventory_source"
          legend="Who decides which rooms are free"
          hideLegend
          layout="cards"
          columns={2}
          value={settings.inventory_source}
          onValueChange={(v) => setSettings((s) => ({ ...s, inventory_source: v as Settings['inventory_source'] }))}
        >
          <RadioCard value="beddilo" label="Beddilo" description="Your rooms and bookings in Beddilo decide what guests can book. Your system can still set prices and offers." />
          <RadioCard value="external" label="My own system" description={`${label} sends the rooms free and prices for each night. Guests can only book nights it has opened, and it assigns the room.`} />
        </RadioGroup>

        {settings.inventory_source === 'external' && openNights === 0 && (
          <Alert tone="warning">
            {label} hasn&apos;t opened any nights yet. Until it does, guests will see every room as fully booked.
          </Alert>
        )}

        <FormGrid>
          <Field label="Your system’s name" optional>
            <Input
              value={settings.system_name ?? ''} maxLength={80} placeholder="Cloudbeds, eZee, our own app"
              onChange={(e) => setSettings((s) => ({ ...s, system_name: e.target.value }))}
            />
          </Field>
          <Field label="Warn me if a booking hasn’t reached it after">
            <NativeSelect
              value={settings.ack_timeout_minutes}
              onChange={(e) => setSettings((s) => ({ ...s, ack_timeout_minutes: Number(e.target.value) }))}
            >
              {[5, 10, 15, 30, 60, 120].map((m) => <option key={m} value={m}>{m < 60 ? `${m} minutes` : `${m / 60} hour${m > 60 ? 's' : ''}`}</option>)}
            </NativeSelect>
          </Field>
        </FormGrid>
        <p className="text-[13px] text-text-secondary">
          Once your system is connected, you get an SMS and email for any booking it hasn&apos;t confirmed in time, so a room is never sold twice.
        </p>
        {error && <Alert tone="danger" role="alert">{error}</Alert>}
      </CardContent>
      <div className="flex items-center justify-end gap-3 border-t border-border-muted px-4 py-3 sm:px-5">
        {done && !dirty && <span className="text-[13px] text-text-secondary" role="status">Saved</span>}
        <Button onClick={save} loading={busy} disabled={!dirty}>Save</Button>
      </div>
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
      <CardHeader>
        <CardTitle as="h2">Room type codes</CardTitle>
        <CardDescription>
          The code your system uses for each room type, so it can refer to them in its own words. Optional: it can also use the Beddilo id shown here.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="divide-y divide-border-muted rounded-md border border-border">
          {roomTypes.map((r) => (
            <div key={r.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_200px] sm:items-center">
              <div className="min-w-0">
                <label htmlFor={`code-${r.id}`} className="block text-sm font-medium text-text-primary">
                  {r.name}{!r.is_active && <span className="ml-1 text-[13px] font-normal text-text-secondary">(hidden)</span>}
                </label>
                <p className="truncate font-mono text-xs text-text-secondary">{r.id}</p>
              </div>
              <Input
                id={`code-${r.id}`} value={codes[r.id] ?? ''} maxLength={64} placeholder="DBL-STD"
                onChange={(e) => { setCodes((c) => ({ ...c, [r.id]: e.target.value })); setDone(false) }}
                className="font-mono text-[13px]"
              />
            </div>
          ))}
        </div>
        {error && <Alert tone="danger" role="alert">{error}</Alert>}
      </CardContent>
      <div className="flex items-center justify-end gap-3 border-t border-border-muted px-4 py-3 sm:px-5">
        {done && <span className="text-[13px] text-text-secondary" role="status">Saved</span>}
        <Button onClick={save} loading={busy}>Save codes</Button>
      </div>
    </Card>
  )
}

function WaitingCard({ waiting }: { waiting: Waiting[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Waiting for your system</CardTitle>
        <CardDescription>Bookings your system hasn&apos;t confirmed it has yet. Check they&apos;re in it.</CardDescription>
      </CardHeader>
      <ul className="mt-3 divide-y divide-border-muted border-t border-border-muted">
        {waiting.map((b) => {
          const guest = one(b.occupants)
          return (
            <ListRow
              key={b.id}
              href={`/bookings/${b.id}`}
              title={`${guest ? `${guest.first_name} ${guest.last_name}` : 'Guest'} · ${one(b.room_categories)?.name ?? 'Room'}`}
              subtitle={`${b.booking_ref} · ${formatDateRange(b.check_in_date, b.check_out_date)}`}
              meta={<span className="text-[13px] text-text-secondary">Booked {formatDate(b.created_at)}</span>}
            />
          )
        })}
      </ul>
    </Card>
  )
}

function LogCard({ requests }: { requests: LogLine[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Recent activity</CardTitle>
        <CardDescription>The last 50 changes your system made, newest first.</CardDescription>
      </CardHeader>
      {requests.length === 0 ? (
        <EmptyState
          size="sm"
          icon={<Activity />}
          title="No activity yet"
          description="Your system’s updates and any errors will show here."
        />
      ) : (
        <ul className="mt-3 divide-y divide-border-muted border-t border-border-muted">
          {requests.map((r) => (
            <li key={r.id} className="flex flex-col gap-1 px-4 py-2.5 sm:flex-row sm:items-start sm:gap-3 sm:px-5">
              <Badge tone={r.status < 400 ? 'success' : 'danger'} className="shrink-0 self-start font-mono">{r.status}</Badge>
              <span className="min-w-0 flex-1 text-[13px]">
                <span className="block truncate font-mono text-text-secondary">{r.method} {r.path}</span>
                {r.summary && <span className="block text-text-primary">{r.summary}</span>}
              </span>
              <span className="shrink-0 text-[13px] text-text-secondary">{when(r.created_at)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
