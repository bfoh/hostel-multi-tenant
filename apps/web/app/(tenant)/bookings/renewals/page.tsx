import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { PageHeader } from '@/components/ui/page-header'
import { RenewalClient } from '@/components/bookings/renewal-client'

export const metadata: Metadata = { title: 'Renewals' }

export default async function RenewalsPage() {
  const supabase = await createTenantAdminClientFromHeaders()
  const today    = new Date().toISOString().slice(0, 10)
  const in30     = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)

  const headersList = await headers()
  const tenantId    = headersList.get('x-tenant-id')
  let paystackReady = false
  if (tenantId) {
    const { data: t } = await supabase
      .from('tenants')
      .select('paystack_subaccount_code')
      .eq('id', tenantId)
      .single()
    paystackReady = !!process.env.PAYSTACK_SECRET_KEY && !!t?.paystack_subaccount_code
  }

  const { data: expiring } = await supabase
    .from('bookings')
    .select(`
      id, booking_ref, status, check_in_date, check_out_date,
      rate_per_unit, rate_unit, final_amount, paid_amount,
      occupants(first_name, last_name, phone, email),
      rooms(room_number, block, room_categories(name))
    `)
    .in('status', ['confirmed', 'checked_in'])
    .gte('check_out_date', today)
    .lte('check_out_date', in30)
    .order('check_out_date')

  const count = expiring?.length ?? 0

  return (
    <div>
      <PageHeader
        title="Renewals"
        description={
          count > 0
            ? `${count} stay${count === 1 ? '' : 's'} ending in the next 30 days. Renew them or send a reminder.`
            : 'Stays ending in the next 30 days.'
        }
        breadcrumbs={[{ label: 'Bookings', href: '/bookings' }, { label: 'Renewals' }]}
      />
      <RenewalClient initialBookings={expiring ?? []} paystackEnabled={paystackReady} />
    </div>
  )
}
