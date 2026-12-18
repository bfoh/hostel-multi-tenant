import type { Metadata } from 'next'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { canSeeRevenue } from '@/lib/auth/revenue-access'
import { getBookingFinancialSummary } from '@/lib/data/booking-finance'
import Link from 'next/link'
import { PageHeader } from '@/components/ui/page-header'
import { ErrorState } from '@/components/ui/error-state'
import { Button } from '@/components/ui/button'
import { PortfolioView, type PropertySummary } from './_components/portfolio-view'

export const metadata: Metadata = { title: 'Portfolio' }

async function getPortfolioData(userId: string): Promise<PropertySummary[]> {
  const supabase = createAdminClient()

  // All tenants this user is a member of
  const { data: memberships } = await supabase
    .from('tenant_members')
    .select('tenant_id, role, tenants(id, name, slug, address_city, address_region, status)')
    .eq('user_id', userId)
    .eq('is_active', true)

  // Takings are for owners and managers: leave out properties where this
  // person is only staff.
  const managed = (memberships ?? []).filter((m) => canSeeRevenue(m.role) && m.tenants)
  if (managed.length === 0) return []

  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()

  const results = await Promise.all(
    managed.map(async (m) => {
      const tenant = m.tenants as any
      const tid    = tenant.id

      const [
        { data: rooms },
        { data: bookings },
        finance,
        { count: alertCount },
      ] = await Promise.all([
        supabase.from('rooms').select('id, status').eq('tenant_id', tid),
        supabase.from('bookings').select('id, status, payment_status').eq('tenant_id', tid).in('status', ['pending_payment', 'confirmed', 'checked_in']),
        getBookingFinancialSummary(tid),
        supabase.from('anomaly_alerts').select('id', { count: 'exact', head: true }).eq('tenant_id', tid).in('severity', ['critical', 'warning']).gte('created_at', start),
      ])

      const totalRooms     = (rooms ?? []).length
      // Same rule as the dashboard: only rooms with a guest in them are
      // occupied. Reserved, dirty and repair rooms used to count too.
      const occupiedRooms  = (rooms ?? []).filter(r => r.status === 'occupied').length
      const occupancyRate  = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0
      // Checked-in guests are active too; they used to be left out.
      const activeBookings = (bookings ?? []).length
      const pendingPayments = (bookings ?? []).filter(b => b.payment_status === 'unpaid' || b.payment_status === 'partial').length
      const revenueThisMonth = finance.mtd_recognized

      return {
        id:               tenant.id,
        name:             tenant.name,
        slug:             tenant.slug,
        address_city:     tenant.address_city,
        address_region:   tenant.address_region,
        status:           tenant.status,
        role:             m.role,
        totalRooms,
        occupiedRooms,
        occupancyRate,
        activeBookings,
        revenueThisMonth,
        pendingPayments,
        openAlerts:       alertCount ?? 0,
      } as PropertySummary
    })
  )

  return results
}

export default async function PortfolioPage() {
  // The signed-in person comes from their own session. The service-role
  // client has no session, so asking it always returned no user and the
  // page was blank for everyone.
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Never render a blank page: the layout normally redirects first, but if
  // the session is gone show a way back instead of nothing.
  if (!user) {
    return (
      <PortfolioFrame>
        <ErrorState
          title="Your session has ended"
          description="Sign in again to see your properties."
          retry={
            <Button asChild variant="secondary" size="sm">
              <Link href="/login?next=/portfolio">Sign in</Link>
            </Button>
          }
        />
      </PortfolioFrame>
    )
  }

  let properties: PropertySummary[]
  try {
    properties = await getPortfolioData(user.id)
  } catch {
    return (
      <PortfolioFrame>
        <ErrorState
          title="Your properties didn’t load"
          description="Reload the page. If it keeps happening, contact support."
        />
      </PortfolioFrame>
    )
  }

  return <PortfolioView properties={properties} />
}

function PortfolioFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full">
      <PageHeader title="Portfolio" description="Every property you manage, side by side." />
      <div className="rounded-lg border border-border bg-surface">{children}</div>
    </div>
  )
}
