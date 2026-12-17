import type { Metadata } from 'next'
import { createAdminClient } from '@/lib/supabase/admin'
import { getBookingFinancialSummary } from '@/lib/data/booking-finance'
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

  if (!memberships || memberships.length === 0) return []

  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()

  const results = await Promise.all(
    memberships.map(async (m) => {
      const tenant = m.tenants as any
      const tid    = tenant.id

      const [
        { data: rooms },
        { data: bookings },
        finance,
        { count: alertCount },
      ] = await Promise.all([
        supabase.from('rooms').select('id, status').eq('tenant_id', tid),
        supabase.from('bookings').select('id, status, payment_status').eq('tenant_id', tid).in('status', ['confirmed', 'pending_payment']),
        getBookingFinancialSummary(tid),
        supabase.from('anomaly_alerts').select('id', { count: 'exact', head: true }).eq('tenant_id', tid).in('severity', ['critical', 'warning']).gte('created_at', start),
      ])

      const totalRooms     = (rooms ?? []).length
      const availableRooms = (rooms ?? []).filter(r => r.status === 'available').length
      const occupancyRate  = totalRooms > 0 ? Math.round(((totalRooms - availableRooms) / totalRooms) * 100) : 0
      const activeBookings = (bookings ?? []).length
      const pendingPayments = (bookings ?? []).filter(b => b.payment_status === 'unpaid').length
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
        availableRooms,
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
  const supabase = createAdminClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return null

  const properties = await getPortfolioData(user.id)

  return <PortfolioView properties={properties} />
}
