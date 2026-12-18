'use client'

import { useEffect, useState } from 'react'
import type { DomainState } from '@/lib/domains/records'
import { Badge } from '@/components/ui/badge'

const LABEL: Record<DomainState, { text: string; tone: 'success' | 'warning' | 'danger' }> = {
  connected: { text: 'Connected',      tone: 'success' },
  not_ready: { text: 'Almost there',   tone: 'warning' },
  no_dns:    { text: 'Not connected',  tone: 'danger' },
  elsewhere: { text: 'Not connected',  tone: 'danger' },
}

/** Live status badge for the custom domain on the Settings index. */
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
  return label
    ? <Badge tone={label.tone} dot>{label.text}</Badge>
    : <Badge dot>Checking…</Badge>
}
