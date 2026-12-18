import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/admin'
import { getServerTenantId } from '@/lib/auth/tenant'
import { SelfCheckinQR } from '@/components/settings/self-checkin-qr'
import { PageHeader } from '@/components/ui/page-header'

export const metadata: Metadata = { title: 'Self check-in' }

export default async function SelfCheckinSettingsPage() {
  const tenantId = await getServerTenantId()
  if (!tenantId) redirect('/login')

  const admin = createAdminClient()
  const { data: tenant } = await admin
    .from('tenants')
    .select('slug, name, logo_url, primary_color, contact_phone')
    .eq('id', tenantId)
    .single()

  if (!tenant) redirect('/dashboard')

  const headersList = await headers()
  const host = headersList.get('host') ?? 'localhost:3000'
  const proto = host.includes('localhost') ? 'http' : 'https'
  const checkinUrl = `${proto}://${host}/checkin/${tenant.slug}`

  return (
    <div>
      <PageHeader
        title="Self check-in"
        description="Print this QR code for the front desk. Guests scan it, fill in their details, photograph their Ghana Card and pay online. Staff then confirm the booking."
      />

      <SelfCheckinQR
        checkinUrl={checkinUrl}
        hostelName={tenant.name}
        logoUrl={tenant.logo_url}
        primaryColor={tenant.primary_color}
        contactPhone={tenant.contact_phone}
      />
    </div>
  )
}
