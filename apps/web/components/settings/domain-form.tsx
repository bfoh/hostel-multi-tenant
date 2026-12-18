'use client'

import { useState, useEffect } from 'react'
import { Loader2, CheckCircle2, RefreshCw, Trash2, ExternalLink, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Alert } from '@/components/ui/feedback'
import { FormSection } from '@/components/ui/form-layout'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { SettingsCard } from './settings-card'
import { dnsRecordFor, type DomainState } from '@/lib/domains/records'

interface Props {
  initialDomain: string | null
  /** The property's always-on Beddilo address, e.g. adepa.hostels.gh-hostels.com */
  defaultHost:   string
  isHotel?:      boolean
}

interface StatusResponse {
  domain: string | null
  state: DomainState | null
  verification?: Array<{ type: string; domain: string; value: string; reason: string }>
}

const STATE_COPY: Record<DomainState, { tone: 'ok' | 'wait' | 'bad'; title: string; body: (d: string) => string }> = {
  connected: {
    tone: 'ok',
    title: 'Connected',
    body: (d) => `Guests can open your booking page at ${d}.`,
  },
  no_dns: {
    tone: 'bad',
    title: 'Not connected',
    body: (d) => `${d} doesn't point anywhere yet. Add the record below at the company you bought the domain from.`,
  },
  not_ready: {
    tone: 'wait',
    title: 'Almost there',
    body: (d) => `${d} reaches Beddilo, but it isn't active yet. This usually takes a few minutes to an hour after the record is added. If it stays like this for a day, contact Beddilo support so we can finish setting it up.`,
  },
  elsewhere: {
    tone: 'bad',
    title: 'Not connected',
    body: (d) => `${d} is showing a different website. Change its record to the one below.`,
  },
}

export function DomainForm({ initialDomain, defaultHost, isHotel }: Props) {
  const domainExample = isHotel ? 'yourhotel.com' : 'yourhostel.com'
  const [savedDomain, setSavedDomain] = useState(initialDomain ?? '')
  const [domain,      setDomain]      = useState(initialDomain ?? '')
  const [saving,      setSaving]      = useState(false)
  const [removing,    setRemoving]    = useState(false)
  const [error,       setError]       = useState('')
  const [notice,      setNotice]      = useState('')
  const [checking,    setChecking]    = useState(false)
  const [status,      setStatus]      = useState<StatusResponse | null>(null)
  const confirm = useConfirm()

  useEffect(() => {
    if (initialDomain) checkStatus()
  }, [])  // eslint-disable-line react-hooks/exhaustive-deps

  async function checkStatus() {
    setChecking(true)
    try {
      const res = await fetch('/api/settings/domain', { cache: 'no-store' })
      if (res.ok) setStatus(await res.json())
    } finally {
      setChecking(false)
    }
  }

  async function save() {
    const value = domain.trim().toLowerCase()
    if (!value) return
    setSaving(true); setError(''); setNotice('')
    try {
      const res  = await fetch('/api/settings/domain', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ custom_domain: value }),
      })
      const data = await res.json()
      if (!res.ok) {
        const msg = typeof data.error === 'string' ? data.error : data.error?.custom_domain?.[0]
        throw new Error(msg ?? 'Failed to save')
      }
      setSavedDomain(value)
      setNotice('Domain saved. Add the record below, then check the status.')
      checkStatus()
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  async function removeDomain() {
    if (!(await confirm({
      title: 'Remove this custom domain?',
      description: 'Your Beddilo address keeps working.',
      confirmLabel: 'Remove domain',
      tone: 'danger',
    }))) return
    setRemoving(true); setError(''); setNotice('')
    try {
      const res = await fetch('/api/settings/domain', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ custom_domain: null }),
      })
      if (!res.ok) throw new Error('Failed to remove domain')
      setDomain(''); setSavedDomain(''); setStatus(null)
      setNotice(`Custom domain removed. Your booking page stays at ${defaultHost}.`)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setRemoving(false)
    }
  }

  const state = status?.domain === savedDomain ? status.state : null
  const copy  = state ? STATE_COPY[state] : null
  const record = savedDomain ? dnsRecordFor(savedDomain) : null
  const changed = domain.trim().toLowerCase() !== savedDomain

  const alertTone = copy ? ({ ok: 'success', wait: 'warning', bad: 'danger' } as const)[copy.tone] : 'neutral'

  return (
    <div className="flex flex-col gap-6">
      {error  && <Alert tone="danger">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <SettingsCard>
        <FormSection layout="split" title="Beddilo address" description="Always on, no setup needed.">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
            <div className="min-w-0">
              <a
                href={`https://${defaultHost}/book`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 break-all font-mono text-[13px] font-medium text-brand-text underline-offset-4 hover:underline"
              >
                {defaultHost} <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
              </a>
              <p className="mt-1 text-[13px] text-text-secondary">
                Guests who find you on the Beddilo marketplace book here, whether or not you add a custom domain.
              </p>
            </div>
          </div>
        </FormSection>

        <FormSection
          layout="split"
          title="Custom domain"
          description={<>Optional. Use your own address, such as <span className="font-mono">book.{domainExample}</span>, for guests who come to you directly.</>}
        >
          <Field label="Domain">
            <div className="flex gap-2">
              <Input
                className="font-mono text-[13px]"
                value={domain}
                onChange={e => setDomain(e.target.value)}
                placeholder={`book.${domainExample}`}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                inputMode="url"
              />
              <Button type="button" onClick={save} loading={saving} disabled={!domain.trim() || !changed}>
                Save
              </Button>
            </div>
          </Field>

          {savedDomain && (
            <Alert
              tone={checking ? 'neutral' : alertTone}
              icon={checking || !copy ? <Loader2 className="animate-spin" /> : undefined}
              title={checking || !copy ? `Checking ${savedDomain}…` : copy.title}
              action={
                <Button type="button" variant="ghost" size="sm" leadingIcon={<RefreshCw />} onClick={checkStatus} disabled={checking}>
                  Check again
                </Button>
              }
            >
              {!checking && copy && <span className="block">{copy.body(savedDomain)}</span>}
              {!checking && state === 'connected' && (
                <a
                  href={`https://${savedDomain}/book`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1 font-medium text-brand-text underline-offset-4 hover:underline"
                >
                  Open {savedDomain} <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              )}
            </Alert>
          )}

          {savedDomain && (
            <div>
              <Button type="button" variant="danger-ghost" size="sm" leadingIcon={<Trash2 />} loading={removing} onClick={removeDomain}>
                Remove custom domain
              </Button>
            </div>
          )}
        </FormSection>

        {savedDomain && record && state !== 'connected' && (
          <FormSection
            layout="split"
            title="Setting to add"
            description={`Add this record at the company where you bought ${savedDomain}, for example GoDaddy, Namecheap or Cloudflare, and remove any other record with the same name. It usually works within an hour.`}
          >
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-surface-raised">
                  <tr>
                    {['Type', 'Name or host', 'Value or points to'].map(h => (
                      <th key={h} scope="col" className="px-3 py-2 text-left text-xs font-medium text-text-secondary">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-3 py-2.5 font-mono text-[13px] font-semibold text-text-primary">{record.type}</td>
                    <td className="px-3 py-2.5 font-mono text-[13px] text-text-primary">{record.name}</td>
                    <td className="px-3 py-2.5 font-mono text-[13px] text-text-primary">{record.value}</td>
                  </tr>
                  {(status?.verification ?? []).map((v, i) => (
                    <tr key={i} className="border-t border-border-muted">
                      <td className="px-3 py-2.5 font-mono text-[13px] font-semibold text-text-primary">{v.type}</td>
                      <td className="break-all px-3 py-2.5 font-mono text-[13px] text-text-primary">{v.domain}</td>
                      <td className="break-all px-3 py-2.5 font-mono text-[13px] text-text-primary">{v.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Alert tone="neutral" icon={<Info />}>
              Using Cloudflare? Set the record to <span className="font-mono font-semibold">DNS only</span> (grey cloud), not Proxied, so a security certificate can be issued for your domain.
            </Alert>
          </FormSection>
        )}
      </SettingsCard>
    </div>
  )
}
