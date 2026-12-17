import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Suspense } from 'react'
import { CalendarPlus, UserPlus } from 'lucide-react'

import { createAdminClient } from '@/lib/supabase/admin'
import { canSeeRevenue } from '@/lib/auth/revenue-access'
import { OccupancyCard } from '@/components/dashboard/occupancy-card'
import { RevenueCard } from '@/components/dashboard/revenue-card'
import { BookingsCard } from '@/components/dashboard/bookings-card'
import { AlertsCard } from '@/components/dashboard/alerts-card'
import { OccupancyChart } from '@/components/dashboard/occupancy-chart'
import { RecentBookings } from '@/components/dashboard/recent-bookings'
import { StatCardSkeleton } from '@/components/dashboard/stat-card-skeleton'
import { SetupChecklist } from '@/components/dashboard/setup-checklist'
import { AuxRevenueCard } from '@/components/dashboard/aux-revenue-card'
import { MinimalDashboardView } from '@/components/dashboard/minimal-dashboard-view'

export const metadata: Metadata = {
  title: 'Dashboard',
}

/** Time of day and date in Ghana (GMT all year), whatever the server's zone. */
function todayInGhana(now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Africa/Accra' }).format(now))
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const date = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Accra' }).format(now)
  return { greeting, date }
}

export default async function DashboardPage() {
  const headersList  = await headers()
  const tenantName   = headersList.get('x-tenant-name') ?? 'Your Property'
  const tenantId     = headersList.get('x-tenant-id')
  const tenantStatus = headersList.get('x-tenant-status')

  // Redirect new owners to onboarding if they haven't completed it yet.
  // Also catch the case where a user chose a paid plan during signup but closed
  // the browser before clicking "Subscribe" on the onboarding done screen.
  if (tenantId) {
    const admin = createAdminClient()
    const { data: tenant } = await admin
      .from('tenants')
      .select('onboarding_completed, selected_plan, selected_interval')
      .eq('id', tenantId)
      .single()

    if (tenant && !(tenant as any).onboarding_completed) {
      redirect('/onboarding')
    }

    const pendingPlan = (tenant as any)?.selected_plan as string | null | undefined
    if (pendingPlan && ['starter', 'growth'].includes(pendingPlan)) {
      const { data: activeSub } = await admin
        .from('tenant_subscriptions')
        .select('id')
        .eq('tenant_id', tenantId)
        .in('status', ['trialing', 'active', 'past_due'])
        .maybeSingle()
      if (!activeSub) {
        const iv = (tenant as any)?.selected_interval as string | null | undefined
        const billingQs = iv && ['monthly', 'quarterly', 'biannual', 'annual'].includes(iv)
          ? `&billing=${iv}`
          : ''
        redirect(`/settings/billing?autosubscribe=${pendingPlan}${billingQs}`)
      }
    }
  }

  if (tenantStatus === 'trial_expired') {
    return <MinimalDashboardView tenantName={tenantName} />
  }

  const today = todayInGhana()
  const showRevenue = canSeeRevenue((await headers()).get('x-tenant-role'))

  return (
    <div className="space-y-6">
      {/* ── Page header ──────────────────────────────────────────── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-medium text-text-secondary">
            {today.greeting} · {today.date}
          </p>
          <h1 className="mt-1 truncate font-display text-[28px] font-bold leading-tight tracking-[-0.03em] text-text-primary sm:text-[32px]">
            {tenantName}
          </h1>
        </div>
        <div className="flex shrink-0 gap-2">
          <Link
            href="/bookings/new"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-brand px-4 text-sm font-semibold text-brand-fg transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
          >
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            New booking
          </Link>
          <Link
            href="/occupants/new"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Add occupant
          </Link>
        </div>
      </div>

      {/* ── Onboarding checklist (hidden once all steps complete) ── */}
      <Suspense fallback={null}>
        <SetupChecklist />
      </Suspense>

      {/* ── KPI stat cards ───────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
        <Suspense fallback={<StatCardSkeleton />}>
          <OccupancyCard />
        </Suspense>
        {showRevenue && (
          <>
            <Suspense fallback={<StatCardSkeleton />}>
              <RevenueCard />
            </Suspense>
            <Suspense fallback={<StatCardSkeleton />}>
              <AuxRevenueCard />
            </Suspense>
          </>
        )}
        <Suspense fallback={<StatCardSkeleton />}>
          <BookingsCard />
        </Suspense>
        <Suspense fallback={<StatCardSkeleton />}>
          <AlertsCard />
        </Suspense>
      </div>

      {/* ── Charts + recent activity ─────────────────────────────── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Suspense
            fallback={
              <div className="skeleton h-64 w-full rounded-xl" />
            }
          >
            <OccupancyChart />
          </Suspense>
        </div>
        <div>
          <Suspense
            fallback={
              <div className="skeleton h-64 w-full rounded-xl" />
            }
          >
            <RecentBookings />
          </Suspense>
        </div>
      </div>
    </div>
  )
}
