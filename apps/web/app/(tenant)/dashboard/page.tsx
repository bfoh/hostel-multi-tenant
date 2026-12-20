import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Suspense } from 'react'
import { CalendarPlus, SprayCan, UserPlus } from 'lucide-react'

import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { PhoneWelcome } from '@/components/dashboard/phone-welcome'
import { canSeeRevenue } from '@/lib/auth/revenue-access'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { DashboardStats, DashboardStatsSkeleton } from '@/components/dashboard/dashboard-stats'
import { OccupancyChart, OccupancyChartSkeleton } from '@/components/dashboard/occupancy-chart'
import { RecentBookings, RecentBookingsSkeleton } from '@/components/dashboard/recent-bookings'
import { TodayDesk, TodayDeskSkeleton } from '@/components/dashboard/today-desk'
import { SetupChecklist } from '@/components/dashboard/setup-checklist'
import { MinimalDashboardView } from '@/components/dashboard/minimal-dashboard-view'
import { MyTasksToday, MyTasksTodaySkeleton } from '@/components/dashboard/my-tasks-today'

export const metadata: Metadata = {
  title: 'Home',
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
  const role = (await headers()).get('x-tenant-role')
  const showRevenue = canSeeRevenue(role)
  const { data: { user } } = await (await createClient()).auth.getUser()
  const fullName = (user?.user_metadata?.full_name as string | undefined)?.trim()
  const firstName = fullName ? fullName.split(/\s+/)[0] : null

  // Presentation by role: a housekeeper's home is their cleaning list, with
  // no booking money and no front-desk buttons. Same reads as /housekeeping.
  if (role === 'housekeeper') {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title={`${today.greeting}`}
          description={today.date}
          actions={
            <Button asChild variant="secondary" leadingIcon={<SprayCan />}>
              <Link href="/housekeeping">All rooms</Link>
            </Button>
          }
        />
        <Suspense fallback={<MyTasksTodaySkeleton />}>
          <MyTasksToday />
        </Suspense>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Phones: a welcome card and shortcuts. Wider: the page header. */}
      <PhoneWelcome greeting={today.greeting} date={today.date} firstName={firstName} showMoney={showRevenue} />
      {/* The property name is in the top bar (phone) and the sidebar (desktop), so the title is the greeting */}
      <PageHeader
        className="max-sm:hidden"
        title={today.greeting}
        description={today.date}
        actions={
          // Phones: a full-width pair of equal buttons
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <Button asChild variant="secondary" leadingIcon={<UserPlus />}>
              <Link href="/occupants/new">Add occupant</Link>
            </Button>
            <Button asChild leadingIcon={<CalendarPlus />}>
              <Link href="/bookings/new">New booking</Link>
            </Button>
          </div>
        }
      />

      {/* Key numbers; takings only for owners and managers */}
      <Suspense fallback={<DashboardStatsSkeleton />}>
        <DashboardStats showRevenue={showRevenue} />
      </Suspense>

      {/* Setup steps or the listing-photos callout (hidden once done) */}
      <Suspense fallback={null}>
        <SetupChecklist />
      </Suspense>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5 lg:items-start">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-3">
          <Suspense fallback={<TodayDeskSkeleton />}>
            <TodayDesk />
          </Suspense>
          <Suspense fallback={<OccupancyChartSkeleton />}>
            <OccupancyChart />
          </Suspense>
        </div>
        <div className="min-w-0 lg:col-span-2">
          <Suspense fallback={<RecentBookingsSkeleton />}>
            <RecentBookings />
          </Suspense>
        </div>
      </div>
    </div>
  )
}
