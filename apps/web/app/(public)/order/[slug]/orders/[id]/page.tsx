import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { PublicOrderTracker } from '@/components/public/food/public-order-tracker'
import { PropertyShell } from '@/components/public/property-shell'

export const metadata: Metadata = { title: 'Track order · Food' }

export default async function PublicTrackerPage({
  params, searchParams,
}: {
  params:       Promise<{ slug: string; id: string }>
  searchParams: Promise<{ token?: string }>
}) {
  const { slug, id } = await params
  const { token }    = await searchParams
  if (!token) notFound()

  const admin = createAdminClient() as any
  const { data: tenant } = await admin
    .from('tenants')
    .select('id, name, primary_color, logo_url')
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle()
  if (!tenant) notFound()

  const { data: order } = await admin
    .from('food_orders')
    .select('*, food_order_items(*)')
    .eq('id', id)
    .eq('tenant_id', tenant.id)
    .eq('tracking_token', token)
    .maybeSingle()
  if (!order) notFound()

  return (
    <PropertyShell
      tenant={tenant}
      title="Your order"
      back={
        <Link href={`/order/${slug}`} className="prop-ring inline-flex h-11 items-center gap-1.5 rounded-full px-2 text-[14px] font-semibold text-prop-text hover:bg-prop-soft">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to menu
        </Link>
      }
    >
      <PublicOrderTracker initial={order} slug={slug} token={token} />
    </PropertyShell>
  )
}
