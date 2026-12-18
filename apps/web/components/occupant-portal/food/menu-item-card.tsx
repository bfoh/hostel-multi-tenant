'use client'

import { useEffect, useState } from 'react'
import { Plus, Minus } from 'lucide-react'
import { haptics } from '@/lib/native/haptics'
import { Money } from '@/components/ui/money'
import { toast } from '@/components/ui/toaster'
import { cn } from '@/lib/utils'

interface Props {
  id:            string
  name:          string
  description:   string | null
  price_pesewas: number
  photo_url:     string | null
  is_sold_out:   boolean
  initialQty:    number
  onChange:      (id: string, qty: number) => Promise<void>
  /** Kept for callers; the colour now comes from <PropertyTheme>. */
  color?:        string
}

/** One dish. Render inside a <ul role="list">. */
export function MenuItemCard({ id, name, description, price_pesewas, photo_url, is_sold_out, initialQty, onChange }: Props) {
  const [qty,  setQty]  = useState(initialQty)
  const [busy, setBusy] = useState(false)

  // The saved cart arrives after first paint; show its quantities once it does.
  useEffect(() => { if (!busy) setQty(initialQty) }, [initialQty]) // eslint-disable-line react-hooks/exhaustive-deps

  const update = async (next: number) => {
    if (next < 0 || next > 10) return
    const prev = qty
    setQty(next)
    setBusy(true)
    haptics.light()
    try { await onChange(id, next) } catch {
      setQty(prev); haptics.error()
      toast.error('Couldn’t update your order', 'Check your connection and try again.')
    }
    setBusy(false)
  }

  const stepBtn = 'flex size-11 items-center justify-center rounded-full text-prop-text transition-colors duration-fast hover:bg-prop-soft disabled:opacity-40'

  return (
    <li className={cn('flex gap-3 px-4 py-3', is_sold_out && 'bg-surface-raised')}>
      {photo_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo_url} alt="" loading="lazy" className={cn('size-14 shrink-0 self-start rounded-lg border border-border-muted object-cover', is_sold_out && 'opacity-50 grayscale')} />
      )}
      {/* Name, description and price on the left; the control centred on
          the right, so each dish is one compact row (about 80 px). */}
      <div className="min-w-0 flex-1">
        <p className={cn('text-[15px] font-medium leading-5', is_sold_out ? 'text-text-tertiary' : 'text-text-primary')}>{name}</p>
        {description && <p className="mt-0.5 line-clamp-2 text-[13px] leading-[18px] text-text-tertiary">{description}</p>}
        <p className={cn('mt-1 text-[15px] font-semibold leading-5', is_sold_out ? 'text-text-tertiary' : 'text-text-primary')}>
          <Money value={price_pesewas} />
        </p>
      </div>
      <div className="shrink-0 self-center">
        {is_sold_out ? (
          <span className="text-[13px] font-medium text-text-tertiary">Sold out</span>
        ) : qty === 0 ? (
          <button
            type="button"
            onClick={() => update(1)}
            disabled={busy}
            aria-label={`Add ${name}`}
            className="inline-flex min-h-11 w-[116px] items-center justify-center gap-1.5 rounded-full border border-border-input bg-surface px-4 text-sm font-semibold text-prop-text transition-colors duration-fast hover:border-[rgb(var(--prop))] hover:bg-prop-soft disabled:opacity-60"
          >
            <Plus className="size-4" aria-hidden="true" /> Add
          </button>
        ) : (
          <div role="group" aria-label={`${name} quantity`} className="inline-flex w-[116px] items-center justify-between rounded-full border border-[rgb(var(--prop))] bg-prop-soft">
            <button type="button" onClick={() => update(qty - 1)} disabled={busy} aria-label={qty === 1 ? `Remove ${name}` : `One fewer ${name}`} className={stepBtn}>
              <Minus className="size-4" aria-hidden="true" />
            </button>
            <span aria-live="polite" className="num min-w-6 text-center text-[15px] font-semibold text-text-primary">{qty}</span>
            <button type="button" onClick={() => update(qty + 1)} disabled={busy || qty >= 10} aria-label={`One more ${name}`} className={stepBtn}>
              <Plus className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </li>
  )
}
