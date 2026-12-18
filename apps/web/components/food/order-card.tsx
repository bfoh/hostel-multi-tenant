'use client'

import { useState } from 'react'
import { ArrowRight, MessageSquareText } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Textarea } from '@/components/ui/input'
import { toast } from '@/components/ui/toaster'
import { formatTime } from '@/lib/format'
import { cn } from '@/lib/utils'

interface OrderItem { id: string; name_snapshot: string; quantity: number; subtotal_pesewas: number }
interface Order {
  id:               string
  order_ref:        string
  status:           string
  total_pesewas:    number
  payment_method:   string
  paid_at:          string | null
  placed_at:        string
  created_at?:      string | null
  notes:            string | null
  customer_kind?:   'resident' | 'walk_in' | 'online' | null
  table_label?:     string | null
  occupant?:        { first_name: string; last_name: string; phone: string | null } | null
  food_order_items: OrderItem[]
}

const CHANNEL: Record<'walk_in' | 'online', string> = { walk_in: 'Walk-in', online: 'Online' }

const NEXT_STATUS: Record<string, string | null> = {
  placed:    'preparing',
  preparing: 'ready',
  ready:     'picked_up',
}

const ACTION_LABEL: Record<string, string> = {
  preparing: 'Start preparing',
  ready:     'Mark ready',
  picked_up: 'Mark picked up',
}

/** Older rows may only carry name/line totals; show whichever is present. */
const itemName = (it: OrderItem) => it.name_snapshot ?? (it as any).name ?? (it as any).item_name ?? 'Item'

export function OrderCard({ order, now }: { order: Order; now?: number | null }) {
  const [busy, setBusy] = useState<string | null>(null)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [reason, setReason] = useState('')

  const next = NEXT_STATUS[order.status]
  const occName = order.occupant
    ? `${order.occupant.first_name} ${order.occupant.last_name}`.trim()
    : null
  const placed = order.placed_at ?? order.created_at ?? null
  // Age is worked out from the time the order was placed. A placed time
  // ahead of this device's clock has no sensible age, so only the time shows.
  const diff = now && placed ? Math.floor((now - new Date(placed).getTime()) / 60000) : null
  const mins = diff !== null && diff >= -1 ? Math.max(0, diff) : null
  const late = mins !== null && order.status !== 'ready' && mins >= 20
  const age = mins === null ? null : mins < 1 ? 'Just now' : mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h ${mins % 60} min`

  async function move(to: string, why?: string) {
    setBusy(to)
    const res = await fetch(`/api/food-orders/${order.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: to, reason: why }),
    })
    setBusy(null)
    if (!res.ok) {
      const j = await res.json().catch(() => null) as any
      toast.error(`Couldn’t update ${order.order_ref}`, j?.error ?? 'Try again in a moment')
      return false
    }
    return true
  }

  async function cancel(e: React.FormEvent) {
    e.preventDefault()
    const ok = await move('cancelled', reason.trim() || 'cancelled by kitchen')
    if (ok) { setCancelOpen(false); setReason('') }
  }

  const payment = order.payment_method === 'online'
    ? (order.paid_at ? 'Paid online' : 'Online, not paid yet')
    : 'Cash on pickup'

  return (
    <article className="rounded-lg border border-border bg-surface shadow-xs">
      <div className="flex items-start justify-between gap-3 px-4 pt-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="ref-number text-[15px] font-semibold text-text-primary">{order.order_ref}</p>
            {order.customer_kind && order.customer_kind !== 'resident' && CHANNEL[order.customer_kind] && (
              <Badge tone="neutral" dot>
                {CHANNEL[order.customer_kind]}
                {order.customer_kind === 'walk_in' && order.table_label ? ` · ${order.table_label}` : ''}
              </Badge>
            )}
          </div>
          <p className="mt-0.5 truncate text-[13px] text-text-secondary">
            {occName ?? (order.table_label ? order.table_label : 'Walk-in customer')}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className={cn('num text-[15px] font-semibold', late ? 'text-warning' : 'text-text-primary')}>
            {age ?? (placed ? formatTime(placed) : '—')}
          </p>
          {age !== null && placed && <p className="text-[13px] text-text-tertiary">Placed {formatTime(placed)}</p>}
          {age === null && placed && <p className="text-[13px] text-text-tertiary">Time placed</p>}
        </div>
      </div>

      <ul className="mt-3 flex flex-col gap-1.5 border-t border-border-muted px-4 py-3">
        {(order.food_order_items ?? []).map(it => (
          <li key={it.id} className="flex items-baseline gap-2 text-[15px] leading-5">
            <span className="num w-7 shrink-0 font-semibold text-text-primary">{it.quantity}×</span>
            <span className="min-w-0 flex-1 text-text-primary">{itemName(it)}</span>
          </li>
        ))}
      </ul>

      {order.notes && (
        <div className="mx-4 mb-3 flex gap-2 rounded-md border border-warning-border bg-warning-subtle px-3 py-2 text-sm text-text-primary">
          <MessageSquareText className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <p><span className="sr-only">Note: </span>{order.notes}</p>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 border-t border-border-muted px-4 py-2.5 text-[13px]">
        <span className="text-text-secondary">{payment}</span>
        <Money value={order.total_pesewas} className="text-sm font-medium" />
      </div>

      <div className="flex items-center gap-2 px-3 pb-3">
        {next && (
          <Button size="lg" block className="flex-1" trailingIcon={<ArrowRight />} loading={busy === next} disabled={!!busy} onClick={() => move(next)}>
            {ACTION_LABEL[next]}
          </Button>
        )}
        {order.status !== 'picked_up' && order.status !== 'cancelled' && (
          <Button
            variant="secondary"
            size="lg"
            className={next ? 'shrink-0' : 'flex-1'}
            aria-label={`Cancel order ${order.order_ref}`}
            disabled={!!busy}
            onClick={() => setCancelOpen(true)}
          >
            Cancel order
          </Button>
        )}
      </div>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent title={`Cancel order ${order.order_ref}?`} description="The customer is told the order was cancelled." size="sm">
          <form onSubmit={cancel} className="flex flex-col gap-4">
            <Field label="Reason" optional help="Sent to the resident with the cancellation.">
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} placeholder="e.g. We’ve run out of chicken" autoFocus />
            </Field>
            <DialogFooter>
              <Button variant="secondary" onClick={() => setCancelOpen(false)}>Keep order</Button>
              <Button type="submit" variant="danger" loading={busy === 'cancelled'}>Cancel order</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </article>
  )
}
