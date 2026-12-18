import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { ArrowLeft, Lock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { MarketplaceNav } from '@/components/marketplace/marketplace-nav'
import { MarketplaceFooter } from '@/components/marketplace/marketplace-footer'
import { PropertyTheme } from '@/components/ui/property-theme'
import { PropertyLogo } from '@/components/public/property-shell'
import { BookingRooms } from '@/components/public/booking-rooms'
import { getBookableCategories, whatsappHref } from '@/lib/booking/public-rooms'
import { displayName, listingLocation, stayTypeLabel } from '@/lib/listing-display'
import { checkoutMode } from '@/lib/booking/checkout-mode'
import { EmbedRoot } from '@/components/public/embed-bridge'

/**
 * Booking on Beddilo itself: gh-hostels.com/book/<slug>.
 *
 * The marketplace's "Select room" buttons come here, so a guest books on the
 * platform whether or not the property has a website of its own (or one that
 * was never set up), and stays inside the iOS and Android apps. Paystack
 * also returns guests here after paying (api/public/[slug]/pay/callback),
 * including guests who booked on a property's own site — so the page serves
 * any property whose account is in good standing, listed on the marketplace
 * or not. The booking itself goes through the same flow and API as the
 * property's own /book page. With ?embed=1 it is the booking widget that
 * owners put on their own websites (public/widget.js).
 */

export const dynamic = 'force-dynamic'

const OPEN_STATUSES = ['trial', 'active', 'trial_expired']

const getProperty = cache(async (slug: string) => {
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return null
  const { data } = await createAdminClient()
    .from('tenants')
    .select(
      'id, slug, name, logo_url, hero_image_url, primary_color, contact_phone, contact_email, address_line1, address_city, address_region, business_type, accommodation_type, listed_publicly, online_booking_enabled, roommate_matching_enabled, status, is_active, booking_payment_mode, paystack_subaccount_code',
    )
    .eq('slug', slug)
    .maybeSingle()
  if (!data || data.is_active === false || !OPEN_STATUSES.includes(data.status)) return null
  return data
})

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const tenant = await getProperty(slug)
  if (!tenant) return { title: 'Property not found', robots: { index: false } }
  const name = displayName(tenant.name)
  return {
    title: `Book ${name}`,
    description: `Choose a room and book ${name} on Beddilo.`,
    // The listing page is the one to index; this is a step in booking.
    robots: { index: false, follow: true },
  }
}

export default async function MarketplaceBookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ room?: string; embed?: string }>
}) {
  const [{ slug }, { room, embed }] = await Promise.all([params, searchParams])
  const tenant = await getProperty(slug)
  if (!tenant) notFound()

  // Owner-paused online booking shows the "contact the property" state.
  const categories = tenant.online_booking_enabled === false ? [] : await getBookableCategories(tenant.id)

  const name = displayName(tenant.name)
  const location = listingLocation(tenant.address_city, tenant.address_region)
  const address = [tenant.address_line1?.trim(), location].filter(Boolean).join(', ')
  const stayType = stayTypeLabel(tenant.business_type, tenant.accommodation_type)
  const brandColor = tenant.primary_color ?? '#6240E3'
  const listingHref = `/listing/${encodeURIComponent(tenant.slug)}`
  const heading = 'font-display text-[26px] font-bold leading-[1.1] tracking-[-0.03em] text-bd-ink sm:text-[32px]'
  const contactLink =
    'prop-ring inline-flex min-h-[44px] min-w-0 items-center gap-2 rounded-full text-[15px] font-semibold text-prop-text underline-offset-4 hover:underline'
  const roomsTenant = {
    id: tenant.id,
    name,
    slug: tenant.slug,
    brandColor,
    contactPhone: tenant.contact_phone,
    contactEmail: tenant.contact_email,
    roommateMatching: tenant.roommate_matching_enabled ?? false,
    businessType: tenant.business_type,
    checkoutMode: checkoutMode(tenant),
  }

  // Inside the booking widget on the property's own website
  // (public/widget.js): just the booking, no marketplace menu or footer.
  // Which sites may frame it is set in middleware (frame-ancestors).
  if (embed === '1') {
    return (
      <PropertyTheme color={tenant.primary_color}>
      <EmbedRoot className="bg-white px-4 pb-6 pt-5 text-bd-ink antialiased sm:px-6">
        <p className="font-display text-[16px] font-bold tracking-[-0.01em] text-bd-ink">
          Book {name}
          {location && <span className="font-sans font-normal text-bd-slate"> · {location}</span>}
        </p>
        <div className="mt-4">
          <BookingRooms
            headingClassName="font-display text-[22px] font-bold leading-[1.1] tracking-[-0.03em] text-bd-ink sm:text-[26px]"
            categories={categories}
            initialCategoryId={room ?? null}
            tenant={roomsTenant}
            embedded
          />
        </div>
        <p className="mt-8 flex items-center justify-center gap-1.5 text-[13px] text-bd-slate">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          Secure booking by{' '}
          <a href="https://gh-hostels.com" target="_blank" rel="noopener noreferrer" className="prop-ring rounded font-semibold text-bd-ink hover:underline">
            Beddilo
          </a>
        </p>
      </EmbedRoot>
      </PropertyTheme>
    )
  }

  // On Beddilo's own site the booking wears Beddilo violet, like the
  // listing it comes from; the property's colour shows on its tile. (The
  // widget on the property's own website above uses the property colour.)
  return (
    <PropertyTheme color={null}>
      <div className="relative min-h-screen bg-white text-bd-ink antialiased">
        <MarketplaceNav />

        <main className="pb-16 sm:pb-24">
          {/* ── The property being booked: a quiet header, no band ── */}
          <header className="border-b border-bd-ink/[0.07]">
            <div className="mx-auto max-w-6xl px-4 pb-6 pt-5 sm:px-6 sm:pb-8 sm:pt-8">
              {tenant.listed_publicly && (
                <Link href={listingHref} className={`${contactLink} -ml-1 mb-3 px-1 text-[14px] text-bd-slate sm:mb-4`}>
                  <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Back to {name}
                </Link>
              )}
              <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
                <div className="flex min-w-0 items-center gap-4">
                  {tenant.hero_image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element -- owner-uploaded image on our storage
                    <img
                      src={tenant.hero_image_url}
                      alt=""
                      className="h-16 w-16 shrink-0 rounded-2xl bg-bd-lilac object-cover ring-1 ring-bd-ink/10 sm:h-[72px] sm:w-[72px]"
                    />
                  ) : (
                    <PropertyTheme color={tenant.primary_color}>
                      <PropertyLogo name={tenant.name} logoUrl={tenant.logo_url} />
                    </PropertyTheme>
                  )}
                  <div className="min-w-0">
                    <h1
                      id="book-heading"
                      className="font-display text-[26px] font-bold leading-[1.1] tracking-[-0.03em] text-bd-ink [overflow-wrap:anywhere] sm:text-[34px]"
                    >
                      Book {name}
                    </h1>
                    {(stayType || address) && (
                      <p className="mt-1 flex items-start gap-1.5 text-[15px] leading-snug text-bd-slate">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="[overflow-wrap:anywhere]">{[stayType, address].filter(Boolean).join(' · ')}</span>
                      </p>
                    )}
                  </div>
                </div>

                {(tenant.contact_phone || tenant.contact_email) && (
                  <div className="flex flex-wrap gap-x-5 md:shrink-0">
                    {tenant.contact_phone && (
                      <a href={`tel:${tenant.contact_phone}`} className={contactLink}>
                        <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                        Call
                      </a>
                    )}
                    {tenant.contact_phone && (
                      <a href={whatsappHref(tenant.contact_phone)} target="_blank" rel="noopener noreferrer" className={contactLink}>
                        <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        WhatsApp
                      </a>
                    )}
                    {tenant.contact_email && (
                      <a href={`mailto:${tenant.contact_email}`} className={contactLink}>
                        <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                        Email
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </header>

          <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12">
            <BookingRooms
              headingClassName={heading}
              categories={categories}
              initialCategoryId={room ?? null}
              tenant={roomsTenant}
            />
          </div>
        </main>

        <MarketplaceFooter />
      </div>
    </PropertyTheme>
  )
}
