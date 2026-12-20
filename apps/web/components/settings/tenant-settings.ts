import { createAdminClient } from '@/lib/supabase/admin'
import { getServerTenantId, getServerBusinessType } from '@/lib/auth/tenant'

/**
 * The tenant row the settings pages read. Same columns the old tabbed
 * /settings page selected, so every form gets exactly the data it had.
 */
export async function getSettingsTenant() {
  const tenantId = await getServerTenantId()
  if (!tenantId) return null

  const supabase = createAdminClient()
  const { data } = await (supabase
    .from('tenants') as any)
    .select(`
      id, name, slug, custom_domain,
      tagline, contact_phone, contact_email,
      address_line1, address_city, address_region, latitude, longitude, website_url,
      primary_color, accent_color, logo_url,
      currency, timezone, tin, is_vat_registered,
      sms_enabled, email_enabled, momo_enabled,
      inter_occupant_dm_enabled, roommate_matching_enabled,
      listed_publicly, online_booking_enabled, booking_payment_mode, hero_image_url,
      status, plan, trial_ends_at,
      bank_name, bank_branch, bank_account_name, bank_account_number,
      bank_swift_code, bank_instructions, bank_deposits_enabled,
      paystack_subaccount_code,
      daily_digest_enabled, daily_digest_time, daily_digest_channels,
      daily_digest_recipients, daily_digest_paused_until
    `)
    .eq('id', tenantId)
    .single()

  return data as any
}

export async function getPropertyNouns() {
  const isHotel = (await getServerBusinessType()) === 'hotel'
  return {
    isHotel,
    nounSingular: isHotel ? 'hotel' : 'hostel',
    nounCapitalized: isHotel ? 'Hotel' : 'Hostel',
  }
}
