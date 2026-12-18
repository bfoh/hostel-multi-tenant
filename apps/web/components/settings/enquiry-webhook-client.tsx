'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Copy, Eye, EyeOff, RefreshCw, Check } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { FormSection } from '@/components/ui/form-layout'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Button, IconButton } from '@/components/ui/button'
import { Alert } from '@/components/ui/feedback'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'
import { CopyField } from '@/components/settings/copy-field'
import { SettingsGuide, GuideSteps } from '@/components/settings/settings-guide'

interface Props {
  webhookUrl: string
  secret:     string
  websiteUrl: string | null
}

const FIELD_NAMES: [string, string | null][] = [
  ['full_name', 'name'],
  ['phone', 'phone_number'],
  ['email', null],
  ['preferred_move_in', 'move_in_date; format YYYY-MM-DD'],
  ['room_of_interest', 'room_type'],
  ['message', 'enquiry, notes'],
]

export function EnquiryWebhookClient({ webhookUrl, secret, websiteUrl }: Props) {
  const router = useRouter()
  const confirm = useConfirm()
  const [revealed, setRevealed] = useState(false)
  const [copied, setCopied]     = useState(false)
  const [rotating, setRotating] = useState(false)
  const [error, setError]       = useState<string | null>(null)

  async function copySecret() {
    try {
      await navigator.clipboard.writeText(secret)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Couldn’t copy', 'Show the secret and copy it by hand.')
    }
  }

  async function rotate() {
    if (!(await confirm({
      title: 'Make a new secret?',
      description: 'Forms using the current secret stop working until you paste the new one into them.',
      confirmLabel: 'Make a new secret',
      tone: 'danger',
    }))) return
    setRotating(true)
    setError(null)
    try {
      const res = await fetch('/api/settings/enquiry-webhook/rotate', { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? 'Rotation failed')
      router.refresh()
      setRevealed(true)
      toast.success('New secret made', 'Paste it into your form tool.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Rotation failed')
    } finally {
      setRotating(false)
    }
  }

  const masked = secret ? `${secret.slice(0, 4)}${'•'.repeat(24)}${secret.slice(-4)}` : ''
  const directUrl = webhookUrl.replace('/api/webhooks/enquiry/', '/api/public/').replace(/\/[^/]+$/, (m) => `${m}/enquiry`)

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardContent>
          <FormSection layout="split" title="Webhook address" description="Your form tool sends each enquiry here.">
            <Field label="Webhook URL" help="Send enquiries to this address with POST.">
              <CopyField value={webhookUrl} label="Copy URL" />
            </Field>
          </FormSection>
          <FormSection layout="split" title="Shared secret" description="Proves the enquiry came from your form, not a stranger.">
            <Field
              label="Secret"
              help={<>Send it in an <code className="font-mono">x-enquiry-secret</code> header, an <code className="font-mono">Authorization: Bearer</code> header, or a <code className="font-mono">?secret=</code> query string.</>}
            >
              <div className="flex items-center gap-2">
                <Input readOnly value={revealed ? secret : masked} className="font-mono text-[13px]" onFocus={(e) => e.currentTarget.select()} />
                <IconButton variant="secondary" label={revealed ? 'Hide secret' : 'Show secret'} icon={revealed ? <EyeOff /> : <Eye />} onClick={() => setRevealed((v) => !v)} />
                <IconButton variant="secondary" label={copied ? 'Copied' : 'Copy secret'} icon={copied ? <Check className="text-success" /> : <Copy />} onClick={copySecret} />
              </div>
            </Field>
            <div>
              <Button size="sm" variant="secondary" leadingIcon={<RefreshCw />} loading={rotating} onClick={rotate}>
                Make a new secret
              </Button>
            </div>
            {error && <Alert tone="danger">{error}</Alert>}
          </FormSection>
        </CardContent>
      </Card>

      <SettingsGuide title="Set it up in your form tool">
        <GuideSteps
          steps={[
            <>
              <p className="font-medium text-text-primary">Open your form tool&apos;s settings</p>
              <p>Most no-code builders (Readdy.ai, FormBold, Webflow, Framer) can forward submissions to a webhook. Look for Webhooks, Integrations or Notifications.</p>
            </>,
            <>
              <p className="font-medium text-text-primary">Add a new webhook</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                <li>Address: the webhook URL above</li>
                <li>Method: POST</li>
                <li>Content type: JSON or form-urlencoded (either is fine)</li>
                <li>Header: <code className="font-mono text-[13px]">x-enquiry-secret</code> set to the secret above. If the tool can&apos;t send headers, add <code className="font-mono text-[13px]">?secret=…</code> to the address.</li>
              </ul>
            </>,
            <>
              <p className="font-medium text-text-primary">Name your form fields</p>
              <p className="mb-2">Use these field names, or map your existing ones to them:</p>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-[13px]">
                {FIELD_NAMES.map(([n, alt]) => (
                  <div key={n} className="contents">
                    <dt className="font-mono text-text-primary">{n}</dt>
                    <dd className="text-text-secondary">{alt ? `also accepts ${alt}` : ''}</dd>
                  </div>
                ))}
              </dl>
            </>,
            <>
              <p className="font-medium text-text-primary">Test it</p>
              <p>
                Send a test enquiry through your live form. It should appear on the{' '}
                <Link href="/waiting-list?source=website" className="font-medium text-brand-text underline-offset-4 hover:underline">waiting list</Link>{' '}
                within a few seconds, and you&apos;ll get an email and SMS too.
              </p>
            </>,
          ]}
        />
      </SettingsGuide>

      {websiteUrl && (
        <SettingsGuide title="For hand-coded forms: send straight from the browser">
          <div className="flex flex-col gap-3">
            <p>
              If you wrote the form yourself and would rather send enquiries straight from the visitor&apos;s browser (no secret), use this address instead.
              It only accepts requests from your saved website ({websiteUrl}).
            </p>
            <CopyField value={`POST ${directUrl}`} label="Copy" />
            <p className="text-[13px] text-text-secondary">
              A ready-to-paste snippet is in <code className="font-mono">docs/external-enquiry-snippet.md</code>.
            </p>
          </div>
        </SettingsGuide>
      )}
    </div>
  )
}
