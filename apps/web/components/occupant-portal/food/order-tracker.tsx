'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Clock, Loader2, MapPin, XCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { StatusBadge } from '@/components/ui/badge'
import { Money } from '@/components/ui/money'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'

interface OrderItem { id: string; name_snapshot: string; quantity: number; subtotal_pesewas: number }
interface Order {
  id:               string
  order_ref:        string
  status:           string
  total_pesewas:    number
  payment_method:   string
  paid_at:          string | null
  placed_at:        string
  preparing_at:     string | null
  ready_at:         string | null
  picked_up_at:     string | null
  cancelled_at:     string | null
  cancelled_reason: string | null
  notes:            string | null
  food_order_items: OrderItem[]
}

const STEPS = [
  { key: 'placed',    label: 'Placed',    at: 'placed_at'    },
  { key: 'preparing', label: 'Preparing', at: 'preparing_at' },
  { key: 'ready',     label: 'Ready',     at: 'ready_at'     },
  { key: 'picked_up', label: 'Collected', at: 'picked_up_at' },
] as const

/** One line telling the resident what happens next. */
const NEXT: Record<string, string> = {
  placed:    'The kitchen has your order and will start on it shortly.',
  preparing: 'Your food is being made. We’ll show it here when it’s ready.',
  ready:     'Ready for pickup. Head to the kitchen counter.',
  picked_up: 'Collected. Enjoy your meal.',
}

export function OrderTracker({ initial }: { initial: Order; color?: string }) {
  const router = useRouter()
  const confirm = useConfirm()
  const [order, setOrder] = useState<Order>(initial)
  const [busy,  setBusy]  = useState(false)

  useEffect(() => {
    const sb = createClient()
    const ch = sb.channel(`food-order:${order.id}`)
      .on('postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'food_orders', filter: `id=eq.${order.id}` },
          (payload) => {
            const next = payload.new as unknown as Order
            setOrder(prev => ({ ...prev, ...next }))
          })
      .subscribe()
    return () => { sb.removeChannel(ch) }
  }, [order.id])

  const stepIndex = STEPS.findIndex(s => s.key === order.status)
  const cancelled = order.status === 'cancelled'
  const paymentLine = order.payment_method === 'online'
    ? (order.paid_at ? 'Paid online' : 'Not paid · waiting for the online payment')
    : (order.paid_at ? 'Paid' : 'Not paid · pay when you collect')

  async function cancel() {
    const ok = await confirm({
      title: 'Cancel this order?',
      description: 'The kitchen hasn’t started it yet, so nothing is lost.',
      confirmLabel: 'Cancel order',
      cancelLabel: 'Keep order',
      tone: 'danger',
    })
    if (!ok) return
    setBusy(true)
    const res = await fetch(`/api/occupant/food-orders/${order.id}`, { method: 'DELETE' })
    setBusy(false)
    if (res.ok) router.refresh()
    else toast.error('Couldn’t cancel the order', 'It may already be in the kitchen. Ask at the counter.')
  }

  return (
    <div className="space-y-4">
      {/* Back from Paystack before the payment is confirmed. */}
      {!cancelled && order.payment_method === 'online' && !order.paid_at && (
        <div role="status" className="flex items-start gap-3 rounded-xl border border-warning-border bg-warning-subtle px-4 py-3">
          <Clock className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
          <div className="min-w-0 text-[13px] leading-[18px]">
            <p className="font-semibold text-text-primary">Payment pending</p>
            <p className="mt-0.5 text-text-secondary [text-wrap:pretty]">
              If you’ve just paid, this updates on its own within a minute. The kitchen starts once it’s confirmed.
            </p>
          </div>
        </div>
      )}

      {/* ── Status ──────────────────────────────────────────────── */}
      <section aria-label="Order status" className="rounded-xl border border-border bg-surface">
        {/* Badge and total share the top line; the next-step sentence runs full width. */}
        <div className="px-4 pt-4">
          <div className="flex items-start justify-between gap-3">
            <StatusBadge status={order.status} size="md" label={STEPS.find(st => st.key === order.status)?.label} />
            <div className="shrink-0 text-right">
              <p className="text-[17px] font-semibold leading-6 text-text-primary"><Money value={order.total_pesewas} /></p>
              <p className="mt-0.5 text-[13px] text-text-tertiary">{paymentLine}</p>
            </div>
          </div>
          <p className="mt-2 text-[15px] leading-[22px] text-text-primary [text-wrap:pretty]" aria-live="polite">
            {cancelled ? 'This order was cancelled.' : NEXT[order.status] ?? ''}
          </p>
        </div>

        {cancelled ? (
          <div className="mx-4 mb-4 mt-4 flex items-start gap-3 rounded-lg bg-danger-subtle px-3 py-3">
            <XCircle className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden="true" />
            <div className="min-w-0 text-[13px]">
              <p className="font-semibold text-text-primary">
                Cancelled{order.cancelled_at ? ` at ${formatTime(order.cancelled_at)}` : ''}
              </p>
              {order.cancelled_reason && <p className="mt-0.5 text-text-secondary">{order.cancelled_reason}</p>}
            </div>
          </div>
        ) : (
          <ol className="grid grid-cols-4 px-2 pb-4 pt-5" aria-label="Progress">
            {STEPS.map((s, i) => {
              const reached = i <= stepIndex
              const current = i === stepIndex
              const done = i < stepIndex || (current && s.key === 'picked_up')
              const at = order[s.at]
              return (
                <li key={s.key} className="relative flex flex-col items-center gap-1.5 text-center" aria-current={current ? 'step' : undefined}>
                  {i > 0 && (
                    <span aria-hidden="true" className={cn('absolute right-1/2 top-[11px] h-0.5 w-full', reached ? 'bg-prop' : 'bg-border')} />
                  )}
                  <span
                    className={cn(
                      'relative z-[1] flex size-6 items-center justify-center rounded-full border-2',
                      reached ? 'border-prop bg-prop text-prop-ink' : 'border-border-strong bg-surface',
                      current && !done && 'ring-4 ring-prop/15',
                    )}
                  >
                    {done ? <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> : reached ? <span className="size-2 rounded-full bg-prop-ink" /> : null}
                  </span>
                  <span className={cn('text-[13px] leading-4', reached ? 'font-medium text-text-primary' : 'text-text-tertiary')}>{s.label}</span>
                  <span className="num text-xs leading-4 text-text-tertiary">{at ? formatTime(at) : '\u00a0'}</span>
                </li>
              )
            })}
          </ol>
        )}

        {/* Where to collect. No pickup place or prep time is stored per
            property yet, so this stays general rather than guessing. */}
        {(order.status === 'placed' || order.status === 'preparing') && (
          <p className="flex items-start gap-2.5 border-t border-border-muted px-4 py-3 text-[13px] leading-[18px] text-text-secondary">
            <MapPin className="mt-px size-4 shrink-0 text-text-tertiary" aria-hidden="true" />
            <span className="[text-wrap:pretty]">Collect from the kitchen when this shows Ready.</span>
          </p>
        )}
      </section>

      {/* ── Items ───────────────────────────────────────────────── */}
      <section aria-labelledby="order-items-h" className="overflow-hidden rounded-xl border border-border bg-surface">
        <h2 id="order-items-h" className="px-4 pb-1 pt-4 font-sans text-[13px] font-semibold text-text-secondary">Items</h2>
        <ul role="list" className="divide-y divide-border-muted px-4">
          {order.food_order_items.map(it => (
            <li key={it.id} className="flex items-baseline gap-3 py-2.5">
              <span className="num w-7 shrink-0 text-[15px] font-semibold text-text-secondary">{it.quantity}×</span>
              <span className="min-w-0 flex-1 text-[15px] text-text-primary">{it.name_snapshot}</span>
              <span className="shrink-0 text-[15px] text-text-primary"><Money value={it.subtotal_pesewas} /></span>
            </li>
          ))}
        </ul>
        {order.notes && (
          <p className="mx-4 mb-3 mt-1 rounded-md bg-surface-raised px-3 py-2 text-[13px] text-text-secondary">
            <span className="font-medium text-text-primary">Your note: </span>{order.notes}
          </p>
        )}
        <div className="flex items-baseline justify-between border-t border-border bg-surface-raised px-4 py-3">
          <span className="text-[15px] font-semibold text-text-primary">Total</span>
          <span className="text-[15px] font-semibold text-text-primary"><Money value={order.total_pesewas} /></span>
        </div>
      </section>

      {order.status === 'placed' && (
        <button
          type="button"
          onClick={cancel}
          disabled={busy}
          aria-busy={busy || undefined}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-danger-border bg-surface px-6 text-[15px] font-semibold text-danger transition-colors duration-fast hover:border-danger hover:bg-danger-subtle disabled:opacity-60 sm:w-auto"
        >
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          Cancel order
        </button>
      )}
    </div>
  )
}
