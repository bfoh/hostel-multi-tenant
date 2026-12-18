'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, Send, PauseCircle, PlayCircle } from 'lucide-react'
import { Button, IconButton } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { SwitchField } from '@/components/ui/switch'
import { CheckboxField } from '@/components/ui/checkbox'
import { Alert } from '@/components/ui/feedback'
import { FormSection } from '@/components/ui/form-layout'
import { formatDateTime, formatTime } from '@/lib/format'
import { SettingsCard } from './settings-card'

interface Recipient {
  name?:  string
  phone?: string | null
  email?: string | null
}

interface Channels {
  sms?:   boolean
  email?: boolean
  push?:  boolean
}

interface Initial {
  enabled:     boolean
  time:        string
  channels:    Channels
  recipients:  Recipient[]
  pausedUntil: string | null
}

interface Props {
  initial:  Initial
  primary:  { phone: string | null; email: string | null }
  timezone: string
}

/** Send-time choices: the digest job runs every 30 minutes. */
const HALF_HOURS = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`)

export function DigestSettingsForm({ initial, primary, timezone }: Props) {
  const router = useRouter()
  const [enabled, setEnabled]       = useState(initial.enabled)
  const [time, setTime]             = useState(initial.time.slice(0, 5))
  const [channels, setChannels]     = useState<Channels>(initial.channels ?? {})
  const [recipients, setRecipients] = useState<Recipient[]>(initial.recipients ?? [])
  const [pausedUntil, setPausedUntil] = useState<string | null>(initial.pausedUntil)
  const [saving, setSaving]         = useState(false)
  const [testing, setTesting]       = useState(false)
  const [pausing, setPausing]       = useState(false)
  const [error, setError]           = useState<string | null>(null)
  const [savedAt, setSavedAt]       = useState<number | null>(null)
  const [testResult, setTestResult] = useState<string | null>(null)
  const [testErrors, setTestErrors] = useState<string[]>([])

  async function pause(days: number) {
    setPausing(true); setError(null)
    try {
      const res = await fetch('/api/settings/digest/pause', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ days }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Pause failed')
        return
      }
      setPausedUntil(data.paused_until)
      router.refresh()
    } finally { setPausing(false) }
  }

  async function resume() {
    setPausing(true); setError(null)
    try {
      const res = await fetch('/api/settings/digest/pause', { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Resume failed')
        return
      }
      setPausedUntil(null)
      router.refresh()
    } finally { setPausing(false) }
  }

  const isPaused = !!(pausedUntil && new Date(pausedUntil).getTime() > Date.now())

  function setChannel(key: keyof Channels, value: boolean) {
    setChannels(c => ({ ...c, [key]: value }))
  }

  function addRecipient() {
    setRecipients(r => [...r, { name: '', phone: '', email: '' }])
  }
  function updateRecipient(i: number, patch: Partial<Recipient>) {
    setRecipients(r => r.map((x, idx) => (idx === i ? { ...x, ...patch } : x)))
  }
  function removeRecipient(i: number) {
    setRecipients(r => r.filter((_, idx) => idx !== i))
  }

  async function save() {
    setSaving(true); setError(null)
    try {
      const cleanRecipients = recipients
        .map(r => ({
          name:  r.name?.trim() || undefined,
          phone: r.phone?.trim() || null,
          email: r.email?.trim() || null,
        }))
        .filter(r => r.phone || r.email)

      const res = await fetch('/api/settings/digest', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          enabled,
          time:       `${time}:00`,
          channels,
          recipients: cleanRecipients,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Save failed')
        return
      }
      setRecipients(cleanRecipients)
      setSavedAt(Date.now())
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setSaving(false)
    }
  }

  async function sendTest() {
    setTesting(true); setError(null); setTestResult(null); setTestErrors([])
    try {
      const res = await fetch('/api/settings/digest/test', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Test failed')
        return
      }
      const summary = `Sent · SMS ${data.sms_sent} · Email ${data.email_sent} · Push ${data.push_sent}`
      setTestResult(data.reason ? `${summary} (${data.reason})` : summary)
      if (Array.isArray(data.errors) && data.errors.length > 0) {
        setTestErrors(data.errors)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setTesting(false)
    }
  }

  return (
    <SettingsCard
      hint={
        error ? <span role="alert" className="text-danger">{error}</span>
        : savedAt ? `Saved at ${formatTime(new Date(savedAt).toISOString())}`
        : 'Changes aren’t saved until you press Save.'
      }
      footer={
        <>
          <Button type="button" variant="secondary" leadingIcon={<Send />} loading={testing} onClick={sendTest}>
            Send a test now
          </Button>
          <Button type="button" loading={saving} onClick={save}>
            Save digest
          </Button>
        </>
      }
    >
      <FormSection layout="split" title="Schedule" description={`Sent every evening at your local time (${timezone}).`}>
        <SwitchField
          label="Send the digest automatically"
          description="Goes out every day at the time below."
          checked={enabled}
          onCheckedChange={(v) => setEnabled(v)}
        />
        <Field label="Send time" help="We check every 30 minutes, so it can arrive up to half an hour later. The default is 19:00." className="max-w-[12rem]">
          <NativeSelect value={time} onChange={(e) => setTime(e.target.value)}>
            {(HALF_HOURS.includes(time) ? HALF_HOURS : [time, ...HALF_HOURS]).map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </NativeSelect>
        </Field>
      </FormSection>

      <FormSection layout="split" title="Pause" description="Stop the digest for a while without losing your settings.">
        {isPaused ? (
          <Alert
            tone="warning"
            icon={<PauseCircle />}
            title={`Paused until ${formatDateTime(pausedUntil!)}`}
            action={
              <Button type="button" variant="secondary" size="sm" leadingIcon={<PlayCircle />} loading={pausing} onClick={resume}>
                Resume now
              </Button>
            }
          />
        ) : (
          <div className="flex flex-wrap gap-2">
            {[3, 7, 14, 30].map((d) => (
              <Button key={d} type="button" variant="secondary" size="sm" disabled={pausing} onClick={() => pause(d)}>
                Pause {d} days
              </Button>
            ))}
          </div>
        )}
      </FormSection>

      <FormSection layout="split" title="Channels" description="How the digest reaches people.">
        <div className="flex flex-col gap-3">
          <CheckboxField label="SMS" checked={!!channels.sms} onCheckedChange={(v) => setChannel('sms', v === true)} />
          <CheckboxField label="Email" checked={!!channels.email} onCheckedChange={(v) => setChannel('email', v === true)} />
          <CheckboxField
            label="Web push"
            description="Owners and managers with a device that has push turned on."
            checked={!!channels.push}
            onCheckedChange={(v) => setChannel('push', v === true)}
          />
        </div>
      </FormSection>

      <FormSection layout="split" title="Recipients" description="SMS goes to anyone with a phone number, email to anyone with an email address.">
        <div>
          <p className="text-sm font-medium text-text-primary">Primary owner</p>
          <p className="mt-0.5 text-[13px] text-text-secondary">
            From your profile contact details: {primary.phone ?? 'no phone'} · {primary.email ?? 'no email'}
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium text-text-primary">Also send to</p>
          {recipients.length === 0 && (
            <p className="rounded-md border border-dashed border-border px-4 py-4 text-center text-[13px] text-text-secondary">
              No one else yet. Add an accountant or partner who should get it too.
            </p>
          )}
          {recipients.map((r, i) => (
            <div key={i} className="grid gap-2 rounded-md border border-border-muted p-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end sm:border-0 sm:p-0">
              <Field label="Name">
                <Input value={r.name ?? ''} onChange={(e) => updateRecipient(i, { name: e.target.value })} placeholder="Name" />
              </Field>
              <Field label="Phone" optional>
                <Input type="tel" value={r.phone ?? ''} onChange={(e) => updateRecipient(i, { phone: e.target.value })} placeholder="024 000 0000" />
              </Field>
              <Field label="Email" optional>
                <Input type="email" value={r.email ?? ''} onChange={(e) => updateRecipient(i, { email: e.target.value })} placeholder="name@example.com" />
              </Field>
              <IconButton label="Remove recipient" icon={<Trash2 />} variant="ghost" onClick={() => removeRecipient(i)} />
            </div>
          ))}
          <div>
            <Button type="button" variant="secondary" size="sm" leadingIcon={<Plus />} onClick={addRecipient}>
              Add recipient
            </Button>
          </div>
        </div>

        {testResult && <Alert tone="success">{testResult}</Alert>}
        {testErrors.length > 0 && (
          <Alert tone="warning" title="The test had problems">
            <ul className="list-disc space-y-0.5 pl-5">
              {testErrors.map((m, i) => <li key={i}>{m}</li>)}
            </ul>
          </Alert>
        )}
      </FormSection>
    </SettingsCard>
  )
}
