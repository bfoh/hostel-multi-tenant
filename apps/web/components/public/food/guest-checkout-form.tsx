'use client'

import { useEffect, useState } from 'react'
import { AlertTriangle, Info, Loader2, ShoppingBag, UtensilsCrossed } from 'lucide-react'
import { formatMoney } from '@/lib/format'

interface CartLine { menu_item_id: string; quantity: number }
interface ItemLite {
  id: string; name: string; price_pesewas: number; photo_url: string | null
  is_sold_out: boolean; is_available?: boolean
}

interface Props {
  slug:           string
  onlineEnabled:  boolean
  items:          ItemLite[]                // today's menu (for line rendering)
  tables?:        string[]                  // restaurant table list from public_config
  pickupAllowed?: boolean                   // restaurant allows takeaway from same QR
}

type Mode = 'dine_in' | 'takeaway' | 'online'

const CART_KEY = (slug: string) => `food-cart:${slug}`

const ghs = (pesewas: number) => formatMoney(pesewas)

export function GuestCheckoutForm({
  slug, onlineEnabled, items, tables = [], pickupAllowed = true,
}: Props) {
  const [cart, setCart]     = useState<CartLine[]>([])
  const [loaded, setLoaded] = useState(false)

  // Form state
  const [mode,    setMode]    = useState<Mode>('dine_in')
  const [first,   setFirst]   = useState('')
  const [last,    setLast]    = useState('')
  const [phone,   setPhone]   = useState('')
  const [email,   setEmail]   = useState('')
  const [tableLabel, setTableLabel] = useState('')
  const [notes,   setNotes]   = useState('')
  const [paymentMethod, setPaymentMethod] = useState<'online' | 'cash_on_pickup'>('cash_on_pickup')

  const [busy, setBusy] = useState(false)
  const [err,  setErr]  = useState<string | null>(null)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CART_KEY(slug))
      if (raw) setCart(JSON.parse(raw) as CartLine[])
    } catch {}
    setLoaded(true)
  }, [slug])

  // Online channel always pays online
  useEffect(() => {
    if (mode === 'online') setPaymentMethod('online')
  }, [mode])

  // Channel sent to API: dine_in + takeaway both = walk_in
  const channel: 'walk_in' | 'online' = mode === 'online' ? 'online' : 'walk_in'

  const lines = cart.map(c => {
    const it = items.find(i => i.id === c.menu_item_id)
    if (!it) return null
    return {
      ...c,
      name:           it.name,
      photo_url:      it.photo_url,
      price_pesewas:  it.price_pesewas,
      subtotal:       it.price_pesewas * c.quantity,
      available:      !it.is_sold_out,
    }
  }).filter(Boolean) as Array<NonNullable<ReturnType<typeof Object>>>

  const total = lines
    .filter((l: any) => l.available)
    .reduce((s, l: any) => s + l.subtotal, 0)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!first.trim() || !last.trim() || !phone.trim()) {
      setErr('Name and phone are required'); return
    }
    if (cart.length === 0 || total === 0) {
      setErr('Cart is empty'); return
    }
    if (mode === 'dine_in' && tables.length > 0 && !tableLabel.trim()) {
      setErr('Pick a table to dine in.'); return
    }
    setErr(null); setBusy(true)
    const tableForSubmit =
      mode === 'dine_in'
        ? (tableLabel.trim() || null)
        : mode === 'takeaway'
        ? 'Takeaway'
        : null
    const res = await fetch(`/api/public/${slug}/food/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channel,
        first_name:     first.trim(),
        last_name:      last.trim(),
        phone:          phone.trim(),
        email:          email.trim() || null,
        items:          cart,
        payment_method: paymentMethod,
        notes:          notes.trim() || null,
        table_label:    tableForSubmit,
      }),
    })
    setBusy(false)
    if (!res.ok) {
      const j = await res.json().catch(() => null) as any
      setErr(j?.error ?? 'Order failed')
      return
    }
    const j = await res.json()
    // Clear cart locally
    try { localStorage.removeItem(CART_KEY(slug)) } catch {}
    if (j.authorization_url) {
      window.location.href = j.authorization_url
    } else {
      window.location.href = `/order/${slug}/orders/${j.id}?token=${j.tracking_token}`
    }
  }

  if (!loaded) return null

  if (cart.length === 0) {
    return (
      <div className="rounded-[20px] bg-white px-6 py-12 text-center ring-1 ring-bd-ink/[0.08]">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-prop-soft text-prop-text" aria-hidden="true">
          <ShoppingBag className="h-6 w-6" />
        </span>
        <h2 className="mt-4 font-display text-[20px] font-bold text-bd-ink">Your order is empty</h2>
        <p className="mt-1 text-[15px] text-bd-slate">Add something from today&apos;s menu first.</p>
        <a href={`/order/${slug}`} className="prop-btn prop-ring mt-5">See the menu</a>
      </div>
    )
  }

  const count = lines.filter((l: any) => l.available).reduce((n, l: any) => n + l.quantity, 0)

  return (
    <form onSubmit={submit} className="space-y-4">
      {/* Cart summary */}
      <Panel title="Items" aside={<span className="text-[14px] text-bd-slate">{count} {count === 1 ? 'item' : 'items'}</span>}>
        <ul className="divide-y divide-bd-ink/[0.07]">
          {lines.map((l: any) => (
            <li key={l.menu_item_id} className={`flex items-center gap-3 py-3 first:pt-0 ${!l.available ? 'opacity-60' : ''}`}>
              {l.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={l.photo_url} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-prop-soft text-prop-text" aria-hidden="true">
                  <UtensilsCrossed className="h-5 w-5 opacity-70" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold text-bd-ink">{l.name}</p>
                <p className="bd-num text-[14px] text-bd-slate">{l.quantity} × {ghs(l.price_pesewas)}</p>
                {!l.available && <p className="mt-0.5 text-[13px] font-medium text-bd-danger">Sold out. It won&apos;t be charged.</p>}
              </div>
              <p className={`bd-num text-[15px] font-semibold ${l.available ? 'text-bd-ink' : 'text-bd-slate line-through'}`}>{ghs(l.subtotal)}</p>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-baseline justify-between border-t border-bd-ink/10 pt-4">
          <span className="text-[16px] font-semibold text-bd-ink">Total</span>
          <span className="bd-num font-display text-[22px] font-bold tracking-[-0.02em] text-bd-ink">{ghs(total)}</span>
        </div>
        <a href={`/order/${slug}`} className="prop-ring mt-2 inline-flex h-11 items-center rounded-full text-[14px] font-semibold text-prop-text hover:underline">
          Change items
        </a>
      </Panel>

      {/* Order mode */}
      <Panel title="How would you like it?">
        <div role="radiogroup" aria-label="Order type" className="space-y-2.5">
          <Choice
            name="mode"
            checked={mode === 'dine_in'}
            onChange={() => setMode('dine_in')}
            title="Dine in"
            hint={tables.length > 0 ? 'Eat here. Pick your table below.' : 'Eat here at the restaurant.'}
          />
          {pickupAllowed && (
            <Choice
              name="mode"
              checked={mode === 'takeaway'}
              onChange={() => setMode('takeaway')}
              title="Takeaway"
              hint="We pack it, you collect it at the counter."
            />
          )}
          <Choice
            name="mode"
            checked={mode === 'online'}
            onChange={() => setMode('online')}
            title="Order ahead"
            hint="Pay online now and collect it later."
          />
        </div>

        {mode === 'dine_in' && tables.length > 0 && (
          <fieldset className="mt-5">
            <legend className="mb-2 text-[14px] font-medium text-bd-ink">Your table</legend>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {tables.map((t) => {
                const active = t === tableLabel
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTableLabel(t)}
                    aria-pressed={active}
                    className={`prop-ring h-11 rounded-xl px-2 text-center text-[14px] font-semibold transition-colors ${
                      active ? 'prop-chip-on' : 'bg-white text-bd-ink ring-1 ring-inset ring-bd-ink/15 hover:ring-bd-ink/30'
                    }`}
                  >
                    {t}
                  </button>
                )
              })}
            </div>
          </fieldset>
        )}

        {mode === 'dine_in' && tables.length === 0 && (
          <label className="mt-5 block">
            <span className="mb-1.5 block text-[14px] font-medium text-bd-ink">
              Table or seat <span className="font-normal text-bd-slate">(optional)</span>
            </span>
            <input
              value={tableLabel}
              onChange={(e) => setTableLabel(e.target.value)}
              maxLength={40}
              placeholder="e.g. T5"
              className={inputCls}
            />
          </label>
        )}
      </Panel>

      {/* Contact */}
      <Panel title="Your details" description="So the kitchen can call your name and reach you. Fields marked * are required.">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="First name" required>
              <input value={first} onChange={e => setFirst(e.target.value)} required maxLength={80}
                autoComplete="given-name" className={inputCls} />
            </TextField>
            <TextField label="Last name" required>
              <input value={last} onChange={e => setLast(e.target.value)} required maxLength={80}
                autoComplete="family-name" className={inputCls} />
            </TextField>
          </div>
          <TextField label="Phone number" required>
            <input value={phone} onChange={e => setPhone(e.target.value)} required maxLength={30}
              placeholder="e.g. 024 400 0000" inputMode="tel" autoComplete="tel" type="tel" className={inputCls} />
          </TextField>
          <TextField label="Email" optional>
            <input value={email} onChange={e => setEmail(e.target.value)} maxLength={200}
              type="email" autoComplete="email" className={inputCls} />
          </TextField>
          <TextField label="Note for the kitchen" optional>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} maxLength={280} rows={2}
              placeholder="e.g. less pepper"
              className={`${inputCls} resize-none`} />
          </TextField>
        </div>
      </Panel>

      {/* Payment */}
      <Panel title="Payment">
        <div role="radiogroup" aria-label="Payment" className="space-y-2.5">
          {channel === 'walk_in' && (
            <Choice
              name="payment"
              checked={paymentMethod === 'cash_on_pickup'}
              onChange={() => setPaymentMethod('cash_on_pickup')}
              title="Pay when you collect"
              hint="Cash at the counter."
            />
          )}
          {onlineEnabled ? (
            <Choice
              name="payment"
              checked={paymentMethod === 'online'}
              onChange={() => setPaymentMethod('online')}
              title="Pay online"
              hint="Mobile Money, card or bank transfer, through Paystack."
            />
          ) : (
            mode === 'online' && (
              <p className="flex items-start gap-2.5 rounded-2xl bg-bd-peach-100 p-4 text-[14px] leading-relaxed text-bd-ink">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-bd-peach-700" aria-hidden="true" />
                This restaurant doesn&apos;t take online payment yet. Choose dine in or takeaway.
              </p>
            )
          )}
        </div>
      </Panel>

      {err && (
        <p role="alert" className="flex items-start gap-2.5 rounded-2xl bg-[#FDECEC] p-4 text-[15px] text-bd-danger">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {err}
        </p>
      )}

      <button type="submit" disabled={busy || total === 0} className="prop-btn prop-ring w-full disabled:bg-bd-ink/10 disabled:text-bd-slate disabled:opacity-100">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        {paymentMethod === 'online' ? `Pay ${ghs(total)} and place order` : `Place order · ${ghs(total)}`}
      </button>
    </form>
  )
}

const inputCls = 'bd-input focus:ring-prop'

function Panel({ title, description, aside, children }: {
  title: string
  description?: string
  aside?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="rounded-[20px] bg-white p-5 ring-1 ring-bd-ink/[0.08] sm:p-6">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <div>
          <h2 className="font-display text-[18px] font-bold tracking-[-0.015em] text-bd-ink">{title}</h2>
          {description && <p className="mt-0.5 text-[14px] text-bd-slate">{description}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  )
}

function TextField({ label, optional = false, required = false, children }: { label: string; optional?: boolean; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[14px] font-medium text-bd-ink">
        {label}
        {required && <span className="text-bd-danger" aria-hidden="true"> *</span>}
        {optional && <span className="font-normal text-bd-slate"> (optional)</span>}
      </span>
      {children}
    </label>
  )
}

/** A radio as a whole tappable card, selected in the property's colour. */
function Choice({ name, checked, onChange, title, hint }: {
  name: string
  checked: boolean
  onChange: () => void
  title: string
  hint: string
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3.5 rounded-2xl p-4 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[rgb(var(--prop-text))] ${
        checked ? 'bg-prop-soft ring-2 ring-prop' : 'bg-white ring-1 ring-bd-ink/15 hover:ring-bd-ink/30'
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      <span
        aria-hidden="true"
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${checked ? 'bg-prop' : 'ring-2 ring-inset ring-bd-ink/25'}`}
      >
        {checked && <span className="h-2 w-2 rounded-full bg-white" />}
      </span>
      <span>
        <span className="block text-[15px] font-semibold text-bd-ink">{title}</span>
        <span className="mt-0.5 block text-[14px] leading-snug text-bd-slate">{hint}</span>
      </span>
    </label>
  )
}
