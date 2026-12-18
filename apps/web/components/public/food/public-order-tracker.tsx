'use client'

import { useEffect, useState } from 'react'
import { Check, CheckCircle2, Clock, ChefHat, Package, XCircle, MessageSquareText } from 'lucide-react'
import { formatMoney, formatDateTime } from '@/lib/format'

interface OrderItem { id: string; name_snapshot: string; quantity: number; subtotal_pesewas: number }
interface Order {
  id:               string
  order_ref:        string
  status:           string
  total_pesewas:    number
  payment_method:   string
  paid_at:          string | null
  customer_kind:    string
  table_label:      string | null
  placed_at:        string
  cancelled_reason: string | null
  notes:            string | null
  food_order_items: OrderItem[]
}

const STEPS = [
  { key: 'placed',    label: 'Order placed',  hint: 'The kitchen has your order.',          Icon: Clock        },
  { key: 'preparing', label: 'Being prepared', hint: 'Your food is being cooked.',           Icon: ChefHat      },
  { key: 'ready',     label: 'Ready',          hint: 'Collect it at the counter.',           Icon: Package      },
  { key: 'picked_up', label: 'Collected',      hint: 'Enjoy your meal.',                     Icon: CheckCircle2 },
] as const

const ghs = (pesewas: number) => formatMoney(pesewas)

const POLL_INTERVAL_MS = 4_000

export function PublicOrderTracker({ initial, slug, token }: {
  initial: Order
  slug:    string
  token:   string
}) {
  const [order, setOrder] = useState<Order>(initial)

  useEffect(() => {
    if (order.status === 'picked_up' || order.status === 'cancelled') return
    const id = setInterval(async () => {
      const res = await fetch(`/api/public/${slug}/food/orders/${order.id}?token=${encodeURIComponent(token)}`)
      if (!res.ok) return
      const next = await res.json() as Order
      setOrder(prev => ({ ...prev, ...next }))
    }, POLL_INTERVAL_MS)
    return () => clearInterval(id)
  }, [order.id, order.status, slug, token])

  const stepIndex = STEPS.findIndex(s => s.key === order.status)
  const cancelled = order.status === 'cancelled'
  // The menu's own words for how the order was placed: online orders are
  // "Order ahead"; at the property, takeaway is stored as the table label.
  const takeaway = order.table_label?.trim().toLowerCase() === 'takeaway'
  const channelLabel = order.customer_kind === 'walk_in'
    ? (takeaway ? 'Takeaway' : order.table_label ? `Dine in · Table ${order.table_label}` : 'Dine in')
    : 'Order ahead'
  const paymentLabel = order.payment_method === 'online'
    ? (order.paid_at ? 'Paid online' : 'Waiting for payment')
    : 'Pay when you collect'
  const current = STEPS[stepIndex]

  return (
    <div className="space-y-4">
      {/* Where the order is now, in one line */}
      <section aria-live="polite" className="rounded-[20px] bg-white p-5 ring-1 ring-bd-ink/[0.08] sm:p-6">
        <p className="text-[14px] font-medium text-bd-slate">
          Order <span className="ref-number font-mono font-semibold text-bd-ink">{order.order_ref}</span>
        </p>
        <h2 className="mt-1 font-display text-[24px] font-bold tracking-[-0.02em] text-bd-ink">
          {cancelled ? 'Order cancelled' : current ? current.label : 'Order received'}
        </h2>
        {!cancelled && current && <p className="mt-0.5 text-[15px] text-bd-slate">{current.hint}</p>}

        {cancelled ? (
          <div className="mt-5 flex items-start gap-3 rounded-2xl bg-[#FDECEC] p-4">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-bd-danger" aria-hidden="true" />
            <div>
              <p className="text-[15px] font-semibold text-bd-danger">The kitchen cancelled this order</p>
              {order.cancelled_reason && <p className="mt-0.5 text-[14px] text-bd-ink">{order.cancelled_reason}</p>}
            </div>
          </div>
        ) : (
          <ol className="mt-6" aria-label="Order progress">
            {STEPS.map((s, i) => {
              const done   = i < stepIndex
              const active = i === stepIndex
              const last   = i === STEPS.length - 1
              return (
                <li key={s.key} aria-current={active ? 'step' : undefined} className="relative flex gap-4 pb-6 last:pb-0">
                  {!last && (
                    <span aria-hidden="true" className={`absolute left-[17px] top-10 h-[calc(100%-2.75rem)] w-0.5 rounded-full ${done ? 'bg-prop' : 'bg-bd-ink/10'}`} />
                  )}
                  <span
                    className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                      active ? 'bg-prop text-prop-ink ring-4 ring-prop/20' : done ? 'bg-prop-soft text-prop-text' : 'bg-white text-bd-slate ring-1 ring-inset ring-bd-ink/15'
                    }`}
                  >
                    {done ? <Check className="h-4 w-4" aria-hidden="true" /> : <s.Icon className="h-4 w-4" aria-hidden="true" />}
                  </span>
                  <div className="pt-1.5">
                    <p className={`text-[15px] ${active ? 'font-semibold text-bd-ink' : done ? 'font-medium text-bd-ink' : 'text-bd-slate'}`}>
                      {s.label}
                      <span className="sr-only">{done ? ', done' : active ? ', now' : ', not yet'}</span>
                    </p>
                    {s.key === 'placed' && order.placed_at && (
                      <p className="text-[13px] text-bd-slate">{formatDateTime(order.placed_at)}</p>
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </section>

      <section className="rounded-[20px] bg-white p-5 ring-1 ring-bd-ink/[0.08] sm:p-6">
        <h2 className="font-display text-[18px] font-bold tracking-[-0.015em] text-bd-ink">Order details</h2>
        <ul className="mt-3 divide-y divide-bd-ink/[0.07]">
          {order.food_order_items.map(it => (
            <li key={it.id} className="flex items-baseline justify-between gap-4 py-2.5 text-[15px]">
              <span className="text-bd-ink">
                <span className="bd-num mr-2 text-bd-slate">{it.quantity} ×</span>{it.name_snapshot}
              </span>
              <span className="bd-num font-medium text-bd-ink">{ghs(it.subtotal_pesewas)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-1 flex items-baseline justify-between border-t border-bd-ink/10 pt-3">
          <span className="text-[16px] font-semibold text-bd-ink">Total</span>
          <span className="bd-num font-display text-[20px] font-bold text-bd-ink">{ghs(order.total_pesewas)}</span>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-bd-lilac-50 p-4 text-[14px]">
          <div>
            <dt className="text-bd-slate">How</dt>
            <dd className="font-medium text-bd-ink">{channelLabel}</dd>
          </div>
          <div>
            <dt className="text-bd-slate">Payment</dt>
            <dd className="font-medium text-bd-ink">{paymentLabel}</dd>
          </div>
        </dl>
        {order.notes && (
          <p className="mt-3 flex items-start gap-2.5 text-[14px] leading-relaxed text-bd-ink">
            <MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-bd-slate" aria-hidden="true" />
            <span><span className="text-bd-slate">Your note: </span>{order.notes}</span>
          </p>
        )}
      </section>

      <p className="text-center text-[13px] text-bd-slate">
        This page updates by itself. Bookmark it or use the link in your text message to come back.
      </p>
    </div>
  )
}
