import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { MapPin, ShoppingBag } from 'lucide-react'
import { getOccupantSession } from '@/lib/auth/occupant-session'
import { createAdminClient } from '@/lib/supabase/admin'
import { getCart } from '@/lib/food/cart'
import { PaymentMethodPicker } from '@/components/occupant-portal/food/payment-method-picker'
import { CartLines } from '@/components/occupant-portal/food/cart-lines'
import { PortalPageHeader } from '@/components/occupant-portal/page-header'
import { EmptyState } from '@/components/ui/feedback'
import { Money } from '@/components/ui/money'

export const metadata: Metadata = { title: 'Cart · Food' }

export default async function CartPage() {
  const session = await getOccupantSession()
  if (!session) redirect('/login')

  const cart = await getCart(session.occupantId, session.tenantId)
  if (cart.length === 0) {
    return (
      <div>
        <PortalPageHeader back={{ href: '/occupant-portal/food', label: 'Menu' }} title="Your order" />
        <EmptyState
          className="rounded-xl border border-border bg-surface"
          icon={<ShoppingBag aria-hidden="true" />}
          title="Nothing added yet"
          description="Pick something from today’s menu and it will show here."
          action={<Link href="/occupant-portal/food" className="prop-btn prop-btn-sm prop-ring">See the menu</Link>}
        />
      </div>
    )
  }

  const admin = createAdminClient() as any
  const { data: items } = await admin
    .from('menu_items')
    .select('id, name, price_pesewas, photo_url, is_available, is_sold_out, publish_date')
    .in('id', cart.map(c => c.menu_item_id))
    .eq('tenant_id', session.tenantId)
  const today = new Date().toISOString().slice(0, 10)
  const byId  = new Map<string, any>(((items ?? []) as any[]).map(i => [i.id, i]))

  const lines = cart.map(c => {
    const it = byId.get(c.menu_item_id)
    if (!it) return { menu_item_id: c.menu_item_id, quantity: c.quantity, name: 'Unavailable item', photo_url: null, price_pesewas: 0, available: false }
    const available = it.is_available && !it.is_sold_out && (!it.publish_date || it.publish_date === today)
    return {
      menu_item_id: c.menu_item_id,
      quantity:     c.quantity,
      name:         it.name,
      photo_url:    it.photo_url,
      price_pesewas: it.price_pesewas,
      available,
    }
  })
  const total = lines.filter(l => l.available).reduce((s, l) => s + l.price_pesewas * l.quantity, 0)

  const { data: tenantRow } = await admin
    .from('tenants')
    .select('paystack_subaccount_code')
    .eq('id', session.tenantId)
    .maybeSingle()
  const onlineEnabled = !!tenantRow?.paystack_subaccount_code


  return (
    <div className="space-y-6">
      <PortalPageHeader
        back={{ href: '/occupant-portal/food', label: 'Menu' }}
        title="Your order"
        description="Check it over, choose how to pay, then send it to the kitchen."
        className="mb-0"
      />

      <CartLines key={lines.map(l => `${l.menu_item_id}:${l.quantity}`).join(',')} lines={lines} />

      {/* No pickup place or prep time is stored for a property yet, so this
          says only what is true everywhere. */}
      <section aria-labelledby="pickup-h" className="flex items-start gap-3 rounded-xl border border-border bg-surface px-4 py-3.5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-prop-soft text-prop-text">
          <MapPin className="size-[18px]" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 id="pickup-h" className="font-sans text-[15px] font-semibold text-text-primary">Pickup</h2>
          <p className="mt-0.5 text-[13px] leading-[18px] text-text-secondary [text-wrap:pretty]">
            Collect from the kitchen when your order is marked Ready. You can follow it on the order page.
          </p>
        </div>
      </section>

      <PaymentMethodPicker color={session.tenantColor} total={total} onlineEnabled={onlineEnabled} />
    </div>
  )
}
