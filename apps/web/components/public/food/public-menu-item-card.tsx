'use client'

import { Plus, Minus } from 'lucide-react'
import { formatMoney } from '@/lib/format'

interface Props {
  id:            string
  name:          string
  description:   string | null
  price_pesewas: number
  photo_url:     string | null
  is_sold_out:   boolean
  qty:           number
  onChange:      (id: string, qty: number) => void
}

/** One dish: photo (or a calm placeholder), name, price, and an Add
 *  button that turns into a − 1 + stepper once it's in the cart. */
export function PublicMenuItemCard({ id, name, description, price_pesewas, photo_url, is_sold_out, qty, onChange }: Props) {
  const update = (next: number) => {
    if (next < 0 || next > 10) return
    onChange(id, next)
  }

  return (
    <li
      className={`flex gap-4 rounded-[20px] bg-white p-4 ring-1 transition-shadow sm:p-4 ${
        qty > 0 ? 'ring-2 ring-prop' : 'ring-bd-ink/[0.08]'
      }`}
    >
      {/* Photo only when there is one: no empty placeholder boxes */}
      {photo_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photo_url}
          alt=""
          loading="lazy"
          className={`h-24 w-24 shrink-0 rounded-2xl object-cover sm:h-28 sm:w-28 ${is_sold_out ? 'grayscale' : ''}`}
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className={`text-[16px] font-semibold leading-snug ${is_sold_out ? 'text-bd-slate' : 'text-bd-ink'}`}>{name}</h3>
        {description && <p className="mt-0.5 line-clamp-2 text-[14px] leading-snug text-bd-slate">{description}</p>}

        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          <span className={`bd-num text-[16px] font-semibold ${is_sold_out ? 'text-bd-slate line-through' : 'text-bd-ink'}`}>
            {formatMoney(price_pesewas)}
          </span>

          {is_sold_out ? (
            <span className="bd-badge">Sold out</span>
          ) : qty === 0 ? (
            <button
              type="button"
              onClick={() => update(1)}
              aria-label={`Add ${name}`}
              className="prop-btn prop-btn-sm prop-ring"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add
            </button>
          ) : (
            <div className="bd-qty bg-white" role="group" aria-label={`${name} quantity`}>
              <button type="button" onClick={() => update(qty - 1)} aria-label={`Remove one ${name}`} className="prop-ring">
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <output aria-live="polite">{qty}</output>
              <button
                type="button"
                onClick={() => update(qty + 1)}
                disabled={qty >= 10}
                aria-label={`Add one ${name}`}
                className="prop-ring"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </li>
  )
}
