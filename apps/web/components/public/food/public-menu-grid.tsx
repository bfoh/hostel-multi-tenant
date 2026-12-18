'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, ShoppingBag, UtensilsCrossed } from 'lucide-react'
import { formatMoney } from '@/lib/format'
import { PublicMenuItemCard } from './public-menu-item-card'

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

const CART_KEY = (slug: string) => `food-cart:${slug}`

export function PublicMenuGrid({ slug, categories, items }: {
  slug:       string
  categories: Category[]
  items:      Item[]
}) {
  const [cart, setCart] = useState<CartLine[]>([])

  // Hydrate cart from localStorage on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(CART_KEY(slug))
      if (raw) {
        const parsed = JSON.parse(raw) as CartLine[]
        // Drop any items that are no longer on today's menu
        const validIds = new Set(items.map(i => i.id))
        setCart(parsed.filter(c => validIds.has(c.menu_item_id) && c.quantity > 0).slice(0, 50))
      }
    } catch {}
  }, [slug, items])

  // Persist on change
  useEffect(() => {
    try { localStorage.setItem(CART_KEY(slug), JSON.stringify(cart)) } catch {}
  }, [cart, slug])

  const qtyOf = (id: string) => cart.find(c => c.menu_item_id === id)?.quantity ?? 0

  const updateQty = (id: string, qty: number) => {
    setCart(prev => {
      if (qty === 0) return prev.filter(c => c.menu_item_id !== id)
      if (prev.find(c => c.menu_item_id === id)) {
        return prev.map(c => c.menu_item_id === id ? { ...c, quantity: qty } : c)
      }
      return [...prev, { menu_item_id: id, quantity: qty }]
    })
  }

  const cartTotal = useMemo(() => {
    return cart.reduce((sum, c) => {
      const it = items.find(i => i.id === c.menu_item_id)
      return sum + (it?.price_pesewas ?? 0) * c.quantity
    }, 0)
  }, [cart, items])

  const cartCount = cart.reduce((n, c) => n + c.quantity, 0)

  const itemsByCat = new Map<string | 'other', Item[]>()
  for (const it of items) {
    const k = it.category_id ?? 'other'
    if (!itemsByCat.has(k)) itemsByCat.set(k, [])
    itemsByCat.get(k)!.push(it)
  }

  if (items.length === 0) {
    return (
      <div className="rounded-[20px] bg-white px-6 py-12 text-center ring-1 ring-bd-ink/[0.08]">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-prop-soft text-prop-text" aria-hidden="true">
          <UtensilsCrossed className="h-6 w-6" />
        </span>
        <h2 className="mt-4 font-display text-[20px] font-bold text-bd-ink">Nothing on the menu yet today</h2>
        <p className="mt-1 text-[15px] text-bd-slate">The kitchen hasn&apos;t published today&apos;s menu. Check back later.</p>
      </div>
    )
  }

  const sections = [
    ...categories
      .map((c) => ({ id: c.id, name: c.name, items: itemsByCat.get(c.id) ?? [] }))
      .filter((c) => c.items.length > 0),
    ...((itemsByCat.get('other') ?? []).length > 0
      ? [{ id: 'other', name: 'Other', items: itemsByCat.get('other') ?? [] }]
      : []),
  ]

  return (
    <>
      {sections.length > 1 && (
        <nav aria-label="Menu sections" className="sticky top-0 z-20 -mx-4 mb-5 bg-bd-lilac-50/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
          <ul className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {sections.map((sec) => (
              <li key={sec.id} className="shrink-0">
                <a
                  href={`#menu-${sec.id}`}
                  className="prop-ring inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-white px-4 text-[14px] font-semibold text-bd-ink ring-1 ring-inset ring-bd-ink/15 transition-colors hover:bg-prop-soft"
                >
                  {sec.name}
                  <span className="bd-num text-[13px] font-medium text-bd-slate">{sec.items.length}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className={`space-y-8 ${cartCount > 0 ? 'pb-28' : ''}`}>
        {sections.map((sec) => (
          <section key={sec.id} id={`menu-${sec.id}`} aria-labelledby={`menu-${sec.id}-h`} className="scroll-mt-20">
            <h2 id={`menu-${sec.id}-h`} className="mb-3 font-display text-[20px] font-bold tracking-[-0.015em] text-bd-ink">
              {sec.name}
            </h2>
            <ul className="space-y-3">
              {sec.items.map((it) => (
                <PublicMenuItemCard
                  key={it.id}
                  id={it.id}
                  name={it.name}
                  description={it.description}
                  price_pesewas={it.price_pesewas}
                  photo_url={it.photo_url}
                  is_sold_out={it.is_sold_out}
                  qty={qtyOf(it.id)}
                  onChange={updateQty}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>

      {cartCount > 0 && (
        <div className="bd-mobile-bar" data-sticky-footer>
          <div className="mx-auto flex w-full max-w-3xl items-center gap-4 sm:px-2">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[14px] text-bd-slate">
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                <span aria-live="polite">{cartCount} {cartCount === 1 ? 'item' : 'items'}</span>
              </p>
              <p className="bd-num text-[18px] font-semibold text-bd-ink">{formatMoney(cartTotal)}</p>
            </div>
            <Link href={`/order/${slug}/cart`} className="prop-btn prop-ring">
              View order
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </>
  )
}
