import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { headers } from 'next/headers'
import { Phone, Mail, MapPin, MessageCircle } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { BookingRooms } from '@/components/public/booking-rooms'
import { getBookableCategories, whatsappHref } from '@/lib/booking/public-rooms'
import { PropertyTheme } from '@/components/ui/property-theme'
import { PropertyLogo } from '@/components/public/property-shell'
import { BeddiloMark } from '@/components/brand/beddilo-logo'
import { amenityIcon, amenityLabel } from '@/lib/amenity-icons'
import { checkoutMode } from '@/lib/booking/checkout-mode'

export const dynamic = 'force-dynamic'
export const revalidate = 0

// Dynamic metadata per hostel
export async function generateMetadata(): Promise<Metadata> {
  const tenant = await getTenantFromRequest()
  if (!tenant) return { title: 'Book a Room' }

  return {
    title: { absolute: `Book a Room — ${tenant.name}` },
    description:
      tenant.tagline ??
      `Book accommodation at ${tenant.name}. Check availability and reserve your room online.`,
    openGraph: {
      title: `${tenant.name} — Book a Room`,
      description: tenant.tagline ?? `Book accommodation at ${tenant.name}.`,
      images: tenant.logo_url ? [{ url: tenant.logo_url }] : [],
    },
  }
}

interface CmsContent {
  hero_heading?: string | null
  hero_subheading?: string | null
  about_text?: string | null
  amenities?: string[]
  gallery_urls?: string[]
  faqs?: { q: string; a: string }[]
}

interface TenantRow {
  id: string
  slug: string
  name: string
  tagline: string | null
  logo_url: string | null
  hero_image_url: string | null
  primary_color: string | null
  contact_phone: string | null
  contact_email: string | null
  address_line1: string | null
  address_city: string | null
  address_region: string | null
  website_url: string | null
  website_content: CmsContent
  roommate_matching_enabled?: boolean
  online_booking_enabled: boolean
  business_type: string | null
  booking_payment_mode: string | null
  paystack_subaccount_code: string | null
}

async function getTenantFromRequest(): Promise<TenantRow | null> {
  const headersList = await headers()
  const tenantId = headersList.get('x-tenant-id')
  if (!tenantId) return null

  const supabase = createAdminClient()
  const { data } = await supabase
    .from('tenants')
    .select(
      'id, slug, name, tagline, logo_url, hero_image_url, primary_color, contact_phone, contact_email, address_line1, address_city, address_region, website_url, website_content, roommate_matching_enabled, online_booking_enabled, business_type, booking_payment_mode, paystack_subaccount_code'
    )
    .eq('id', tenantId)
    .single()

  return data as TenantRow | null
}

export default async function PublicBookingPage({
  searchParams,
}: {
  searchParams: Promise<{ room?: string }>
}) {
  const { room } = await searchParams
  const tenant = await getTenantFromRequest()
  if (!tenant) notFound()

  // Owner-paused online booking: rooms stay configured, but nothing shows
  // as bookable until they turn this back on in Settings → Public Listing —
  // reuses the existing "no rooms available" empty state below as-is.
  const categories =
    tenant.online_booking_enabled === false ? [] : await getBookableCategories(tenant.id)
  // The property's own colour leads its own site (decision 16), contrast-
  // guarded by <PropertyTheme>; Beddilo violet when it hasn't set one.
  const brandColor = tenant.primary_color ?? '#6240E3'
  const cms: CmsContent = tenant.website_content ?? {}
  const address = [tenant.address_line1, tenant.address_city, tenant.address_region].filter(Boolean).join(', ')
  const title = cms.hero_heading?.trim() || tenant.name
  const lead = cms.hero_subheading ?? tenant.tagline ?? null
  const heading = 'font-display text-[26px] font-bold leading-[1.1] tracking-[-0.03em] text-bd-ink sm:text-[32px]'
  const contactLink =
    'prop-ring inline-flex min-h-[44px] min-w-0 items-center gap-2 rounded-full text-[15px] font-semibold text-prop-text underline-offset-4 hover:underline'

  return (
    <PropertyTheme color={tenant.primary_color}>
      <div className="flex min-h-screen flex-col bg-white text-bd-ink antialiased">
        {/* A thin rule in the property's colour: its presence without a gradient */}
        <div className="h-1 bg-prop" aria-hidden="true" />

        {/* ── Header — the property's own name, logo and ways to reach it ── */}
        <header className="border-b border-bd-ink/[0.07]">
          <div className="mx-auto max-w-6xl px-4 pb-6 pt-6 sm:px-6 sm:pb-10 sm:pt-12">
            <div className="flex items-start gap-4 sm:gap-5">
              <PropertyLogo name={tenant.name} logoUrl={tenant.logo_url} />
              <div className="min-w-0 flex-1">
                {title !== tenant.name && (
                  <p className="text-[14px] font-medium text-bd-slate">{tenant.name}</p>
                )}
                <h1
                  id="property-heading"
                  className="font-display text-[28px] font-bold leading-[1.08] tracking-[-0.035em] text-bd-ink [overflow-wrap:anywhere] [text-wrap:balance] sm:text-[44px]"
                >
                  {title}
                </h1>
                {lead && (
                  <p className="mt-2 max-w-2xl text-[16px] leading-relaxed text-bd-slate sm:text-[18px]">{lead}</p>
                )}
              </div>
            </div>

            {(address || tenant.contact_phone || tenant.contact_email) && (
              <div className="mt-3 flex flex-wrap items-center gap-x-5 sm:ml-[68px] sm:mt-5 sm:gap-x-6">
                {address && (
                  <span className="flex min-h-[44px] basis-full items-center gap-2 text-[15px] text-bd-slate sm:basis-auto">
                    <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {address}
                  </span>
                )}
                {tenant.contact_phone && (
                  <a href={`tel:${tenant.contact_phone}`} className={contactLink}>
                    <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {tenant.contact_phone}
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
                    <span className="truncate">{tenant.contact_email}</span>
                  </a>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 sm:px-6 sm:pb-24">
          {/* The owner's own cover photo, when they have uploaded one. */}
          {tenant.hero_image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={tenant.hero_image_url}
              alt={`${tenant.name}`}
              className="mt-6 aspect-[16/9] w-full rounded-[20px] bg-bd-lilac object-cover sm:mt-8 sm:aspect-[21/8] sm:rounded-[24px]"
            />
          )}

          <div className="space-y-14 pt-8 sm:space-y-20 sm:pt-12">
            {/* Room booking */}
            <BookingRooms
              headingClassName={heading}
              categories={categories}
              initialCategoryId={room ?? null}
              tenant={{
                id: tenant.id,
                name: tenant.name,
                slug: tenant.slug,
                brandColor,
                contactPhone: tenant.contact_phone,
                contactEmail: tenant.contact_email,
                roommateMatching: tenant.roommate_matching_enabled ?? false,
                businessType: tenant.business_type,
                checkoutMode: checkoutMode(tenant),
              }}
            />

            {/* About */}
            {cms.about_text && (
              <section aria-labelledby="about-heading" className="grid gap-4 border-t border-bd-ink/[0.08] pt-10 sm:pt-14 lg:grid-cols-[1fr_2fr] lg:gap-16">
                <h2 id="about-heading" className={heading}>About {tenant.name}</h2>
                <p className="max-w-3xl whitespace-pre-line text-[16px] leading-relaxed text-bd-ink/85 sm:text-[17px]">{cms.about_text}</p>
              </section>
            )}

            {/* Facilities: a plain list, the icon only as a cue */}
            {cms.amenities && cms.amenities.length > 0 && (
              <section aria-labelledby="amenities-heading" className="grid gap-6 border-t border-bd-ink/[0.08] pt-10 sm:pt-14 lg:grid-cols-[1fr_2fr] lg:gap-16">
                <h2 id="amenities-heading" className={heading}>Facilities</h2>
                <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                  {cms.amenities.map((a) => {
                    const Icon = amenityIcon(a)
                    return (
                      <li key={a} className="flex items-center gap-3 text-[16px] text-bd-ink">
                        <Icon className="h-5 w-5 shrink-0 text-bd-slate" aria-hidden="true" />
                        {amenityLabel(a)}
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}

            {/* Gallery: the first photo large, the rest beside it */}
            {cms.gallery_urls && cms.gallery_urls.length > 0 && (
              <section aria-labelledby="gallery-heading" className="border-t border-bd-ink/[0.08] pt-10 sm:pt-14">
                <h2 id="gallery-heading" className={heading}>Photos</h2>
                <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
                  {cms.gallery_urls.map((url, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={i}
                      src={url}
                      alt={`${tenant.name} photo ${i + 1}`}
                      className={`w-full rounded-2xl bg-bd-lilac object-cover ${
                        i === 0 ? 'col-span-2 row-span-2 aspect-[4/3] sm:aspect-auto sm:h-full' : 'aspect-[4/3]'
                      }`}
                      loading="lazy"
                      decoding="async"
                    />
                  ))}
                </div>
              </section>
            )}

            {/* FAQ */}
            {cms.faqs && cms.faqs.length > 0 && (
              <section aria-labelledby="faq-heading" className="grid gap-4 border-t border-bd-ink/[0.08] pt-10 sm:pt-14 lg:grid-cols-[1fr_2fr] lg:gap-16">
                <h2 id="faq-heading" className={heading}>Questions</h2>
                <div className="border-t border-bd-ink/10 lg:border-t-0">
                  {cms.faqs.map((faq, i) => (
                    <details key={i} className="bd-accordion">
                      <summary className="prop-ring rounded-lg">{faq.q}</summary>
                      <p className="bd-accordion-body whitespace-pre-line">{faq.a}</p>
                    </details>
                  ))}
                </div>
              </section>
            )}
          </div>
        </main>

        {/* ── Footer: the property first, Beddilo quietly ─────────────── */}
        <footer className="border-t border-bd-ink/[0.07] bg-bd-lilac/50">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-[14px] text-bd-slate sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="flex items-center gap-2">
              <BeddiloMark className="h-5 w-5" variant="small" title="" />
              <span>
                {tenant.name} · Powered by <span className="font-semibold text-bd-ink">Beddilo</span>
              </span>
            </p>
            {tenant.contact_phone && (
              <p>
                Questions? Call or WhatsApp{' '}
                <a
                  href={whatsappHref(tenant.contact_phone)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="prop-ring inline-flex min-h-[44px] items-center rounded-full font-semibold text-prop-text underline underline-offset-4"
                >
                  {tenant.contact_phone}
                </a>
              </p>
            )}
          </div>
        </footer>
      </div>
    </PropertyTheme>
  )
}
