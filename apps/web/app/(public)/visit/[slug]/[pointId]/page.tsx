import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/admin'
import { readPublicConfig, type RevenuePointType } from '@/lib/walkin-pricing'
import { GymFlow } from '@/components/public/visit/gym-flow'
import { LaundryFlow } from '@/components/public/visit/laundry-flow'
import { SportsFlow } from '@/components/public/visit/sports-flow'
import { PropertyShell } from '@/components/public/property-shell'
import { Store } from 'lucide-react'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Pay' }

interface PageProps {
  params: Promise<{ slug: string; pointId: string }>
}

export default async function VisitPage({ params }: PageProps) {
  const { slug, pointId } = await params
  const supabase = createAdminClient()

  const { data: tenant } = await supabase
    .from('tenants')
    .select('id, name, slug, logo_url, primary_color, contact_phone')
    .eq('slug', slug)
    .single()

  if (!tenant) notFound()

  const { data: pointRaw } = await supabase
    .from('revenue_points')
    .select('id, name, type, is_active, public_enabled, public_config')
    .eq('id', pointId)
    .eq('tenant_id', tenant.id)
    .single()
  const point = pointRaw as any

  if (!point || !point.is_active || !point.public_enabled) notFound()

  const type = point.type as RevenuePointType

  // Restaurant flows reuse the existing food-ordering portal.
  if (type === 'restaurant' || type === 'cafeteria') {
    redirect(`/order/${slug}`)
  }

  const config = readPublicConfig(type, point.public_config)
  if (!config) {
    return (
      <Shell tenant={tenant} pointName={point.name}>
<Notice title="Pay at the counter">This service doesn&apos;t take online payment yet. Please pay at the counter.</Notice>
      </Shell>
    )
  }

  if (config.kind === 'gym') {
    return (
      <Shell tenant={tenant} pointName={point.name}>
        <GymFlow
          slug={slug}
          pointId={pointId}
          pointName={point.name}
          dayPassPrice={config.day_pass_price}
          includes={config.includes ?? []}
        />
      </Shell>
    )
  }

  if (config.kind === 'laundry') {
    return (
      <Shell tenant={tenant} pointName={point.name}>
        <LaundryFlow
          slug={slug}
          pointId={pointId}
          pointName={point.name}
          ratePerKg={config.rate_per_kg}
          minCharge={config.min_charge}
          turnaroundHours={config.turnaround_hours}
        />
      </Shell>
    )
  }

  if (config.kind === 'sports') {
    if (!config.courts || config.courts.length === 0) {
      return (
        <Shell tenant={tenant} pointName={point.name}>
<Notice title="Pay at the counter">No courts are set up for online booking yet. Please pay at the counter.</Notice>
        </Shell>
      )
    }
    return (
      <Shell tenant={tenant} pointName={point.name}>
        <SportsFlow
          slug={slug}
          pointId={pointId}
          pointName={point.name}
          courts={config.courts}
          minMinutes={config.min_minutes}
        />
      </Shell>
    )
  }

  return (
    <Shell tenant={tenant} pointName={point.name}>
<Notice title="Coming soon">Paying online for {point.name} is coming soon. Please pay at the counter for now.</Notice>
    </Shell>
  )
}

function Shell({
  tenant,
  pointName,
  children,
}: {
  tenant: { name: string; logo_url: string | null; primary_color: string | null }
  pointName: string
  children: React.ReactNode
}) {
  return (
    <PropertyShell tenant={tenant} title={pointName}>
      {children}
    </PropertyShell>
  )
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[20px] bg-white px-6 py-10 text-center ring-1 ring-bd-ink/[0.08]">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-prop-soft text-prop-text" aria-hidden="true">
        <Store className="h-6 w-6" />
      </span>
      <h2 className="mt-4 font-display text-[20px] font-bold text-bd-ink">{title}</h2>
      <p className="mx-auto mt-1 max-w-sm text-[15px] leading-relaxed text-bd-slate">{children}</p>
    </div>
  )
}
