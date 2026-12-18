import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { Image as ImageIcon } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { ListingSettingsForm } from '@/components/settings/listing-settings-form'
import { ListRow } from '@/components/ui/list-row'
import { MobilePageTitle, MobileGroup } from '@/components/owner-mobile/mobile-shell'

export const metadata: Metadata = { title: 'Listing · Owner' }
export const dynamic = 'force-dynamic'

export default async function OwnerMobileListingPage() {
  const h        = await headers()
  const tenantId = h.get('x-tenant-id')
  const nounSingular = h.get('x-tenant-business-type') === 'hotel' ? 'hotel' : 'hostel'

  const admin = createAdminClient()
  const { data: tenant } = await admin
    .from('tenants')
    .select('slug, listed_publicly, online_booking_enabled, booking_payment_mode, address_city, address_region, paystack_subaccount_code')
    .eq('id', tenantId ?? '')
    .single()

  const { data: categories } = await admin
    .from('room_categories')
    .select('id, name, base_rate, rate_unit')
    .eq('tenant_id', tenantId ?? '')
    .eq('is_active', true)
    .order('sort_order')

  return (
    <div className="flex flex-col gap-6">
      <MobilePageTitle
        className="mb-0"
        title="Listing"
        description={`How your ${nounSingular} appears to guests on the marketplace`}
      />

      <MobileGroup>
        <ListRow
          href="/rooms/categories"
          leading={<ImageIcon />}
          title="Room types and photos"
          subtitle="Rates and the photos guests see"
        />
      </MobileGroup>

      {/* Text links in the form ("View your public listing", "Edit prices") get a 44 px tap height.
          The save rule is stated once, by the form's own save bar.
          On the phone the Prices list sits flat in its card (no box inside a box);
          requested in the form itself so this override can go. */}
      <div className="flex flex-col gap-3 [&_a]:min-h-11 [&_div.overflow-hidden.rounded-md.border:has(>ul.divide-y)]:rounded-none [&_div.overflow-hidden.rounded-md.border:has(>ul.divide-y)]:border-x-0 [&_div.overflow-hidden.rounded-md.border:has(>ul.divide-y)_li]:px-0">
        <ListingSettingsForm
          slug={tenant?.slug ?? ''}
          initialListed={tenant?.listed_publicly ?? true}
          initialOnlineBookingEnabled={tenant?.online_booking_enabled ?? true}
          initialPaymentMode={(tenant?.booking_payment_mode as 'online' | 'pay_at_hostel') ?? 'online'}
          initialCity={tenant?.address_city ?? null}
          initialRegion={tenant?.address_region ?? null}
          hasPayoutAccount={!!tenant?.paystack_subaccount_code}
          categories={categories ?? []}
        />
      </div>
    </div>
  )
}
