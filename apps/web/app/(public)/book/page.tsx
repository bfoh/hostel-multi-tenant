import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { headers } from 'next/headers'
import { Phone, Mail, MapPin, ChevronDown } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { BookingRooms } from '@/components/public/booking-rooms'
import { getBookableCategories, whatsappHref } from '@/lib/booking/public-rooms'
import { PageHero } from '@/components/marketplace/page-hero'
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
  // The property's own colour, kept for its initial tile; Beddilo Violet
  // when it hasn't set one. Actions use Beddilo Violet (DESIGN.md §6).
  const brandColor = tenant.primary_color ?? '#6240E3'
  const cms: CmsContent = tenant.website_content ?? {}
  const address = [tenant.address_line1, tenant.address_city, tenant.address_region].filter(Boolean).join(', ')
  const heading = 'font-display text-[24px] font-bold leading-[1.1] tracking-[-0.03em] text-bd-ink sm:text-[30px]'
  const contactLink =
    'bd-focus inline-flex min-h-[44px] min-w-0 items-center gap-2 rounded-full px-1 text-[15px] font-medium text-bd-violet underline-offset-4 hover:underline'

  return (
    <div className="min-h-screen bg-white text-bd-ink antialiased">
      {/* ── Header — the property's own name and logo on the slanted band ── */}
      <header>
        <PageHero
          size="compact"
          id="property-heading"
          title={cms.hero_heading ?? tenant.name}
          lead={cms.hero_subheading ?? tenant.tagline ?? undefined}
        >
          <div className="bd-card overflow-hidden shadow-[0_24px_48px_-30px_rgba(34,20,48,0.45)]">
            {/* The owner's own cover photo, when they have uploaded one. */}
            {tenant.hero_image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={tenant.hero_image_url}
                alt={`${tenant.name}`}
                className="aspect-[16/9] w-full bg-bd-lilac object-cover sm:aspect-[21/9]"
              />
            )}
            <div className="flex items-start gap-4 p-4 sm:items-center sm:p-6">
              {tenant.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={tenant.logo_url}
                  alt=""
                  className="h-14 w-14 shrink-0 rounded-2xl bg-white object-contain p-1 ring-1 ring-bd-ink/10"
                />
              ) : (
                <div
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl font-display text-2xl font-bold text-white"
                  style={{ backgroundColor: brandColor }}
                  aria-hidden="true"
                >
                  {tenant.name[0]}
                </div>
              )}

              {/* Contact strip */}
              <div className="flex min-w-0 flex-1 flex-col gap-x-5 sm:flex-row sm:flex-wrap sm:items-center">
                {address && (
                  <span className="flex min-h-[44px] items-center gap-2 px-1 text-[15px] text-bd-slate">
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
                {tenant.contact_email && (
                  <a href={`mailto:${tenant.contact_email}`} className={contactLink}>
                    <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{tenant.contact_email}</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </PageHero>
      </header>

      <main className="mx-auto max-w-6xl space-y-16 px-4 pb-16 pt-12 sm:space-y-20 sm:px-6 sm:pb-24 sm:pt-16">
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
          <section aria-labelledby="about-heading" className="grid gap-4 lg:grid-cols-[1fr_2fr] lg:gap-16">
            <h2 id="about-heading" className={heading}>About {tenant.name}</h2>
            <p className="max-w-3xl whitespace-pre-line text-[16px] leading-relaxed text-bd-ink/85 sm:text-[17px]">{cms.about_text}</p>
          </section>
        )}

        {/* Amenities */}
        {cms.amenities && cms.amenities.length > 0 && (
          <section aria-labelledby="amenities-heading" className="bd-panel px-5 py-8 sm:px-10 sm:py-12">
            <h2 id="amenities-heading" className={heading}>Facilities</h2>
            <ul className="mt-6 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              {cms.amenities.map((a) => {
                const Icon = amenityIcon(a)
                return (
                  <li key={a} className="flex items-center gap-3 text-[15px] font-medium text-bd-ink">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-bd-ink/[0.08]">
                      <Icon className="h-[18px] w-[18px] text-bd-ink" aria-hidden="true" />
                    </span>
                    {amenityLabel(a)}
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {/* Gallery */}
        {cms.gallery_urls && cms.gallery_urls.length > 0 && (
          <section aria-labelledby="gallery-heading">
            <h2 id="gallery-heading" className={heading}>Photos</h2>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
              {cms.gallery_urls.map((url, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={i}
                  src={url}
                  alt={`${tenant.name} photo ${i + 1}`}
                  className="aspect-[4/3] w-full rounded-[20px] bg-bd-lilac object-cover"
                  loading="lazy"
                  decoding="async"
                />
              ))}
            </div>
          </section>
        )}

        {/* FAQ */}
        {cms.faqs && cms.faqs.length > 0 && (
          <section aria-labelledby="faq-heading" className="grid gap-6 lg:grid-cols-[1fr_2fr] lg:gap-16">
            <h2 id="faq-heading" className={heading}>Questions</h2>
            <div className="bd-card divide-y divide-bd-ink/[0.08] px-5 sm:px-6">
              {cms.faqs.map((faq, i) => (
                <details key={i} className="group">
                  <summary className="bd-focus flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-3 rounded-xl py-3 text-[16px] font-semibold text-bd-ink [&::-webkit-details-marker]:hidden">
                    {faq.q}
                    <ChevronDown
                      className="h-5 w-5 shrink-0 text-bd-slate transition-transform group-open:rotate-180 motion-reduce:transition-none"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="pb-5 text-[15px] leading-relaxed text-bd-slate">{faq.a}</p>
                </details>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* ── Footer ───────────────────────────────────────────────── */}
      <footer className="bg-bd-plum py-10 text-white">
        <div className="mx-auto max-w-6xl px-4 text-center text-[14px] text-white/75 sm:px-6">
          <p>
            {tenant.name} · Powered by <span className="font-semibold text-white">Beddilo</span>
          </p>
          {tenant.contact_phone && (
            <p className="mt-2">
              Questions? Call or WhatsApp{' '}
              <a
                href={whatsappHref(tenant.contact_phone)}
                target="_blank"
                rel="noopener noreferrer"
                className="bd-focus-on-dark inline-flex min-h-[44px] items-center rounded-full font-semibold text-white underline underline-offset-4"
              >
                {tenant.contact_phone}
              </a>
            </p>
          )}
        </div>
      </footer>
    </div>
  )
}
