'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

interface Props {
  tenantId:     string
  initialCount: number
  /** When true, render as a small dot overlay (for the collapsed sidebar). */
  compact?:     boolean
}

/**
 * Live count of pending bank-draft submissions for the current tenant.
 * Renders nothing when the count is zero. Updates over Supabase realtime
 * on any booking_payments change for this tenant — the count is re-queried
 * via a cheap HEAD count rather than diffed from event payloads, so it
 * remains correct under multi-admin races.
 *
 * The component always mounts (regardless of count) so the subscription
 * stays alive when the sidebar is collapsed; it just returns null when
 * there's nothing to show.
 */
export function SidebarDraftBadge({ tenantId, initialCount, compact = false }: Props) {
  const [count, setCount] = useState(initialCount)
  const supabaseRef = useRef(createClient())

  useEffect(() => {
    const sb = supabaseRef.current

    async function refresh() {
      const { count: c, error } = await sb
        .from('booking_payments')
        .select('id', { head: true, count: 'exact' })
        .eq('tenant_id', tenantId)
        .eq('method', 'bank_draft' as any)
        .eq('status', 'pending')
      // On error, keep the previous count rather than showing zero —
      // a stale badge is less misleading than a disappearing one.
      if (!error) setCount(c ?? 0)
    }

    const channel = sb
      .channel(`tenant-drafts-badge-${tenantId}`)
      .on('postgres_changes', {
        event:  '*',
        schema: 'public',
        table:  'booking_payments',
        filter: `tenant_id=eq.${tenantId}`,
      }, () => { refresh() })
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn('[draft-badge] realtime channel', status, '— count may be stale')
        }
      })

    return () => { sb.removeChannel(channel) }
  }, [tenantId])

  if (count === 0) return null

  if (compact) {
    return (
      <span
        role="img"
        aria-label={`${count} pending bank drafts`}
        className="absolute right-2 top-1.5 size-2 rounded-full bg-danger ring-2 ring-black"
      />
    )
  }

  return (
    <span
      aria-label={`${count} pending bank drafts`}
      className="num ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1.5 text-xs font-semibold leading-none text-white"
    >
      {count}
    </span>
  )
}
