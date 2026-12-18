'use client'

import { useEffect, useRef, useState, useMemo } from 'react'
import Link from 'next/link'
import { ShoppingBag, UtensilsCrossed } from 'lucide-react'
import { EmptyState } from '@/components/ui/feedback'
import { Money } from '@/components/ui/money'
import { cn } from '@/lib/utils'
import { MenuItemCard } from './menu-item-card'

interface Category { id: string; name: string; sort_order: number }
interface Item {
  id:            string
  category_id:   string | null
  name:          string
  description:   string | null
  price_pesewas: number
  photo_url:     string | null
  is_sold_out:   boolean
  sort_order:    number
}
interface CartLine { menu_item_id: string; quantity: number }

/** Sentence case for headings the kitchen typed in capitals ("RICE DISHES" → "Rice dishes"). */
function sentence(name: string) {
  return name === name.toUpperCase() ? name.charAt(0) + name.slice(1).toLowerCase() : name
}

export function MenuGrid({ categories, items }: { categories: Category[]; items: Item[]; color?: string }) {
  const [cart, setCart] = useState<CartLine[]>([])
  // Shown when the saved order can't be read (dropped connection). Same request, retried on tap.
  const [cartLoadFailed, setCartLoadFailed] = useState(false)
  const [loadTry, setLoadTry] = useState(0)

  useEffect(() => {
    fetch('/api/occupant/food/cart')
      .then(r => r.ok ? r.json() : null)
      .then(j => {
        setCartLoadFailed(false)
        if (j?.items) {
          setCart(j.items.map((l: any) => ({ menu_item_id: l.menu_item_id, quantity: l.quantity })))
        }
      })
      .catch(() => setCartLoadFailed(true))
  }, [loadTry])

  const [chipsHidden, setChipsHidden] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const chipListRef = useRef<HTMLUListElement>(null)

  // Keep a focused "Add" clear of the sticky chips (top) and the cart bar +
  // tab bar (bottom) when the keyboard moves focus or the page scrolls to it.
  useEffect(() => {
    const html = document.documentElement
    const prevTop = html.style.scrollPaddingTop
    const prevBottom = html.style.scrollPaddingBottom
    html.style.scrollPaddingTop = 'calc(3.5rem + env(safe-area-inset-top) + 3.75rem + 16px)'
    // Tab bar + safe area + 12 px gap + 56 px order pill + 16 px.
    html.style.scrollPaddingBottom = 'calc(var(--tabbar-h) + env(safe-area-inset-bottom) + 84px)'
    return () => { html.style.scrollPaddingTop = prevTop; html.style.scrollPaddingBottom = prevBottom }
  }, [])

  // Chip bar: tucks away while scrolling down, comes back on the way up.
  useEffect(() => {
    let last = window.scrollY
    let ticking = false
    const onScroll = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        const y = window.scrollY
        if (Math.abs(y - last) > 8) {
          setChipsHidden(y > last && y > 120)
          last = y
        }
        ticking = false
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const qtyOf = (id: string) => cart.find(c => c.menu_item_id === id)?.quantity ?? 0

  const updateQty = async (id: string, qty: number) => {
    const next = qty === 0
      ? cart.filter(c => c.menu_item_id !== id)
      : cart.find(c => c.menu_item_id === id)
        ? cart.map(c => c.menu_item_id === id ? { ...c, quantity: qty } : c)
        : [...cart, { menu_item_id: id, quantity: qty }]
    const prev = cart
    setCart(next)
    // Same check as the cart page: a failed save rolls back, and the card
    // (which awaits this) shows the toast and restores its own count.
    let ok = false
    try {
      const res = await fetch('/api/occupant/food/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: next }),
      })
      ok = res.ok
    } catch { ok = false }
    if (!ok) {
      setCart(prev)
      throw new Error('cart save failed')
    }
  }

  const cartTotal = useMemo(() => {
    return cart.reduce((sum, c) => {
      const it = items.find(i => i.id === c.menu_item_id)
      return sum + (it?.price_pesewas ?? 0) * c.quantity
    }, 0)
  }, [cart, items])

  const cartCount = cart.reduce((n, c) => n + c.quantity, 0)

  // Group items by category, plus an "Other" bucket for category-less items
  const itemsByCat = new Map<string | 'other', Item[]>()
  for (const it of items) {
    const k = it.category_id ?? 'other'
    if (!itemsByCat.has(k)) itemsByCat.set(k, [])
    itemsByCat.get(k)!.push(it)
  }

  if (items.length === 0) {
    return (
      <EmptyState
        className="rounded-xl border border-border bg-surface"
        icon={<UtensilsCrossed aria-hidden="true" />}
        title="Nothing on the menu yet today"
        description="The kitchen hasn’t published today’s menu. Check back a little later."
      />
    )
  }

  const sections = [
    ...categories
      .map(cat => ({ id: cat.id, name: sentence(cat.name), items: itemsByCat.get(cat.id) ?? [] }))
      .filter(s => s.items.length > 0),
    ...((itemsByCat.get('other') ?? []).length > 0
      ? [{ id: 'other', name: 'Other', items: itemsByCat.get('other')! }]
      : []),
  ]

  return (
    <MenuBody
      sections={sections}
      chipsHidden={chipsHidden}
      setChipsHidden={setChipsHidden}
      activeId={activeId}
      setActiveId={setActiveId}
      chipListRef={chipListRef}
      cartCount={cartCount}
      cartTotal={cartTotal}
      qtyOf={qtyOf}
      updateQty={updateQty}
      cartLoadFailed={cartLoadFailed}
      retryCartLoad={() => setLoadTry(n => n + 1)}
    />
  )
}

interface Section { id: string; name: string; items: Item[] }

function MenuBody({
  sections, chipsHidden, setChipsHidden, activeId, setActiveId, chipListRef, cartCount, cartTotal, qtyOf, updateQty,
  cartLoadFailed, retryCartLoad,
}: {
  cartLoadFailed: boolean
  retryCartLoad: () => void
  sections: Section[]
  chipsHidden: boolean
  setChipsHidden: (v: boolean) => void
  activeId: string | null
  setActiveId: (id: string) => void
  chipListRef: React.RefObject<HTMLUListElement | null>
  cartCount: number
  cartTotal: number
  qtyOf: (id: string) => number
  updateQty: (id: string, qty: number) => Promise<void>
}) {
  const showChips = sections.length > 2

  // Highlight the chip for the section in view.
  useEffect(() => {
    if (!showChips) return
    const els = sections.map(s => document.getElementById(`menu-${s.id}`)).filter(Boolean) as HTMLElement[]
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActiveId(visible[0].target.id.replace(/^menu-/, ''))
      },
      { rootMargin: '-140px 0px -55% 0px' },
    )
    els.forEach(el => io.observe(el))
    return () => io.disconnect()
  }, [sections, showChips, setActiveId])

  // Keep the active chip visible in the horizontal row.
  useEffect(() => {
    const list = chipListRef.current
    const chip = list?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!list || !chip) return
    const left = chip.offsetLeft - 16
    const right = chip.offsetLeft + chip.offsetWidth + 16
    if (left < list.scrollLeft) list.scrollTo({ left })
    else if (right > list.scrollLeft + list.clientWidth) list.scrollTo({ left: right - list.clientWidth })
  }, [activeId, chipListRef])

  return (
    <>
      {/* Jump between sections on longer menus */}
      {showChips && (
        <nav
          aria-label="Menu sections"
          onFocusCapture={() => setChipsHidden(false)}
          className={cn(
            'sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 -mx-4 mb-4 border-b border-border-muted bg-background/95 px-4 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/85 sm:-mx-6 sm:px-6 lg:mx-0 lg:border-0 lg:px-0',
            'transition-transform duration-200 ease-out motion-reduce:transition-none',
            chipsHidden && '-translate-y-full max-lg:pointer-events-none',
            'lg:translate-y-0',
          )}
        >
          <ul ref={chipListRef} className="-my-1 flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] max-lg:-mx-4 max-lg:px-4 max-lg:[mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-24px),transparent)] sm:max-lg:-mx-6 sm:max-lg:px-6 [&::-webkit-scrollbar]:hidden">
            {sections.map(s => {
              const on = activeId === s.id
              return (
                <li key={s.id} className="shrink-0">
                  <a
                    href={`#menu-${s.id}`}
                    aria-current={on ? 'true' : undefined}
                    className={cn(
                      'prop-ring inline-flex min-h-11 items-center whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors duration-fast',
                      on
                        ? 'border-transparent bg-prop text-prop-ink hover:bg-prop-hover hover:text-prop-ink'
                        : 'border-border-strong bg-surface text-text-secondary hover:border-border-input hover:text-text-primary',
                    )}
                  >
                    {s.name}
                  </a>
                </li>
              )
            })}
          </ul>
        </nav>
      )}

      {cartLoadFailed && (
        <div role="alert" className="mb-4 flex flex-col gap-2 rounded-lg border border-warning-border bg-warning-subtle px-4 py-3 min-[400px]:flex-row min-[400px]:items-center min-[400px]:justify-between">
          <p className="text-[13px] leading-[18px] text-text-primary">
            <span className="font-semibold">Couldn’t load your saved order.</span> Check your connection.
          </p>
          <button type="button" onClick={retryCartLoad} className="prop-ring inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface px-4 text-sm font-medium text-text-primary hover:bg-surface-raised">
            Try again
          </button>
        </div>
      )}

      {/* Room under the last dish for the order pill (56 px + 12 px gap + 16 px). */}
      <div className={cartCount > 0 ? 'space-y-6 pb-[84px]' : 'space-y-6'}>
        {sections.map(s => (
          <section key={s.id} id={`menu-${s.id}`} aria-labelledby={`menu-${s.id}-h`} className="scroll-mt-[calc(3.5rem+env(safe-area-inset-top)+4.5rem)]">
            <h2 id={`menu-${s.id}-h`} className="mb-2 font-sans text-[15px] font-semibold text-text-primary">
              {s.name}
            </h2>
            <ul role="list" className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface">
              {s.items.map(it => (
                <MenuItemCard
                  key={it.id}
                  id={it.id}
                  name={it.name}
                  description={it.description}
                  price_pesewas={it.price_pesewas}
                  photo_url={it.photo_url}
                  is_sold_out={it.is_sold_out}
                  initialQty={qtyOf(it.id)}
                  onChange={updateQty}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>

      {/* Order pill: the same floating pill on phone and desktop, 16 px in
          from the edges and 12 px above the tab bar (phone) or the window
          edge (desktop), the full width of the reading column, with matching
          bottom padding under the menu so it never hides the last item. */}
      {cartCount > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+12px)] z-30 lg:bottom-6 lg:pl-[88px]">
          <div className="mx-auto max-w-[720px] px-4 sm:px-6">
            <Link
              href="/occupant-portal/food/cart"
              className="prop-ring pointer-events-auto flex min-h-14 items-center gap-3 rounded-full bg-prop pl-2 pr-5 text-prop-ink shadow-[0_8px_24px_-6px_rgb(0_0_0/0.28),0_2px_6px_rgb(0_0_0/0.12)] transition-colors duration-fast hover:bg-prop-hover motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-200"
            >
              <span className="num flex size-10 shrink-0 items-center justify-center rounded-full bg-prop-ink text-[15px] font-semibold text-[rgb(var(--prop))]">
                {cartCount}
              </span>
              <span className="min-w-0 flex-1 text-[15px] font-semibold leading-5">
                View order
                <span className="sr-only">, {cartCount} item{cartCount > 1 ? 's' : ''}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2 text-[15px] font-semibold">
                <Money value={cartTotal} />
                <ShoppingBag className="size-5" aria-hidden="true" />
              </span>
            </Link>
          </div>
        </div>
      )}
    </>
  )
}
