'use client'

import { useState } from 'react'
import { Plus, Trash2, KeyRound, Webhook, MoreHorizontal } from 'lucide-react'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { Button, IconButton } from '@/components/ui/button'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Field, Fieldset } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { CheckboxField } from '@/components/ui/checkbox'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { EmptyState, Alert } from '@/components/ui/feedback'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'
import { formatDateTime } from '@/lib/format'
import { SettingsGuide } from '@/components/settings/settings-guide'
import { CopyField } from '@/components/settings/copy-field'

interface Endpoint {
  id: string; url: string; events: string[]; description: string | null
  is_active: boolean; created_at: string
}
interface WebhookEvent {
  id: string; endpoint_id: string; event_type: string
  status: string; response_status: number | null; created_at: string
}

const AVAILABLE_EVENTS = [
  { value: '*',                      label: 'All events' },
  { value: 'booking.created',        label: 'Booking created' },
  { value: 'booking.confirmed',      label: 'Booking confirmed' },
  { value: 'booking.checked_in',     label: 'Guest checked in' },
  { value: 'booking.checked_out',    label: 'Guest checked out' },
  { value: 'booking.cancelled',      label: 'Booking cancelled' },
  { value: 'payment.received',       label: 'Payment received' },
  { value: 'maintenance.created',    label: 'Maintenance request created' },
  { value: 'maintenance.resolved',   label: 'Maintenance request resolved' },
  { value: 'occupant.created',       label: 'Occupant created' },
  { value: 'enquiry.created',        label: 'Enquiry received' },
]

const EVENT_LABEL: Record<string, string> = Object.fromEntries(AVAILABLE_EVENTS.map((e) => [e.value, e.label]))

export function WebhooksClient({
  initialEndpoints, initialEvents,
}: { initialEndpoints: Endpoint[]; initialEvents: WebhookEvent[] }) {
  const confirm = useConfirm()
  const [endpoints, setEndpoints] = useState(initialEndpoints)
  const [events]                  = useState(initialEvents)
  const [showForm, setShowForm]   = useState(false)
  const [saving, setSaving]       = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError]         = useState<string | null>(null)
  const [secrets, setSecrets]     = useState<Record<string, string>>({})
  const [secretError, setSecretError] = useState<string | null>(null)

  const [url, setUrl]             = useState('')
  const [desc, setDesc]           = useState('')
  const [selEvents, setSelEvents] = useState<string[]>(['booking.created'])

  function toggleEvent(ev: string) {
    setSelEvents((prev) =>
      prev.includes(ev) ? prev.filter((e) => e !== ev) : [...prev, ev]
    )
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!selEvents.length) { setError('Select at least one event'); return }
    setSaving(true); setError(null)
    try {
      const res = await fetch('/api/webhooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, description: desc || undefined, events: selEvents }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setEndpoints((prev) => [data, ...prev])
      setShowForm(false); setUrl(''); setDesc(''); setSelEvents(['booking.created'])
      toast.success('Endpoint added')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSaving(false)
    }
  }

  async function toggleActive(ep: Endpoint) {
    const res = await fetch(`/api/webhooks/${ep.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: !ep.is_active }),
    })
    if (res.ok) setEndpoints((prev) => prev.map((e) => e.id === ep.id ? { ...e, is_active: !e.is_active } : e))
    else toast.error('Couldn’t change the endpoint')
  }

  async function remove(id: string) {
    if (!(await confirm({ title: 'Delete this endpoint?', description: 'Beddilo stops sending events to it. This can’t be undone.', confirmLabel: 'Delete endpoint', tone: 'danger' }))) return
    setDeletingId(id)
    await fetch(`/api/webhooks/${id}`, { method: 'DELETE' })
    setEndpoints((prev) => prev.filter((e) => e.id !== id))
    setDeletingId(null)
  }

  async function showSecret(id: string) {
    if (secrets[id]) { setSecrets((prev) => { const next = { ...prev }; delete next[id]; return next }); return }
    setSecretError(null)
    const res = await fetch(`/api/webhooks/${id}/secret`, { cache: 'no-store' })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.secret) { setSecretError(id); return }
    setSecrets((prev) => ({ ...prev, [id]: data.secret }))
  }

  const endpointEvents = (epId: string) => events.filter((ev) => ev.endpoint_id === epId).slice(0, 5)

  const addButton = <Button leadingIcon={<Plus />} onClick={() => { setError(null); setShowForm(true) }}>Add endpoint</Button>

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        className="mb-0"
        title="Webhooks"
        description="Send signed events to other systems when things happen in Beddilo, usually within a minute. Failed deliveries are retried."
        actions={addButton}
      />

      {endpoints.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Webhook />}
            title="No endpoints yet"
            description="Add the web address of a system that should hear about new bookings, payments and more."
            action={addButton}
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {endpoints.map((ep) => {
            const recent = endpointEvents(ep.id)
            return (
              <Card key={ep.id}>
                <CardContent className="flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className={`truncate font-mono text-sm font-medium ${ep.is_active ? 'text-text-primary' : 'text-text-tertiary'}`}>{ep.url}</p>
                        {!ep.is_active && <Badge tone="neutral">Paused</Badge>}
                      </div>
                      {ep.description && <p className="mt-0.5 text-[13px] text-text-secondary">{ep.description}</p>}
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {ep.events.map((ev) => (
                          <Badge key={ev} tone="neutral">{EVENT_LABEL[ev] ?? ev}</Badge>
                        ))}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Switch
                        checked={ep.is_active}
                        onCheckedChange={() => toggleActive(ep)}
                        aria-label={ep.is_active ? 'Pause this endpoint' : 'Resume this endpoint'}
                      />
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <IconButton label="Endpoint actions" icon={<MoreHorizontal />} size="sm" variant="ghost" loading={deletingId === ep.id} />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem icon={<Trash2 />} tone="danger" onSelect={() => remove(ep.id)}>
                            Delete endpoint…
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <div>
                      <Button size="sm" variant="secondary" leadingIcon={<KeyRound />} onClick={() => showSecret(ep.id)}>
                        {secrets[ep.id] ? 'Hide signing secret' : 'Show signing secret'}
                      </Button>
                    </div>
                    {secrets[ep.id] && (
                      <>
                        <CopyField value={secrets[ep.id]} label="Copy secret" />
                        <p className="text-[13px] text-text-secondary">Give it only to the system at this address. It checks the signature on each delivery with it.</p>
                      </>
                    )}
                    {secretError === ep.id && <Alert tone="danger">Couldn&apos;t load the secret. Try again.</Alert>}
                  </div>
                </CardContent>

                {recent.length > 0 && (
                  <CardFooter className="flex-col items-stretch gap-1 py-3">
                    <p className="mb-1 text-[13px] font-medium text-text-secondary">Recent deliveries</p>
                    <ul className="flex flex-col divide-y divide-border-muted">
                      {recent.map((ev) => (
                        <li key={ev.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-0.5 py-2 text-[13px] sm:grid-cols-[auto_minmax(0,1fr)_auto_auto]">
                          <StatusBadge status={ev.status === 'delivered' ? 'success' : ev.status} label={ev.status === 'delivered' ? 'Delivered' : undefined} />
                          <span className="min-w-0 truncate text-text-primary">{EVENT_LABEL[ev.event_type] ?? ev.event_type}</span>
                          <span className="col-start-2 text-text-secondary sm:col-start-auto">
                            {ev.response_status ? <span className="num">HTTP {ev.response_status}</span> : null}
                            <span className="sm:hidden">{ev.response_status ? ' · ' : ''}{formatDateTime(ev.created_at)}</span>
                          </span>
                          <span className="hidden text-text-secondary sm:inline">{formatDateTime(ev.created_at)}</span>
                        </li>
                      ))}
                    </ul>
                  </CardFooter>
                )}
              </Card>
            )
          })}
        </div>
      )}

      <SettingsGuide title="For developers: checking that a delivery came from Beddilo">
        <p>
          Every request is signed with <code className="font-mono text-[13px]">HMAC-SHA256</code> using the endpoint&apos;s signing secret.
          Check the <code className="font-mono text-[13px]">X-Beddilo-Signature</code> header (<code className="font-mono text-[13px]">sha256=</code> followed by the HMAC-SHA256 of the raw body) to confirm it is genuine.
          The event name is in <code className="font-mono text-[13px]">X-Beddilo-Event</code>.
          Systems built for the older <code className="font-mono text-[13px]">X-GH-Hostels-Sig</code> and <code className="font-mono text-[13px]">X-GH-Hostels-Event</code> headers keep working: both are still sent.
        </p>
      </SettingsGuide>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent size="lg" title="Add an endpoint" description="Beddilo sends a signed request to this address for each event you pick.">
          <form onSubmit={submit} className="flex flex-col gap-4">
            <Field label="Endpoint address" required>
              <Input type="url" value={url} onChange={(e) => setUrl(e.target.value)} required placeholder="https://example.com/webhook" className="font-mono text-[13px]" />
            </Field>
            <Field label="Description" optional>
              <Input value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={200} placeholder="Zapier" />
            </Field>
            <Fieldset legend="Events to send">
              <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
                {AVAILABLE_EVENTS.map((ev) => (
                  <CheckboxField
                    key={ev.value}
                    label={ev.label}
                    checked={selEvents.includes(ev.value)}
                    onCheckedChange={() => toggleEvent(ev.value)}
                  />
                ))}
              </div>
            </Fieldset>
            {error && <Alert tone="danger">{error}</Alert>}
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Add endpoint</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
