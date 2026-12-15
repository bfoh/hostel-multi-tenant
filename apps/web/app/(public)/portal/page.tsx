import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { stayIsOver } from '@/lib/bookings/stay-over'
import { createAdminClient } from '@/lib/supabase/admin'
import { OccupantPortal } from '@/components/public/occupant-portal'

export async function generateMetadata(): Promise<Metadata> {
  const tenant = await getTenant()
  if (!tenant) return { title: 'My Booking' }
  return { title: `My Booking — ${tenant.name}` }
}

async function getTenant() {
  const headersList = await headers()
  const tenantId    = headersList.get('x-tenant-id')
  if (!tenantId) return null

  const supabase = createAdminClient()
  const { data } = await supabase
    .from('tenants')
    .select('id, slug, name, logo_url, primary_color, contact_phone')
    .eq('id', tenantId)
    .single()

  return data as {
    id: string; slug: string; name: string
    logo_url: string | null; primary_color: string | null; contact_phone: string | null
  } | null
}

async function resolveReviewToken(tenantId: string, token: string) {
  const supabase = createAdminClient()
  const { data: booking } = await supabase
    .from('bookings')
    .select('booking_ref, status, check_out_date, occupants(phone)')
    .eq('tenant_id', tenantId)
    .eq('review_token', token)
    .maybeSingle()

  if (!booking) return null
  const occ = Array.isArray(booking.occupants) ? booking.occupants[0] : booking.occupants
  if (!occ?.phone) return null
  // Same one-tap link is sent at confirmation and again at checkout — jump
  // straight to "Rate your stay" once it's actually over, otherwise land on
  // the booking overview (Local Guide is one tab away either way).
  return { ref: booking.booking_ref, phone: occ.phone, tab: stayIsOver(booking.status, (booking as { check_out_date?: string | null }).check_out_date) ? 'feedback' as const : 'booking' as const }
}

export default async function PortalPage({
  searchParams,
}: {
  searchParams: Promise<{ pay?: string; reviewToken?: string }>
}) {
  const tenant = await getTenant()
  if (!tenant) notFound()

  const { pay, reviewToken } = await searchParams
  const resolved = reviewToken ? await resolveReviewToken(tenant.id, reviewToken) : null

  return (
    <OccupantPortal
      tenant={{
        slug:       tenant.slug,
        name:       tenant.name,
        logoUrl:    tenant.logo_url,
        brandColor: tenant.primary_color ?? '#2563EB',
        phone:      tenant.contact_phone,
      }}
      payStatus={pay as 'success' | 'failed' | 'error' | undefined}
      initialRef={resolved?.ref}
      initialPhone={resolved?.phone}
      initialTab={resolved?.tab}
    />
  )
}
