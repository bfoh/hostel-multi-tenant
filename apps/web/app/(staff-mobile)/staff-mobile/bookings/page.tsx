import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getBookings } from '@/lib/data/bookings'
import { BookingList } from '@/components/mobile-portal/booking-list'
import { AMOUNT_ROLES } from '@/components/mobile-portal/amount-roles'
import { MobilePageTitle } from '@/components/owner-mobile/mobile-shell'

export const metadata: Metadata = { title: 'Bookings · Staff' }
export const dynamic = 'force-dynamic'

const FILTERS = ['all', 'today', 'in_house', 'upcoming', 'owes', 'past'] as const

export default async function StaffMobileBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ show?: string }>
}) {
  // ?show=today etc. only picks the starting filter chip (links from Today).
  const { show } = await searchParams
  const requested = FILTERS.find((f) => f === show)
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const h        = await headers()
  const tenantId = h.get('x-tenant-id')
  if (!tenantId) redirect('/login')

  const bookings = (await getBookings()) as any[]
  // Guest prices and balances: front desk, money and admin roles only.
  const role = h.get('x-tenant-role') ?? ''
  const showAmounts = AMOUNT_ROLES.includes(role)
  // Housekeepers plan around rooms turning over today, so they start there.
  const defaultFilter = requested ?? (role === 'housekeeper' ? 'today' : 'all')

  return (
    <>
      <MobilePageTitle
        title="Bookings"
        description={bookings.length === 1 ? '1 recent reservation' : `${bookings.length} recent reservations`}
      />
      <BookingList key={defaultFilter} bookings={bookings} showAmounts={showAmounts} defaultFilter={defaultFilter} />
    </>
  )
}
