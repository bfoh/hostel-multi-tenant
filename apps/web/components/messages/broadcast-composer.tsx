'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Send, Megaphone, Users, Building2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { RadioGroup, RadioCard } from '@/components/ui/radio'
import { Alert } from '@/components/ui/alert'
import { FormPage, FormSection, FormFooter } from '@/components/ui/form-layout'

interface Props {
  blocks:         string[]
  totalOccupants: number
}

export function BroadcastComposer({ blocks, totalOccupants }: Props) {
  const router = useRouter()
  const [scope, setScope]   = useState<'all' | string>('all')   // 'all' | block label
  const [title, setTitle]   = useState('')
  const [body, setBody]     = useState('')
  const [busy, setBusy]     = useState(false)
  const [error, setError]   = useState<string | null>(null)
  const [done, setDone]     = useState<{ conversation_id: string } | null>(null)

  async function send() {
    const text = body.trim()
    if (!text || busy) return
    setBusy(true); setError(null)
    try {
      const filter =
        scope === 'all'
          ? undefined
          : { block: scope, title: title.trim() || undefined }
      const res = await fetch('/api/messages/broadcasts', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ body: text, filter }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Broadcast failed')
        return
      }
      setDone({ conversation_id: data.conversation_id })
      router.refresh()
    } catch {
      setError('Network error')
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <FormPage>
        <Alert
          tone="success"
          title="Announcement sent"
          action={
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="secondary" size="sm">
                <Link href={`/messages/${done.conversation_id}`}>View thread</Link>
              </Button>
              <Button size="sm" onClick={() => { setDone(null); setBody(''); setTitle('') }}>
                Send another
              </Button>
            </div>
          }
        >
          Residents in this audience will see it in their Announcements channel.
        </Alert>
      </FormPage>
    )
  }

  const blockScope = scope !== 'all'

  return (
    <FormPage>
      <div className="flex flex-col gap-6">
        <FormSection title="Audience" description="Who receives this announcement.">
          <RadioGroup
            name="broadcast-scope"
            legend="Send to"
            hideLegend
            layout="cards"
            columns={2}
            value={scope}
            onValueChange={setScope}
          >
            <RadioCard
              value="all"
              icon={<Users />}
              label="All residents"
              description="Everyone with a portal account"
              meta={totalOccupants.toLocaleString('en-GB')}
            />
            {blocks.map((b) => (
              <RadioCard
                key={b}
                value={b}
                icon={<Building2 />}
                label={`Block ${b}`}
                description="Residents in this block only"
              />
            ))}
          </RadioGroup>
          {blockScope && (
            <Field
              label="Channel name"
              optional
              help={`Leave blank to use “Block ${scope} announcements”.`}
            >
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`Block ${scope} announcements`}
                maxLength={120}
              />
            </Field>
          )}
        </FormSection>

        <FormSection title="Message">
          <Field
            label="Announcement"
            hideLabel
            required
            help={<span className="flex justify-between gap-3"><span>Plain text. Residents get a notification.</span><span className="num">{body.length.toLocaleString('en-GB')} / 4,000</span></span>}
          >
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={6}
              autoGrow
              maxLength={4000}
              placeholder="e.g. Water will be off on Tuesday from 9 am to 1 pm. Please fill a bucket the night before."
            />
          </Field>
        </FormSection>

        {error && <Alert tone="danger" title="Couldn't send the announcement">{error}</Alert>}
      </div>

      <FormFooter
        start={
          <span className="inline-flex items-center gap-1.5">
            <Megaphone className="size-4 text-text-tertiary" aria-hidden="true" />
            {blockScope ? `To residents in Block ${scope}` : totalOccupants === 1 ? 'To 1 resident' : `To all ${totalOccupants.toLocaleString('en-GB')} residents`}
          </span>
        }
      >
        <Button asChild variant="secondary">
          <Link href="/messages">Cancel</Link>
        </Button>
        <Button onClick={send} loading={busy} disabled={!body.trim()} leadingIcon={<Send />}>
          Send announcement
        </Button>
      </FormFooter>
    </FormPage>
  )
}
