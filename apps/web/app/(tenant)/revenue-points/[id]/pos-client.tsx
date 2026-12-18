'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Check, CheckCircle2, Copy, Link2, Minus, PackagePlus, Plus, ShoppingCart, Trash2 } from 'lucide-react'
import type { RevenuePointItem } from '@/lib/data/revenue-points'
import { saveJson } from '@/lib/client/save-json'
import { toast } from '@/components/ui/toaster'

import { Button, IconButton } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { MoneyInput } from '@/components/ui/money-input'
import { Money } from '@/components/ui/money'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/feedback'
import { formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

const PAYMENT_METHODS = [
  { value: 'cash',            label: 'Cash' },
  { value: 'momo_mtn',       label: 'MTN MoMo, paid at the counter' },
  { value: 'momo_vodafone',  label: 'Telecel Cash, paid at the counter' },
  { value: 'momo_airteltigo', label: 'AirtelTigo Money, paid at the counter' },
  { value: 'card',            label: 'Card, paid at the counter' },
  { value: 'on_account',      label: 'Charge to room' },
]

const ONLINE_METHODS = [
  { value: 'mobile_money',  label: 'Pay link: mobile money' },
  { value: 'card',          label: 'Pay link: card' },
  { value: 'bank_transfer', label: 'Pay link: bank transfer' },
]

interface CartItem {
  itemId: string
  name:   string
  unitPrice: number
  quantity: number
}

export function POSClient({
  revenuePointId,
  items,
  paystackEnabled = false,
}: {
  revenuePointId: string
  items: RevenuePointItem[]
  paystackEnabled?: boolean
}) {
  const router = useRouter()
  const [cart, setCart] = useState<CartItem[]>([])
  const [method, setMethod] = useState('cash')
  const [customerName, setCustomerName] = useState('')
  const [customItemName, setCustomItemName] = useState('')
  const [customItemPrice, setCustomItemPrice] = useState('')
  const [busy, setBusy] = useState(false)
  const [success, setSuccess] = useState(false)
  const [restockingId, setRestockingId] = useState<string | null>(null)
  const [restockItem, setRestockItem] = useState<RevenuePointItem | null>(null)
  const [restockQty, setRestockQty] = useState('')

  async function restock(item: RevenuePointItem, input: string) {
    const quantity = Number(input)
    if (!input || !Number.isFinite(quantity) || quantity <= 0) return

    setRestockItem(null)
    setRestockQty('')
    setRestockingId(item.id)
    try {
      if (await saveJson(`/api/revenue-points/items/${item.id}/restock`, { quantity }, { method: 'POST', what: 'the new stock' })) {
        router.refresh()
      }
    } finally {
      setRestockingId(null)
    }
  }

  // Online checkout modal state
  const [online, setOnline] = useState<{
    url:         string
    reference:   string
    amount:      number
    status:      'pending' | 'completed' | 'failed'
  } | null>(null)
  const [copied, setCopied] = useState(false)

  // Poll for completion when online checkout is active
  useEffect(() => {
    if (!online || online.status !== 'pending') return
    const id = setInterval(async () => {
      try {
        const res = await fetch(`/api/revenue-points/sales/by-reference?reference=${encodeURIComponent(online.reference)}`)
        const data = await res.json()
        if (data.status === 'completed') {
          setOnline((cur) => (cur ? { ...cur, status: 'completed' } : cur))
          setCart([])
          setCustomerName('')
          router.refresh()
        }
      } catch { /* keep polling */ }
    }, 4000)
    return () => clearInterval(id)
  }, [online, router])

  const total = cart.reduce((s, c) => s + c.unitPrice * c.quantity, 0)

  function addToCart(item: RevenuePointItem) {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.itemId === item.id)
      if (idx >= 0) {
        const next = [...prev]
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 }
        return next
      }
      return [...prev, { itemId: item.id, name: item.name, unitPrice: item.unit_price, quantity: 1 }]
    })
  }

  function updateQuantity(itemId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((c) => (c.itemId === itemId ? { ...c, quantity: Math.max(0, c.quantity + delta) } : c))
        .filter((c) => c.quantity > 0)
    )
  }

  function addCustomItem() {
    if (!customItemName || !customItemPrice) return
    const price = Math.round(parseFloat(customItemPrice) * 100)
    if (isNaN(price) || price <= 0) return
    const id = `custom-${Date.now()}`
    setCart((prev) => [...prev, { itemId: id, name: customItemName, unitPrice: price, quantity: 1 }])
    setCustomItemName('')
    setCustomItemPrice('')
  }

  const isOnline = method === 'mobile_money' || method === 'bank_transfer' || method === 'online_card'

  async function handleCheckout() {
    if (cart.length === 0) return
    setBusy(true)
    setSuccess(false)

    try {
      if (isOnline) {
        // Single Paystack transaction for the full cart
        const description = cart.length === 1
          ? `${cart[0].name} × ${cart[0].quantity}`
          : `POS sale · ${cart.reduce((s, c) => s + c.quantity, 0)} items`

        const res = await fetch('/api/revenue-points/sales/pay-link', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            revenue_point_id: revenuePointId,
            item_id:          cart.length === 1 && !cart[0].itemId.startsWith('custom-') ? cart[0].itemId : null,
            description,
            quantity:         1,
            unit_price:       total,
            total_amount:     total,
            payment_method:   method === 'online_card' ? 'card' : method,
            customer_name:    customerName || undefined,
          }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error ?? 'Failed')
        setOnline({
          url:       data.authorization_url,
          reference: data.reference,
          amount:    data.amount,
          status:    'pending',
        })
      } else {
        // Stop at the first sale that fails: what was recorded leaves the
        // basket, the rest stays so nothing is lost or counted twice.
        const recorded = new Set<string>()
        for (const item of cart) {
          const ok = await saveJson('/api/revenue-points/sales', {
            revenue_point_id: revenuePointId,
            item_id:          item.itemId.startsWith('custom-') ? null : item.itemId,
            description:      item.name,
            quantity:         item.quantity,
            unit_price:       item.unitPrice,
            total_amount:     item.unitPrice * item.quantity,
            payment_method:   method,
            customer_name:    customerName || undefined,
          }, { method: 'POST', what: `the sale of ${item.name}` })
          if (!ok) break
          recorded.add(item.itemId)
        }
        if (recorded.size < cart.length) {
          setCart((c) => c.filter((line) => !recorded.has(line.itemId)))
          router.refresh()
          return
        }
        setSuccess(true)
        setCart([])
        setCustomerName('')
        setTimeout(() => setSuccess(false), 3000)
        router.refresh()
      }
    } catch (err) {
      toast({ type: 'error', title: "Couldn't start the online payment", description: err instanceof Error ? err.message : 'Please try again.' })
    } finally {
      setBusy(false)
    }
  }

  async function copyOnlineUrl() {
    if (!online) return
    try {
      await navigator.clipboard.writeText(online.url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* clipboard unavailable */ }
  }

  // Group items by category
  const categories = new Map<string, RevenuePointItem[]>()
  for (const item of items) {
    const cat = item.category ?? 'General'
    if (!categories.has(cat)) categories.set(cat, [])
    categories.get(cat)!.push(item)
  }

  const itemCount = cart.reduce((n, c) => n + c.quantity, 0)
  const checkoutLabel = success
    ? 'Sale recorded'
    : isOnline ? `Make pay link · ${formatMoney(total)}` : `Charge ${formatMoney(total)}`

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      {/* Left: items */}
      <div className="flex min-w-0 flex-col gap-6">
        {items.length > 0 ? (
          Array.from(categories.entries()).map(([category, catItems]) => (
            <section key={category} aria-label={category}>
              <h2 className="mb-2 text-sm font-semibold text-text-secondary">{category.charAt(0).toUpperCase() + category.slice(1)}</h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                {catItems.map((item) => {
                  const tracked = item.stock_qty !== null
                  const lowStock = tracked && (item.stock_qty as number) <= item.reorder_point
                  const inCart = cart.find((c) => c.itemId === item.id)?.quantity ?? 0
                  return (
                    <div key={item.id} className="relative">
                      <button
                        type="button"
                        onClick={() => addToCart(item)}
                        className={cn(
                          'flex h-full min-h-24 w-full flex-col items-start rounded-lg border bg-surface p-3 pr-10 text-left transition-colors hover:border-border-strong hover:bg-surface-raised active:bg-surface-sunken',
                          inCart ? 'border-brand ring-1 ring-brand' : 'border-border',
                        )}
                      >
                        <span className="line-clamp-2 text-sm font-medium text-text-primary">{item.name}</span>
                        <span className="mt-auto pt-2 text-[15px] font-semibold text-text-primary"><Money value={item.unit_price} /></span>
                        <span className="text-[13px] text-text-tertiary">
                          {item.unit && item.unit !== 'each' ? `per ${item.unit}` : 'each'}
                          {tracked && <span className={lowStock ? 'text-danger' : undefined}> · {item.stock_qty} left{lowStock ? ', low' : ''}</span>}
                        </span>
                        {inCart > 0 && (
                          <span className="num absolute bottom-3 right-3 flex size-6 items-center justify-center rounded-full bg-brand text-xs font-semibold text-brand-fg">
                            {inCart}
                          </span>
                        )}
                      </button>
                      <IconButton
                        label={`Restock ${item.name}`}
                        title="Restock"
                        icon={<PackagePlus />}
                        size="sm"
                        className="absolute right-1 top-1 text-text-tertiary max-md:size-11"
                        loading={restockingId === item.id}
                        onClick={() => { setRestockItem(item); setRestockQty('') }}
                      />
                    </div>
                  )
                })}
              </div>
            </section>
          ))
        ) : (
          <Card>
            <EmptyState
              size="sm"
              icon={<ShoppingCart />}
              title="No items set up yet"
              description="Use “Something else” below to record a sale."
            />
          </Card>
        )}

        <Card className="p-4">
          <h2 className="mb-3 text-sm font-semibold text-text-secondary">Something else</h2>
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => { e.preventDefault(); addCustomItem() }}
          >
            <Field label="Item" className="flex-1">
              <Input value={customItemName} onChange={(e) => setCustomItemName(e.target.value)} placeholder="e.g. Extra towel" />
            </Field>
            <Field label="Price" className="w-32">
              <MoneyInput value={customItemPrice} onChange={(e) => setCustomItemPrice(e.target.value)} />
            </Field>
            <IconButton type="submit" label="Add to sale" icon={<Plus />} variant="secondary" disabled={!customItemName || !customItemPrice} />
          </form>
        </Card>
      </div>

      {/* Right: sale */}
      <div>
        <Card className="flex flex-col gap-4 p-4 sm:p-5 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-text-primary">Current sale</h2>
            {itemCount > 0 && <span className="text-[13px] text-text-tertiary">{itemCount} {itemCount === 1 ? 'item' : 'items'}</span>}
          </div>

          {cart.length === 0 ? (
            <p className="rounded-md border border-dashed border-border-strong py-6 text-center text-sm text-text-tertiary">Tap an item to add it.</p>
          ) : (
            <ul className="-mx-1 flex max-h-72 flex-col divide-y divide-border-muted overflow-y-auto">
              {cart.map((c) => (
                <li key={c.itemId} className="flex items-center gap-2 px-1 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-text-primary">{c.name}</p>
                    <p className="text-[13px] text-text-tertiary"><Money value={c.unitPrice} /> each</p>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <IconButton
                      label={c.quantity === 1 ? `Remove ${c.name}` : `One less ${c.name}`}
                      icon={c.quantity === 1 ? <Trash2 /> : <Minus />}
                      size="sm"
                      className="max-md:size-11"
                      onClick={() => updateQuantity(c.itemId, -1)}
                    />
                    <span className="num w-6 text-center text-sm font-semibold text-text-primary">{c.quantity}</span>
                    <IconButton label={`One more ${c.name}`} icon={<Plus />} size="sm" className="max-md:size-11" onClick={() => updateQuantity(c.itemId, 1)} />
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-baseline justify-between border-t border-border pt-3">
            <span className="text-sm font-medium text-text-secondary">Total</span>
            <Money value={total} className="text-2xl font-semibold text-text-primary" />
          </div>

          <Field label="Payment">
            <NativeSelect value={method} onChange={(e) => setMethod(e.target.value)}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
              {paystackEnabled && (
                <optgroup label="Send a pay link (Paystack)">
                  <option value="mobile_money">{ONLINE_METHODS[0].label}</option>
                  <option value="online_card">{ONLINE_METHODS[1].label}</option>
                  <option value="bank_transfer">{ONLINE_METHODS[2].label}</option>
                </optgroup>
              )}
            </NativeSelect>
          </Field>

          <Field label="Customer" optional>
            <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Name" />
          </Field>

          <Button
            size="lg"
            block
            loading={busy}
            disabled={cart.length === 0}
            leadingIcon={success ? <CheckCircle2 /> : isOnline ? <Link2 /> : undefined}
            onClick={handleCheckout}
          >
            {checkoutLabel}
          </Button>
        </Card>
      </div>

      {/* ── Restock ───────────────────────────────────────────────────── */}
      <Dialog open={!!restockItem} onOpenChange={(o) => { if (!o) setRestockItem(null) }}>
        {restockItem && (
          <DialogContent title={`Restock ${restockItem.name}`} size="sm">
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => { e.preventDefault(); restock(restockItem, restockQty) }}
            >
              <Field label="How many to add" help={restockItem.stock_qty !== null ? `${restockItem.stock_qty} in stock now.` : undefined}>
                <Input type="number" inputMode="numeric" min={1} value={restockQty} onChange={(e) => setRestockQty(e.target.value)} autoFocus className="num" />
              </Field>
              <DialogFooter>
                <Button variant="secondary" onClick={() => setRestockItem(null)}>Cancel</Button>
                <Button type="submit" disabled={!restockQty || Number(restockQty) <= 0}>Add to stock</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>

      {/* ── Online checkout ───────────────────────────────────────────── */}
      <Dialog open={!!online} onOpenChange={(o) => { if (!o) setOnline(null) }}>
        {online && (
          <DialogContent
            title={online.status === 'completed' ? 'Payment received' : 'Waiting for payment'}
            description={<><Money value={online.amount} /> · <span className="ref-number">{online.reference}</span></>}
          >
            {online.status === 'pending' && (
              <div className="flex flex-col gap-4">
                <p className="text-sm text-text-secondary">
                  Ask the customer to scan the code or open the link on their phone. They can pay by mobile money, card or bank transfer.
                </p>
                {/* QR code via public service — no external dep */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(online.url)}`}
                  alt="QR code for the payment link"
                  className="mx-auto size-56 rounded-lg border border-border bg-white p-2"
                />
                <div className="flex gap-2">
                  <Input readOnly value={online.url} onFocus={(e) => e.currentTarget.select()} className="text-[13px]" aria-label="Payment link" />
                  <Button variant="secondary" leadingIcon={copied ? <Check /> : <Copy />} onClick={copyOnlineUrl}>
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                </div>
                <p className="flex items-center justify-center gap-2 text-[13px] text-text-tertiary" role="status">
                  <span className="size-2 animate-pulse rounded-full bg-warning-solid motion-reduce:animate-none" aria-hidden="true" />
                  Waiting for the payment to come through…
                </p>
              </div>
            )}

            {online.status === 'completed' && (
              <div className="flex flex-col items-center gap-2 py-4 text-center" role="status">
                <CheckCircle2 className="size-10 text-success" aria-hidden="true" />
                <p className="text-[15px] font-semibold text-text-primary">Sale recorded</p>
                <p className="text-sm text-text-secondary">The receipt has been logged. You can close this.</p>
              </div>
            )}

            {online.status === 'completed' && (
              <DialogFooter>
                <Button onClick={() => setOnline(null)}>Done</Button>
              </DialogFooter>
            )}
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
