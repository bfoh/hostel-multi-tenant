import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { Lock } from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { createAdminClient } from '@/lib/supabase/admin'
import { getServerTenantId, getServerBusinessType } from '@/lib/auth/tenant'
import { ListingSettingsForm } from '@/components/settings/listing-settings-form'
import { ListingPhotosCard } from '@/components/settings/listing-photos-card'
import { ListingCoverCard } from '@/components/settings/listing-cover-card'

export const metadata: Metadata = { title: 'Public listing' }

export default async function ListingSettingsPage() {
  const tenantId = await getServerTenantId()
  const callerRole = (await headers()).get('x-tenant-role')
  const isHotel = (await getServerBusinessType()) === 'hotel'
  const nounSingular = isHotel ? 'hotel' : 'hostel'

  // Managers can keep the listing's photos up to date; visibility, booking
  // and payment settings stay with the owner.
  const isOwner = callerRole === 'owner'
  if (!isOwner && callerRole !== 'manager') {
    return (
      <>
        <PageHeader title="Public listing" description={`How your ${nounSingular} appears on the Beddilo marketplace.`} />
        <EmptyState
          icon={<Lock />}
          title="Only the owner can manage the listing"
          description={`Ask the ${nounSingular} owner if something on your marketplace listing needs to change.`}
        />
      </>
    )
  }

  const admin = createAdminClient()
  const { data: tenant } = await admin
    .from('tenants')
    .select('slug, name, listed_publicly, online_booking_enabled, booking_payment_mode, address_city, address_region, paystack_subaccount_code, hero_image_url')
    .eq('id', tenantId ?? '')
    .single()

  const { data: categories } = await admin
    .from('room_categories')
    .select('id, name, base_rate, rate_unit, image_urls')
    .eq('tenant_id', tenantId ?? '')
    .eq('is_active', true)
    .order('sort_order')

  return (
    <>
      <PageHeader
        title="Public listing"
        description={`How your ${nounSingular} appears on the Beddilo marketplace, and how guests pay.`}
      />
      <div className="flex flex-col gap-6">
        {isOwner ? (
          <ListingSettingsForm
            slug={tenant?.slug ?? ''}
            initialListed={tenant?.listed_publicly ?? true}
            initialOnlineBookingEnabled={tenant?.online_booking_enabled ?? true}
            initialPaymentMode={(tenant?.booking_payment_mode as 'online' | 'pay_at_hostel') ?? 'online'}
            initialCity={tenant?.address_city ?? null}
            initialRegion={tenant?.address_region ?? null}
            hasPayoutAccount={!!tenant?.paystack_subaccount_code}
            categories={categories ?? []}
            isHotel={isHotel}
          />
        ) : (
          <Alert tone="info">
            You can update the listing&apos;s photos. Only the {nounSingular} owner can change its visibility, booking and payment settings.
          </Alert>
        )}

        <ListingCoverCard initialUrl={tenant?.hero_image_url ?? null} propertyName={tenant?.name ?? 'your property'} />

        <ListingPhotosCard
          hasPropertyPhoto={!!tenant?.hero_image_url}
          categories={(categories ?? []).map((c) => ({ id: c.id, name: c.name, photoCount: c.image_urls?.length ?? 0 }))}
        />
      </div>
    </>
  )
}
