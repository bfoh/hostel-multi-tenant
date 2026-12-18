'use client'

import { useState } from 'react'
import { MessageSquare, Mail, Plus, Trash2, Pencil, MoreHorizontal } from 'lucide-react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { PageHeader } from '@/components/ui/page-header'
import { Button, IconButton } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { FormGrid } from '@/components/ui/form-layout'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Alert } from '@/components/ui/feedback'
import { toast } from '@/components/ui/toaster'

interface Template {
  id: string
  event_type: string
  channel: 'sms' | 'email'
  subject?: string | null
  body: string
  is_active: boolean
}

const EVENT_TYPES = [
  { value: 'booking_confirmed',    label: 'Booking confirmed' },
  { value: 'booking_cancelled',    label: 'Booking cancelled' },
  { value: 'payment_received',     label: 'Payment received' },
  { value: 'payment_reminder',     label: 'Payment reminder' },
  { value: 'checkin_reminder',     label: 'Check-in reminder' },
  { value: 'checkout_reminder',    label: 'Check-out or lease end reminder' },
  { value: 'lease_expiry_reminder',label: 'Lease ending in 30 days' },
  { value: 'deposit_refund',       label: 'Deposit refunded' },
  { value: 'stay_extended',        label: 'Stay extended (hotel)' },
]

const VARS: Record<string, string[]> = {
  booking_confirmed:     ['{{first_name}}', '{{booking_ref}}', '{{check_in_date}}', '{{room_number}}', '{{amount}}'],
  booking_cancelled:     ['{{first_name}}', '{{booking_ref}}'],
  payment_received:      ['{{first_name}}', '{{amount}}', '{{balance}}', '{{booking_ref}}'],
  payment_reminder:      ['{{first_name}}', '{{amount}}', '{{due_date}}', '{{booking_ref}}'],
  checkin_reminder:      ['{{first_name}}', '{{check_in_date}}', '{{room_number}}'],
  checkout_reminder:     ['{{first_name}}', '{{check_out_date}}', '{{booking_ref}}'],
  lease_expiry_reminder: ['{{first_name}}', '{{check_out_date}}', '{{days_remaining}}', '{{booking_ref}}'],
  deposit_refund:        ['{{first_name}}', '{{refund_amount}}', '{{booking_ref}}'],
  stay_extended:         ['{{first_name}}', '{{check_out_date}}', '{{amount}}', '{{booking_ref}}'],
}

const DEFAULT_BODIES: Record<string, Record<string, string>> = {
  booking_confirmed: {
    sms:   'Hi {{first_name}}, your booking (Ref: {{booking_ref}}) is confirmed. Check-in: {{check_in_date}}, Room {{room_number}}. Amount: {{amount}}.',
    email: 'Dear {{first_name}},\n\nYour booking {{booking_ref}} has been confirmed.\n\nCheck-in: {{check_in_date}}\nRoom: {{room_number}}\nTotal: {{amount}}\n\nWelcome!',
  },
  payment_received: {
    sms:   'Hi {{first_name}}, we received your payment of {{amount}} for booking {{booking_ref}}. Balance: {{balance}}.',
    email: 'Dear {{first_name}},\n\nWe received your payment of {{amount}} for booking {{booking_ref}}.\nOutstanding balance: {{balance}}.\n\nThank you.',
  },
  checkout_reminder: {
    sms:   'Hi {{first_name}}, your stay ends on {{check_out_date}} (Ref: {{booking_ref}}). Contact us to renew or arrange checkout.',
    email: 'Dear {{first_name}},\n\nThis is a reminder that your stay ends on {{check_out_date}} (Ref: {{booking_ref}}).\n\nPlease contact us if you wish to renew your booking.',
  },
  lease_expiry_reminder: {
    sms:   'Hi {{first_name}}, your lease expires in {{days_remaining}} days ({{check_out_date}}). Ref: {{booking_ref}}.',
    email: '',
  },
  deposit_refund: {
    sms:   'Hi {{first_name}}, your deposit refund of {{refund_amount}} for booking {{booking_ref}} has been processed.',
    email: '',
  },
  stay_extended: {
    sms:   'Hi {{first_name}}, your stay has been extended to {{check_out_date}}. Extra charge: {{amount}}. Ref: {{booking_ref}}.',
    email: '',
  },
}

export function NotificationTemplatesClient({ initialTemplates }: { initialTemplates: Template[] }) {
  const [templates, setTemplates] = useState(initialTemplates)
  const [expanded, setExpanded]   = useState<string | null>(null)
  const [saving, setSaving]       = useState<string | null>(null)
  const [error, setError]         = useState<string | null>(null)

  // New template form
  const [showNew, setShowNew]       = useState(false)
  const [newEvent, setNewEvent]     = useState(EVENT_TYPES[0].value)
  const [newChannel, setNewChannel] = useState<'sms' | 'email'>('sms')
  const [newSubject, setNewSubject] = useState('')
  const [newBody, setNewBody]       = useState('')
  const [creating, setCreating]     = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  // Edit state per template
  const [editBody, setEditBody]       = useState<Record<string, string>>({})
  const [editSubject, setEditSubject] = useState<Record<string, string>>({})

  function openEdit(t: Template) {
    setExpanded(t.id)
    setEditBody((prev) => ({ ...prev, [t.id]: t.body }))
    setEditSubject((prev) => ({ ...prev, [t.id]: t.subject ?? '' }))
  }

  const confirm = useConfirm()

  async function save(t: Template) {
    setSaving(t.id); setError(null)
    try {
      const res = await fetch(`/api/notification-templates/${t.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body:    editBody[t.id] ?? t.body,
          subject: editSubject[t.id] || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setTemplates((prev) => prev.map((x) => x.id === t.id ? data : x))
      setExpanded(null)
      toast.success('Template saved')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSaving(null)
    }
  }

  async function toggle(t: Template) {
    setSaving(t.id)
    try {
      const res = await fetch(`/api/notification-templates/${t.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !t.is_active }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setTemplates((prev) => prev.map((x) => x.id === t.id ? data : x))
    } finally {
      setSaving(null)
    }
  }

  async function remove(id: string) {
    if (!(await confirm({
      title: 'Delete this template?',
      description: 'Guests will get Beddilo’s standard message for this step instead.',
      confirmLabel: 'Delete template',
      tone: 'danger',
    }))) return
    setSaving(id)
    try {
      await fetch(`/api/notification-templates/${id}`, { method: 'DELETE' })
      setTemplates((prev) => prev.filter((x) => x.id !== id))
      if (expanded === id) setExpanded(null)
    } finally {
      setSaving(null)
    }
  }

  async function create() {
    if (!newBody.trim()) { setCreateError('Body is required'); return }
    setCreating(true); setCreateError(null)
    try {
      const res = await fetch('/api/notification-templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_type: newEvent,
          channel:    newChannel,
          subject:    newSubject || undefined,
          body:       newBody,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setTemplates((prev) => {
        const idx = prev.findIndex((t) => t.id === data.id)
        return idx >= 0 ? prev.map((t) => t.id === data.id ? data : t) : [data, ...prev]
      })
      setShowNew(false)
      toast.success('Template saved')
      setNewBody(''); setNewSubject(''); setNewEvent(EVENT_TYPES[0].value); setNewChannel('sms')
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setCreating(false)
    }
  }

  function openNew(eventType = newEvent, channel = newChannel) {
    setNewEvent(eventType)
    setNewChannel(channel)
    setNewSubject('')
    setNewBody(DEFAULT_BODIES[eventType]?.[channel] ?? '')
    setCreateError(null)
    setShowNew(true)
  }

  // Group by event type
  const grouped = EVENT_TYPES.map((et) => ({
    ...et,
    items: templates.filter((t) => t.event_type === et.value),
  }))

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        className="mb-0"
        title="Message templates"
        description="The SMS and email messages guests get at each step of their stay. Where you don’t write one, Beddilo sends its standard message."
        actions={<Button leadingIcon={<Plus />} onClick={() => openNew()}>New template</Button>}
      />

      {error && <Alert tone="danger">{error}</Alert>}

      <div className="flex flex-col gap-5">
        {grouped.map((group) => (
          <section key={group.value} aria-label={group.label} className="flex flex-col gap-2">
            <div className="flex items-end justify-between gap-3 px-1">
              <h2 className="text-[13px] font-semibold text-text-secondary">{group.label}</h2>
              {group.items.length > 0 && (
                <span className="text-[13px] text-text-secondary">{group.items.length} template{group.items.length === 1 ? '' : 's'}</span>
              )}
            </div>
            {group.items.length === 0 ? (
              <div className="flex flex-col gap-2 rounded-lg border border-dashed border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <p className="text-[13px] text-text-secondary">Using Beddilo&apos;s standard message.</p>
                <Button size="sm" variant="ghost" leadingIcon={<Pencil />} onClick={() => openNew(group.value, 'sms')} className="self-start sm:self-auto">
                  Write your own
                </Button>
              </div>
            ) : (
              <ul className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface">
                {group.items.map((t) => {
                  const isOpen = expanded === t.id
                  const Icon = t.channel === 'sms' ? MessageSquare : Mail
                  return (
                    <li key={t.id}>
                      <div className="flex items-start gap-3 px-4 py-3 sm:px-5">
                        <Icon className="mt-0.5 size-4 shrink-0 text-text-tertiary" aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium text-text-primary">{t.channel === 'sms' ? 'SMS' : 'Email'}</span>
                            {!t.is_active && <Badge tone="neutral">Off, standard message sent</Badge>}
                          </div>
                          {t.channel === 'email' && t.subject && (
                            <p className="mt-0.5 truncate text-[13px] font-medium text-text-secondary">{t.subject}</p>
                          )}
                          <p className={`mt-0.5 line-clamp-2 text-[13px] ${t.is_active ? 'text-text-secondary' : 'text-text-secondary'}`}>{t.body}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Switch
                            checked={t.is_active}
                            disabled={saving === t.id}
                            onCheckedChange={() => toggle(t)}
                            aria-label={`${t.is_active ? 'Turn off' : 'Turn on'} the ${t.channel === 'sms' ? 'SMS' : 'email'} template for ${group.label.toLowerCase()}`}
                          />
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <IconButton size="sm" variant="ghost" label={`Actions for the ${t.channel === 'sms' ? 'SMS' : 'email'} template`} icon={<MoreHorizontal />} disabled={saving === t.id} />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem icon={<Pencil />} onSelect={() => isOpen ? setExpanded(null) : openEdit(t)}>
                                {isOpen ? 'Close editor' : 'Edit template'}
                              </DropdownMenuItem>
                              <DropdownMenuItem icon={<Trash2 />} tone="danger" onSelect={() => remove(t.id)}>
                                Delete template…
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="flex flex-col gap-4 border-t border-border-muted bg-surface-raised/60 px-4 py-4 sm:px-5">
                          {t.channel === 'email' && (
                            <Field label="Subject">
                              <Input
                                value={editSubject[t.id] ?? ''}
                                onChange={(e) => setEditSubject((prev) => ({ ...prev, [t.id]: e.target.value }))}
                              />
                            </Field>
                          )}
                          <Field label="Message" help={<>You can use {(VARS[t.event_type] ?? []).map((v, i) => <span key={v}>{i > 0 && ', '}<code className="font-mono">{v}</code></span>)}</>}>
                            <Textarea
                              value={editBody[t.id] ?? ''}
                              onChange={(e) => setEditBody((prev) => ({ ...prev, [t.id]: e.target.value }))}
                              rows={6}
                            />
                          </Field>
                          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                            <Button variant="secondary" onClick={() => setExpanded(null)}>Cancel</Button>
                            <Button onClick={() => save(t)} loading={saving === t.id}>Save template</Button>
                          </div>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        ))}
      </div>

      <Dialog open={showNew} onOpenChange={setShowNew}>
        <DialogContent size="lg" title="New template" description="Replaces Beddilo’s standard message for this step.">
          <div className="flex flex-col gap-4">
            <FormGrid>
              <Field label="When it’s sent">
                <NativeSelect
                  value={newEvent}
                  onChange={(e) => {
                    setNewEvent(e.target.value)
                    setNewBody(DEFAULT_BODIES[e.target.value]?.[newChannel] ?? '')
                  }}
                >
                  {EVENT_TYPES.map((et) => <option key={et.value} value={et.value}>{et.label}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Channel">
                <NativeSelect
                  value={newChannel}
                  onChange={(e) => {
                    const ch = e.target.value as 'sms' | 'email'
                    setNewChannel(ch)
                    setNewBody(DEFAULT_BODIES[newEvent]?.[ch] ?? '')
                  }}
                >
                  <option value="sms">SMS</option>
                  <option value="email">Email</option>
                </NativeSelect>
              </Field>
            </FormGrid>
            {newChannel === 'email' && (
              <Field label="Subject">
                <Input value={newSubject} onChange={(e) => setNewSubject(e.target.value)} />
              </Field>
            )}
            <Field label="Message" error={createError ?? undefined} help={<>You can use {(VARS[newEvent] ?? []).map((v, i) => <span key={v}>{i > 0 && ', '}<code className="font-mono">{v}</code></span>)}</>}>
              <Textarea value={newBody} onChange={(e) => setNewBody(e.target.value)} rows={6} />
            </Field>
            <DialogFooter>
              <Button variant="secondary" onClick={() => setShowNew(false)}>Cancel</Button>
              <Button onClick={create} loading={creating}>Save template</Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
