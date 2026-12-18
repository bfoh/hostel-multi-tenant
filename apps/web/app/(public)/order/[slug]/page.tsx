import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Utensils } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { getTodaysMenu } from '@/lib/food/menu'
import { PublicMenuGrid } from '@/components/public/food/public-menu-grid'
import { PropertyShell } from '@/components/public/property-shell'

export const metadata: Metadata = { title: "Today's menu" }

export default async function PublicMenuPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const admin = createAdminClient() as any

  const { data: tenant } = await admin
    .from('tenants')
    .select('id, name, primary_color, logo_url, food_orders_enabled, tagline')
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle()
  if (!tenant) notFound()

  if (!tenant.food_orders_enabled) {
    return (
      <PropertyShell tenant={tenant} title="Food ordering" width="wide">
        <div className="rounded-[20px] bg-white px-6 py-12 text-center ring-1 ring-bd-ink/[0.08]">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-prop-soft text-prop-text" aria-hidden="true">
            <Utensils className="h-6 w-6" />
          </span>
          <h2 className="mt-4 font-display text-[20px] font-bold text-bd-ink">Online ordering isn&apos;t available</h2>
          <p className="mx-auto mt-1 max-w-sm text-[15px] text-bd-slate">{tenant.name} hasn&apos;t turned on food ordering yet.</p>
        </div>
      </PropertyShell>
    )
  }

  const { categories, items } = await getTodaysMenu(tenant.id)

  return (
    <PropertyShell
      tenant={tenant}
      title="Today's menu"
      description="Add what you'd like, then choose dine in, takeaway or order ahead."
      width="wide"
    >
      <PublicMenuGrid slug={slug} categories={categories} items={items} />
    </PropertyShell>
  )
}
