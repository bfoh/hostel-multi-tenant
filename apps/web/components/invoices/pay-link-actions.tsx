'use client'

import { useState } from 'react'
import { Link2, Copy, Check, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { CheckboxField } from '@/components/ui/checkbox'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Alert } from '@/components/ui/feedback'
import { formatMoney } from '@/lib/format'

interface Props {
  bookingId:       string
  balance:         number       // pesewas
  occupantEmail:   string | null
  occupantPhone:   string | null
  paystackEnabled: boolean
  /** Full-width trigger (side panels, phone action bar) */
  block?:          boolean
}

export function InvoicePayLinkActions({
  bookingId,
  balance,
  occupantEmail,
  occupantPhone,
  paystackEnabled,
  block,
}: Props) {
  const [open, setOpen]       = useState(false)
  const [sendSms, setSendSms] = useState(!!occupantPhone)
  const [sendEmail, setSendEmail] = useState(!!occupantEmail)
  const [overrideEmail, setOverrideEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState<string | null>(null)
  const [result, setResult]   = useState<{ url: string; smsSent: boolean; emailSent: boolean } | null>(null)
  const [copied, setCopied]   = useState(false)

  if (!paystackEnabled || balance <= 0) return null

  async function generate() {
    setLoading(true); setError(null); setResult(null)
    try {
      const res = await fetch('/api/payments/paystack/pay-link', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          booking_id: bookingId,
          amount:     balance,
          email:      overrideEmail || undefined,
          send_sms:   sendSms,
          send_email: sendEmail,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Failed to create link')
      setResult({
        url:       data.authorization_url,
        smsSent:   !!data.sms_sent,
        emailSent: !!data.email_sent,
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setLoading(false)
    }
  }

  async function copy() {
    if (!result) return
    try {
      await navigator.clipboard.writeText(result.url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* clipboard unavailable */ }
  }

  function reset() {
    setOpen(false); setResult(null); setError(null); setOverrideEmail('')
  }

  const sentTo = [result?.smsSent && 'SMS sent', result?.emailSent && 'email sent'].filter(Boolean).join(' · ')

  return (
    <div className={block ? 'w-full print:hidden' : 'print:hidden'}>
      <Button block={block} leadingIcon={<Link2 />} onClick={() => setOpen(true)}>
        Send pay link
      </Button>

      <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : reset())}>
        <DialogContent
          size="sm"
          title="Send pay link"
          description={`The guest pays the ${formatMoney(balance)} balance by Mobile Money, card or bank transfer.`}
        >
          {!result ? (
            <div className="flex flex-col gap-4">
              <CheckboxField
                checked={sendSms}
                disabled={!occupantPhone}
                onCheckedChange={(v) => setSendSms(v === true)}
                label="Send by SMS"
                description={occupantPhone ? `To ${occupantPhone}` : 'No phone number on file'}
              />
              <CheckboxField
                checked={sendEmail}
                onCheckedChange={(v) => setSendEmail(v === true)}
                label="Send by email"
                description={occupantEmail && !overrideEmail ? `To ${occupantEmail}` : undefined}
              />
              {sendEmail && (
                <Field label={occupantEmail ? 'Send to a different email' : 'Recipient email'} optional={!!occupantEmail}>
                  <Input
                    type="email"
                    value={overrideEmail}
                    onChange={(e) => setOverrideEmail(e.target.value)}
                    placeholder="name@example.com"
                  />
                </Field>
              )}
              {error && <Alert tone="danger" title="Couldn’t create the link">{error}</Alert>}
              <DialogFooter>
                <Button variant="secondary" onClick={reset}>Cancel</Button>
                <Button onClick={generate} loading={loading}>
                  Create link
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <Alert tone="success" title="Pay link ready">
                {sentTo ? `${sentTo.charAt(0).toUpperCase()}${sentTo.slice(1)}.` : 'Copy the link and share it with the guest.'}
              </Alert>
              <div className="flex gap-2">
                <Input readOnly value={result.url} aria-label="Pay link" onFocus={(e) => e.currentTarget.select()} className="text-[13px]" />
                <Button variant="secondary" onClick={copy} leadingIcon={copied ? <Check /> : <Copy />}>
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              </div>
              <p className="text-[13px] text-text-tertiary">
                The payment is recorded on this invoice automatically. Refresh the page once the guest has paid.
              </p>
              <DialogFooter>
                <Button asChild variant="secondary" leadingIcon={<ExternalLink />}>
                  <a href={result.url} target="_blank" rel="noopener noreferrer">Open link</a>
                </Button>
                <Button onClick={reset}>Done</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
