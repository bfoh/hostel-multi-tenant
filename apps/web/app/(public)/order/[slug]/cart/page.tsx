import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { getTodaysMenu } from '@/lib/food/menu'
import { GuestCheckoutForm } from '@/components/public/food/guest-checkout-form'
import { PropertyShell } from '@/components/public/property-shell'

export const metadata: Metadata = { title: 'Checkout · Food' }

export default async function PublicCartPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const admin = createAdminClient() as any

  const { data: tenant } = await admin
    .from('tenants')
    .select('id, name, primary_color, logo_url, food_orders_enabled, paystack_subaccount_code')
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle()
  if (!tenant || !tenant.food_orders_enabled) notFound()

  // Look for a public-enabled restaurant/cafeteria revenue point so we can
  // surface its configured tables + takeaway toggle on the checkout form.
  // First match wins — most hostels only have one.
  const { data: restaurantPoint } = await admin
    .from('revenue_points')
    .select('id, public_config')
    .eq('tenant_id', tenant.id)
    .eq('is_active', true)
    .eq('public_enabled', true)
    .in('type', ['restaurant', 'cafeteria'])
    .limit(1)
    .maybeSingle()

  const publicConfig: any = restaurantPoint?.public_config ?? {}
  const tables: string[]  = Array.isArray(publicConfig.tables) ? publicConfig.tables : []
  const pickupAllowed     = publicConfig.pickup_allowed !== false

  const { items } = await getTodaysMenu(tenant.id)
  const onlineEnabled = !!tenant.paystack_subaccount_code

  return (
    <PropertyShell
      tenant={tenant}
      title="Your order"
      back={<BackLink href={`/order/${slug}`}>Back to menu</BackLink>}
    >
      <GuestCheckoutForm
        slug={slug}
        onlineEnabled={onlineEnabled}
        tables={tables}
        pickupAllowed={pickupAllowed}
        items={items.map(it => ({
          id: it.id,
          name: it.name,
          price_pesewas: it.price_pesewas,
          photo_url: it.photo_url,
          is_sold_out: it.is_sold_out,
        }))}
      />
    </PropertyShell>
  )
}

function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="prop-ring inline-flex h-11 items-center gap-1.5 rounded-full px-2 text-[14px] font-semibold text-prop-text hover:bg-prop-soft">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {children}
    </Link>
  )
}
