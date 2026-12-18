'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Send, Mail, MessageSquare, Bell } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { RadioGroup, RadioCard } from '@/components/ui/radio'
import { Checkbox } from '@/components/ui/checkbox'
import { Alert } from '@/components/ui/alert'
import { FormSection } from '@/components/ui/form-layout'

const TARGETS = [
  { value: 'all',             label: 'All active residents',     desc: 'Pending, confirmed and checked in' },
  { value: 'checked_in',      label: 'Checked in now',           desc: 'Only residents staying now' },
  { value: 'confirmed',       label: 'Confirmed and checked in', desc: 'Upcoming and current residents' },
  { value: 'overdue_balance', label: 'Overdue balance',          desc: 'Checked in with an unpaid balance' },
]

const CHANNELS = [
  { value: 'sms',   label: 'SMS',   icon: MessageSquare },
  { value: 'email', label: 'Email', icon: Mail },
  { value: 'push',  label: 'Push',  icon: Bell },
]

export function BroadcastForm({ hasSms, hasEmail, hasPush }: {
  hasSms: boolean
  hasEmail: boolean
  hasPush: boolean
}) {
  const router = useRouter()
  const [target,   setTarget]   = useState('all')
  const [channels, setChannels] = useState<string[]>(['sms'])
  const [subject,  setSubject]  = useState('')
  const [message,  setMessage]  = useState('')
  const [sending,  setSending]  = useState(false)
  const [result,   setResult]   = useState<{
    recipients: number
    results: { sms: number; email: number; push: number; errors: string[] }
  } | null>(null)
  const [error,    setError]    = useState<string | null>(null)

  function toggleChannel(ch: string) {
    setChannels((prev) =>
      prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch]
    )
  }

  async function send() {
    if (!message.trim()) { setError('Message is required'); return }
    if (channels.length === 0) { setError('Select at least one channel'); return }
    setSending(true)
    setError(null)
    setResult(null)
    try {
      const res = await fetch('/api/communications/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target, channels, subject, message }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Broadcast failed')
      setResult({ recipients: data.recipients, results: data.results })
      setMessage('')
      setSubject('')
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setSending(false)
    }
  }

  const channelEnabled = { sms: hasSms, email: hasEmail, push: hasPush }

  const smsPages = Math.max(1, Math.ceil(message.length / 160))

  return (
    <FormSection
      title="New broadcast"
      description="Choose who gets it and how, then write your message."
      className="max-w-form"
      footer={
        <Button onClick={send} loading={sending} disabled={channels.length === 0} leadingIcon={<Send />}>
          Send broadcast
        </Button>
      }
    >
      <RadioGroup
        name="broadcast-target"
        legend="Recipients"
        layout="cards"
        columns={2}
        value={target}
        onValueChange={setTarget}
      >
        {TARGETS.map((t) => (
          <RadioCard key={t.value} value={t.value} label={t.label} description={t.desc} />
        ))}
      </RadioGroup>

      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-1 text-sm font-medium text-text-primary">Channels</legend>
        {!hasSms && !hasEmail && !hasPush && (
          <Alert tone="info" className="mb-1">
            No sending channel is connected for this property yet, so broadcasts can&apos;t be delivered. Contact Beddilo support to connect SMS or email.
          </Alert>
        )}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {CHANNELS.map(({ value, label, icon: Icon }) => {
            const enabled = channelEnabled[value as keyof typeof channelEnabled]
            const active  = channels.includes(value)
            const id = `channel-${value}`
            return (
              <label
                key={value}
                htmlFor={id}
                className={cn(
                  'flex min-h-14 items-start gap-3 rounded-lg border border-border-strong bg-surface p-3.5 transition-colors duration-fast',
                  enabled ? 'cursor-pointer hover:border-border-input' : 'cursor-not-allowed bg-surface-sunken/60',
                  enabled && active && 'border-brand bg-brand-subtle/60 ring-1 ring-brand',
                )}
              >
                <Checkbox
                  id={id}
                  checked={enabled && active}
                  disabled={!enabled}
                  onCheckedChange={() => enabled && toggleChannel(value)}
                  className="mt-0.5"
                />
                <Icon className={cn('mt-px size-5 shrink-0', enabled ? 'text-text-secondary' : 'text-text-tertiary')} aria-hidden="true" />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className={cn('text-sm font-medium', enabled ? 'text-text-primary' : 'text-text-secondary')}>{label}</span>
                  <span className="text-[13px] leading-[18px] text-text-tertiary">
                    {enabled ? CHANNEL_HINT[value] : 'Not set up for this property yet'}
                  </span>
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      {channels.includes('email') && (
        <Field label="Email subject" optional>
          <Input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g. Water off on Saturday morning"
          />
        </Field>
      )}

      <Field
        label="Message"
        required
        help={channels.includes('sms') ? (
          <span className="num">{message.length} characters · {smsPages} SMS {smsPages === 1 ? 'page' : 'pages'} per person</span>
        ) : undefined}
      >
        <Textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Write your message"
          rows={4}
          autoGrow
        />
      </Field>

      {error && <Alert tone="danger" title="Couldn't send">{error}</Alert>}

      {result && (() => {
        const { sms, email, push, errors } = result.results
        const delivered = (sms || 0) + (email || 0) + (push || 0)
        const hasErrors = (errors?.length ?? 0) > 0
        const tone = delivered === 0 ? 'danger' : hasErrors ? 'warning' : 'success'
        const parts = [
          sms   > 0 ? `${sms} by SMS` : null,
          email > 0 ? `${email} by email` : null,
          push  > 0 ? `${push} by push` : null,
        ].filter(Boolean).join(' · ')
        return (
          <Alert
            tone={tone}
            title={`Reached ${result.recipients} recipient${result.recipients !== 1 ? 's' : ''}`}
          >
            {parts && <p>{parts}</p>}
            {hasErrors && (
              <ul className="mt-1 list-inside list-disc">
                {errors.map((e, i) => <li key={i}>{e}</li>)}
              </ul>
            )}
          </Alert>
        )
      })()}
    </FormSection>
  )
}

const CHANNEL_HINT: Record<string, string> = {
  sms:   'Text message to their phone',
  email: 'To their email address',
  push:  'Notification in the app',
}
