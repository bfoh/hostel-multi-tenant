/**
 * Client-safe helpers for the guest food cart's −/+ steppers.
 *
 * The cart is saved by POSTing the whole cart. Two quick taps used to fire
 * two overlapping requests built from the same starting cart, so one change
 * could be lost (the second tap was ignored while the first saved, or the
 * requests landed out of order). Now each change is applied to the newest
 * cart, and saves go out one at a time, each sending the newest cart.
 */

export interface CartLineQty { menu_item_id: string; quantity: number }

/** The cart with one item set to `qty` (0 removes it; a new item is added at the end). */
export function setCartQty<T extends CartLineQty>(cart: T[], id: string, qty: number, make?: () => T): T[] {
  if (qty <= 0) return cart.filter(c => c.menu_item_id !== id)
  if (cart.some(c => c.menu_item_id === id)) {
    return cart.map(c => c.menu_item_id === id ? { ...c, quantity: qty } : c)
  }
  return [...cart, make ? { ...make(), quantity: qty } : ({ menu_item_id: id, quantity: qty } as T)]
}

function sameCart(a: CartLineQty[], b: CartLineQty[]): boolean {
  return a.length === b.length && a.every((l, i) => l.menu_item_id === b[i].menu_item_id && l.quantity === b[i].quantity)
}

/**
 * Keeps the newest cart and saves it one request at a time.
 * - `change(fn)` applies `fn` to the newest cart (shown at once through
 *   `onShow`) and resolves when that change is saved.
 * - On a failed save the cart goes back to the last saved one and the
 *   promise rejects, so the caller can say so.
 */
export function createCartSync<T extends CartLineQty>(opts: {
  initial:   T[]
  save:      (cart: T[]) => Promise<boolean>
  onShow:    (cart: T[]) => void
}) {
  let current = opts.initial
  let saved   = opts.initial
  let queue: Promise<unknown> = Promise.resolve()

  return {
    get current() { return current },
    /** Replace both the shown and the saved cart (e.g. when it loads). */
    reset(cart: T[]) { current = cart; saved = cart; opts.onShow(cart) },
    change(fn: (cart: T[]) => T[]): Promise<void> {
      current = fn(current)
      opts.onShow(current)
      const run = queue.catch(() => {}).then(async () => {
        const body = current
        if (sameCart(body, saved)) return // a later tap's save already went out
        let ok = false
        try { ok = await opts.save(body) } catch { ok = false }
        if (!ok) {
          current = saved
          opts.onShow(current)
          throw new Error('cart save failed')
        }
        saved = body
      })
      queue = run
      return run
    },
  }
}
