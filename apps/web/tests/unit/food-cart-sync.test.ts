import { describe, expect, it } from 'vitest'
import { createCartSync, setCartQty, type CartLineQty } from '@/lib/food/cart-sync'

function deferred() {
  let resolve!: (ok: boolean) => void
  const promise = new Promise<boolean>((r) => { resolve = r })
  return { promise, resolve }
}

describe('setCartQty', () => {
  it('adds, changes and removes a line', () => {
    let cart: CartLineQty[] = []
    cart = setCartQty(cart, 'a', 1)
    cart = setCartQty(cart, 'b', 2)
    cart = setCartQty(cart, 'a', 3)
    expect(cart).toEqual([{ menu_item_id: 'a', quantity: 3 }, { menu_item_id: 'b', quantity: 2 }])
    expect(setCartQty(cart, 'a', 0)).toEqual([{ menu_item_id: 'b', quantity: 2 }])
  })
})

describe('createCartSync', () => {
  it('keeps both taps of a quick double-tap and saves the newest cart last', async () => {
    const sent: CartLineQty[][] = []
    const replies: ReturnType<typeof deferred>[] = []
    let shown: CartLineQty[] = []
    const sync = createCartSync<CartLineQty>({
      initial: [],
      onShow: (c) => { shown = c },
      save: (c) => { sent.push(c); const d = deferred(); replies.push(d); return d.promise },
    })

    // Two "+" taps before the first save answers.
    const first  = sync.change((c) => setCartQty(c, 'a', (c[0]?.quantity ?? 0) + 1))
    const second = sync.change((c) => setCartQty(c, 'a', (c[0]?.quantity ?? 0) + 1))
    expect(shown).toEqual([{ menu_item_id: 'a', quantity: 2 }])

    // Only one request is in flight at a time, and it carries the newest cart.
    await Promise.resolve(); await Promise.resolve()
    expect(sent).toHaveLength(1)
    expect(sent[0]).toEqual([{ menu_item_id: 'a', quantity: 2 }])
    replies[0].resolve(true)
    await first
    await second
    expect(sent).toHaveLength(1) // the second tap was already included
    expect(sync.current).toEqual([{ menu_item_id: 'a', quantity: 2 }])
  })

  it('puts back the last saved cart when a save fails', async () => {
    let shown: CartLineQty[] = []
    let ok = true
    const sync = createCartSync<CartLineQty>({
      initial: [{ menu_item_id: 'a', quantity: 1 }],
      onShow: (c) => { shown = c },
      save: async () => ok,
    })
    await sync.change((c) => setCartQty(c, 'a', 2))
    ok = false
    await expect(sync.change((c) => setCartQty(c, 'a', 3))).rejects.toThrow()
    expect(shown).toEqual([{ menu_item_id: 'a', quantity: 2 }])
  })
})
