'use client'

import { useEffect, useState } from 'react'
import type { DomainState } from '@/lib/domains/records'

const LABEL: Record<DomainState, { text: string; className: string }> = {
  connected: { text: 'Connected',      className: 'text-success' },
  not_ready: { text: 'Almost there',   className: 'text-warning' },
  no_dns:    { text: 'Not connected',  className: 'text-danger' },
  elsewhere: { text: 'Not connected',  className: 'text-danger' },
}

/** The Settings card's line for the custom domain, with its live status. */
export function DomainStatusLine({ domain }: { domain: string }) {
  const [state, setState] = useState<DomainState | null>(null)

  useEffect(() => {
    let alive = true
    fetch('/api/settings/domain', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (alive && d?.domain === domain) setState(d.state) })
      .catch(() => {})
    return () => { alive = false }
  }, [domain])

  const label = state ? LABEL[state] : null
  return (
    <span>
      <span className="font-mono text-text-primary">{domain}</span>
      {' · '}
      <span className={label ? `font-medium ${label.className}` : 'text-text-tertiary'}>
        {label ? label.text : 'Checking…'}
      </span>
    </span>
  )
}
