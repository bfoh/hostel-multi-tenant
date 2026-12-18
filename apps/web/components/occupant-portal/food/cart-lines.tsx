'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { Money } from '@/components/ui/money'
import { toast } from '@/components/ui/toaster'
import { cn } from '@/lib/utils'
import { createCartSync, setCartQty } from '@/lib/food/cart-sync'

export interface CartLineView {
  menu_item_id:  string
  quantity:      number
  name:          string
  photo_url:     string | null
  price_pesewas: number
  available:     boolean
}

/**
 * The cart's items, editable: a −/+ stepper and Remove on each line.
 * Saves through the same request the menu's stepper uses (POST the whole
 * cart to /api/occupant/food/cart), then refreshes the page so the total
 * and the payment button stay in step with the server.
 */
export function CartLines({ lines: initial }: { lines: CartLineView[] }) {
  const router = useRouter()
  const [lines, setLines] = useState(initial)
  const [pending, setPending] = useState(0)
  const busy = pending > 0
  // Applies each tap to the newest cart and saves one request at a time, so
  // a quick double-tap keeps both changes. A failed save puts back the last
  // saved cart.
  const [sync] = useState(() => createCartSync<CartLineView>({
    initial,
    onShow: setLines,
    save:   async (next) => {
      const res = await fetch('/api/occupant/food/cart', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ items: next.map(l => ({ menu_item_id: l.menu_item_id, quantity: l.quantity })) }),
      })
      return res.ok
    },
  }))

  const setQty = async (id: string, qty: number) => {
    if (qty > 10) return
    setPending(n => n + 1)
    try {
      await sync.change(c => setCartQty(c, id, qty))
      router.refresh()
    } catch {
      toast.error('Couldn’t update your order', 'Check your connection and try again.')
    } finally {
      setPending(n => n - 1)
    }
  }

  const total = lines.filter(l => l.available).reduce((s, l) => s + l.price_pesewas * l.quantity, 0)
  const count = lines.filter(l => l.available).reduce((n, l) => n + l.quantity, 0)
  const stepBtn = 'flex size-11 items-center justify-center rounded-full text-prop-text transition-colors duration-fast hover:bg-prop-soft disabled:opacity-40'

  return (
    <section aria-labelledby="items-h" aria-busy={busy || undefined} className="overflow-hidden rounded-xl border border-border bg-surface">
      <h2 id="items-h" className="sr-only">Items</h2>
      <ul role="list" className="divide-y divide-border-muted">
        {lines.map(l => (
          <li key={l.menu_item_id} className="flex items-center gap-3 px-4 py-3">
            {l.photo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={l.photo_url} alt="" className={cn('size-12 shrink-0 rounded-md border border-border-muted object-cover', !l.available && 'opacity-50 grayscale')} />
            )}
            <div className="min-w-0 flex-1">
              <p className={cn('text-[15px] font-medium leading-5', l.available ? 'text-text-primary' : 'text-text-tertiary line-through')}>{l.name}</p>
              {l.available ? (
                <p className="mt-0.5 text-[13px] leading-[18px] text-text-tertiary">
                  <Money value={l.price_pesewas} /> each · <span className="font-medium text-text-primary"><Money value={l.price_pesewas * l.quantity} /></span>
                </p>
              ) : (
                <p className="mt-0.5 text-[13px] font-medium text-danger">No longer available, it won’t be ordered</p>
              )}
            </div>
            {l.available ? (
              <div role="group" aria-label={`${l.name} quantity`} className="inline-flex shrink-0 items-center rounded-full border border-[rgb(var(--prop))] bg-prop-soft">
                <button
                  type="button"
                  onClick={() => setQty(l.menu_item_id, l.quantity - 1)}
                  aria-label={l.quantity === 1 ? `Remove ${l.name}` : `One fewer ${l.name}`}
                  className={stepBtn}
                >
                  {l.quantity === 1 ? <Trash2 className="size-4" aria-hidden="true" /> : <Minus className="size-4" aria-hidden="true" />}
                </button>
                <span aria-live="polite" className="num min-w-6 text-center text-[15px] font-semibold text-text-primary">{l.quantity}</span>
                <button
                  type="button"
                  onClick={() => setQty(l.menu_item_id, l.quantity + 1)}
                  disabled={l.quantity >= 10}
                  aria-label={`One more ${l.name}`}
                  className={stepBtn}
                >
                  <Plus className="size-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setQty(l.menu_item_id, 0)}
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-text-secondary transition-colors duration-fast hover:bg-surface-raised hover:text-danger disabled:opacity-60"
              >
                <Trash2 className="size-4" aria-hidden="true" /> Remove
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="flex items-baseline justify-between gap-3 border-t border-border bg-surface-raised px-4 py-3">
        <span className="text-[15px] font-semibold text-text-primary">Total{count > 0 ? ` · ${count} item${count === 1 ? '' : 's'}` : ''}</span>
        <span className="text-[17px] font-semibold text-text-primary"><Money value={total} /></span>
      </div>
    </section>
  )
}
