'use client'

import { useState, useEffect } from 'react'
import {
  Loader2, CheckCircle2, XCircle, Clock, RefreshCw, Trash2, ExternalLink, Info,
} from 'lucide-react'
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
    body: (d) => `${d} doesn't point anywhere yet. Add the DNS record below at the company you bought the domain from.`,
  },
  not_ready: {
    tone: 'wait',
    title: 'Almost there',
    body: (d) => `${d} reaches Beddilo, but it isn't active yet. This usually takes a few minutes to an hour after the DNS record is added. If it stays like this for a day, contact Beddilo support so we can finish setting it up.`,
  },
  elsewhere: {
    tone: 'bad',
    title: 'Not connected',
    body: (d) => `${d} is showing a different website. Change its DNS record to the one below.`,
  },
}

const TONE = {
  ok:   { box: 'border-success/30 bg-success/5',  text: 'text-success', Icon: CheckCircle2 },
  wait: { box: 'border-warning/30 bg-warning/5',  text: 'text-warning', Icon: Clock },
  bad:  { box: 'border-danger/30 bg-danger/5',    text: 'text-danger',  Icon: XCircle },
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
      setNotice('Domain saved. Add the DNS record below, then check the status.')
      checkStatus()
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  async function removeDomain() {
    if (!confirm('Remove this custom domain? Your Beddilo address keeps working.')) return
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
  const tone  = copy ? TONE[copy.tone] : null
  const record = savedDomain ? dnsRecordFor(savedDomain) : null
  const changed = domain.trim().toLowerCase() !== savedDomain

  return (
    <div className="space-y-6">
      {error  && <p className="rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">{error}</p>}
      {notice && <p className="rounded-lg border border-success/30 bg-success/5 px-4 py-3 text-sm text-success">{notice}</p>}

      {/* Always-on Beddilo address */}
      <div className="rounded-xl border border-border bg-surface p-5 space-y-2">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-text-primary">Your Beddilo address</p>
            <a
              href={`https://${defaultHost}/book`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 break-all font-mono text-sm text-brand hover:underline"
            >
              {defaultHost} <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          </div>
        </div>
        <p className="text-xs text-text-secondary">
          Always active, no setup needed. Guests who find you on the Beddilo marketplace book there,
          whether or not you add a custom domain.
        </p>
      </div>

      {/* Custom domain */}
      <div className="rounded-xl border border-border bg-surface p-5 space-y-4">
        <div>
          <p className="text-sm font-semibold text-text-primary">Custom domain <span className="font-normal text-text-tertiary">(optional)</span></p>
          <p className="mt-0.5 text-xs text-text-secondary">
            Use your own address, e.g. <span className="font-mono">book.{domainExample}</span>, for guests who come to you directly.
          </p>
        </div>

        <div className="flex gap-2">
          <input
            className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 py-2.5 text-sm font-mono text-text-primary placeholder-text-tertiary focus:border-brand focus:outline-none transition-colors"
            value={domain}
            onChange={e => setDomain(e.target.value)}
            placeholder={`book.${domainExample}`}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            inputMode="url"
          />
          <button
            onClick={save}
            disabled={saving || !domain.trim() || !changed}
            className="flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save'}
          </button>
          {savedDomain && (
            <button
              onClick={removeDomain}
              disabled={removing}
              className="flex items-center gap-1.5 rounded-lg border border-danger/30 bg-danger/5 px-3 py-2.5 text-sm text-danger hover:bg-danger/10 transition-colors disabled:opacity-50"
              title="Remove custom domain"
              aria-label="Remove custom domain"
            >
              {removing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            </button>
          )}
        </div>

        {/* Live status */}
        {savedDomain && (
          <div
            role="status"
            className={`rounded-lg border px-4 py-3 ${tone ? tone.box : 'border-border bg-surface-raised'}`}
          >
            <div className="flex items-start gap-2.5">
              {checking || !copy || !tone ? (
                <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-text-tertiary" />
              ) : (
                <tone.Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone.text}`} />
              )}
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-semibold ${!checking && tone ? tone.text : 'text-text-primary'}`}>
                  {checking || !copy ? `Checking ${savedDomain}…` : copy.title}
                </p>
                {!checking && copy && (
                  <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">{copy.body(savedDomain)}</p>
                )}
                {!checking && state === 'connected' && (
                  <a
                    href={`https://${savedDomain}/book`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
                  >
                    Open {savedDomain} <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <button
                onClick={checkStatus}
                disabled={checking}
                className="flex shrink-0 items-center gap-1 text-xs font-medium text-brand hover:underline disabled:opacity-50"
              >
                <RefreshCw className="h-3 w-3" /> Check again
              </button>
            </div>
          </div>
        )}
      </div>

      {/* DNS setup — until the domain works */}
      {savedDomain && record && state !== 'connected' && (
        <div className="rounded-xl border border-border bg-surface p-5 space-y-4">
          <div>
            <p className="text-sm font-semibold text-text-primary">DNS record to add</p>
            <p className="mt-0.5 text-xs text-text-secondary">
              Add this record where you manage {savedDomain} (for example GoDaddy, Namecheap or Cloudflare).
              Remove any other A or CNAME record with the same name. Changes usually take effect within an hour.
            </p>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-surface-raised">
                <tr>
                  {['Type', 'Name / Host', 'Value / Points to'].map(h => (
                    <th key={h} className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-text-tertiary">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="px-3 py-2.5 font-mono text-xs font-bold text-text-primary">{record.type}</td>
                  <td className="px-3 py-2.5 font-mono text-xs text-text-primary">{record.name}</td>
                  <td className="px-3 py-2.5 font-mono text-xs text-text-primary">{record.value}</td>
                </tr>
                {(status?.verification ?? []).map((v, i) => (
                  <tr key={i} className="border-t border-border">
                    <td className="px-3 py-2.5 font-mono text-xs font-bold text-text-primary">{v.type}</td>
                    <td className="px-3 py-2.5 font-mono text-xs text-text-primary break-all">{v.domain}</td>
                    <td className="px-3 py-2.5 font-mono text-xs text-text-primary break-all">{v.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-border bg-surface-raised px-3 py-2 text-xs text-text-secondary">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p>
              Using Cloudflare? Set the record to <span className="font-mono font-bold">DNS only</span> (grey cloud),
              not Proxied, so a security certificate can be issued for your domain.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
