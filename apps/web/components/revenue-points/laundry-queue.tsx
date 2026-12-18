'use client'

import { useEffect, useState, useCallback } from 'react'
import { ArrowRight, CheckCircle2, RefreshCw, Shirt } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Money } from '@/components/ui/money'
import { Alert, EmptyState, SkeletonRows } from '@/components/ui/feedback'
import { formatDateTime } from '@/lib/format'

interface Ticket {
  id:            string
  status:        'received' | 'washing' | 'ready' | 'collected'
  customer_name: string | null
  weight_kg:     number | null
  entry_token:   string | null
  total_amount:  number
  sold_at:       string
}

const NEXT_STATUS: Record<Ticket['status'], Ticket['status'] | null> = {
  received:  'washing',
  washing:   'ready',
  ready:     'collected',
  collected: null,
}

// Ticket stages mapped onto the shared status tones.
const STATUS_KEY: Record<Ticket['status'], string> = {
  received:  'confirmed',
  washing:   'in_progress',
  ready:     'ready',
  collected: 'completed',
}

const STATUS_LABEL: Record<Ticket['status'], string> = {
  received:  'Received',
  washing:   'Washing',
  ready:     'Ready',
  collected: 'Collected',
}

const NEXT_LABEL: Record<Ticket['status'], string> = {
  received:  'Start wash',
  washing:   'Mark ready',
  ready:     'Mark collected',
  collected: '—',
}


export function LaundryQueue({ pointId }: { pointId: string }) {
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [loading, setLoading] = useState(true)
  const [advancingId, setAdvancingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const res = await fetch(`/api/revenue-points/${pointId}/open-tickets`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setTickets(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setLoading(false)
    }
  }, [pointId])

  useEffect(() => { load() }, [load])

  async function advance(t: Ticket) {
    const next = NEXT_STATUS[t.status]
    if (!next) return
    setAdvancingId(t.id); setError(null)
    try {
      const res = await fetch(`/api/revenue-points/sales/${t.id}/status`, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ status: next }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      if (next === 'collected') {
        setTickets((cur) => cur.filter((c) => c.id !== t.id))
      } else {
        setTickets((cur) => cur.map((c) => (c.id === t.id ? { ...c, status: next } : c)))
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setAdvancingId(null)
    }
  }

  return (
    <Card>
      <CardHeader
        actions={
          <Button variant="ghost" size="sm" className="max-md:h-11" leadingIcon={<RefreshCw />} loading={loading} onClick={load}>
            Refresh
          </Button>
        }
      >
        <CardTitle as="h2">Laundry tickets</CardTitle>
        <CardDescription>Paid loads that haven’t been collected yet.</CardDescription>
      </CardHeader>
      <CardContent flush>
        {error && <Alert tone="danger" className="mx-4 mb-3 sm:mx-5">{error}</Alert>}

        {loading && tickets.length === 0 && <SkeletonRows rows={2} columns={3} className="px-4 pb-4 sm:px-5" />}

        {!loading && !error && tickets.length === 0 && (
          <EmptyState size="sm" icon={<Shirt />} title="No open tickets" description="New paid laundry orders appear here." />
        )}

        {tickets.length > 0 && (
          <ul className="divide-y divide-border-muted border-t border-border-muted">
            {tickets.map((t) => {
              const next = NEXT_STATUS[t.status]
              const busy = advancingId === t.id
              return (
                <li key={t.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:px-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[15px] font-medium text-text-primary">{t.customer_name ?? 'Walk-in customer'}</p>
                      <StatusBadge status={STATUS_KEY[t.status]} label={STATUS_LABEL[t.status]} />
                    </div>
                    <p className="mt-0.5 text-[13px] text-text-tertiary">
                      {t.entry_token && <span className="ref-number mr-1.5 text-text-secondary">{t.entry_token}</span>}
                      <Money value={t.total_amount} />
                      {t.weight_kg != null && ` · ${Number(t.weight_kg).toFixed(1)} kg`}
                      {` · ${formatDateTime(t.sold_at)}`}
                    </p>
                  </div>
                  {next && (
                    <Button
                      size="sm"
                      variant={next === 'collected' ? 'secondary' : 'primary'}
                      className="max-md:h-11"
                      loading={busy}
                      trailingIcon={next === 'collected' ? <CheckCircle2 /> : <ArrowRight />}
                      onClick={() => advance(t)}
                    >
                      {NEXT_LABEL[t.status]}
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
