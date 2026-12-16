import type { Metadata } from 'next'
import { coverFor } from '@/components/marketplace/stay-card'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { TrackView } from '@/components/analytics/track-view'
import { MapPin, Phone, Mail, Star, ArrowRight, ExternalLink, Users, BedDouble, Building2, Home, ImageOff } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { amenityIcon, amenityLabel } from '@/lib/amenity-icons'
import { stayTypeLabel, stayVertical, capacityLabel, roomTypeAvailability, displayName, displayPlace, listingLocation, listingInitials } from '@/lib/listing-display'
import { MarketplaceNav } from '@/components/marketplace/marketplace-nav'
import { MarketplaceFooter } from '@/components/marketplace/marketplace-footer'
import { PageHero } from '@/components/marketplace/page-hero'
import { ShareButton } from '@/components/public/share-button'
import { ListingGallery } from '@/components/public/listing-gallery'
import { Price, DealTag } from '@/components/public/price'
import { offerOn, todayISO } from '@/lib/pricing/rate-overrides'
import { loadTenantRateOverrides } from '@/lib/pricing/load-rate-overrides'
import { SITE_URL } from '@/lib/brand'
import { formatGHSPrice } from '@/lib/utils'
import { DEFAULT_SHARE_IMAGE, INDEX, jsonLd } from '@/lib/seo'

interface CmsContent {
  hero_heading?:    string | null
  hero_subheading?: string | null
  about_text?:      string | null
  amenities?:       string[]
  gallery_urls?:    string[]
  faqs?:            Array<{ q?: string | null; a?: string | null }>
}

interface OccupancyRow {
  category_id:   string
  free_beds:     number
  capacity:      number
  manual_status: string
}

// Read once per request, by the metadata and the page alike.
const getListing = cache(async (slug: string) => {
  const supabase = createAdminClient()

  const { data: tenant } = await supabase
    .from('tenants')
    .select('id, slug, name, tagline, logo_url, hero_image_url, primary_color, contact_phone, contact_email, address_line1, address_city, address_region, website_content, listed_publicly, status, business_type, accommodation_type, online_booking_enabled')
    .eq('slug', slug)
    .maybeSingle()

  if (!tenant || !tenant.listed_publicly || !['trial', 'active', 'trial_expired'].includes(tenant.status)) {
    return null
  }

  const [{ data: categoryRows }, { data: occupancy }, { data: testimonials }, overrides] = await Promise.all([
    supabase
      .from('room_categories')
      .select('id, name, type, base_rate, rate_unit, capacity, amenities, description, image_urls')
      .eq('tenant_id', tenant.id)
      .eq('is_active', true)
      .order('sort_order'),
    // Same free-bed counts the property's booking page shows.
    supabase
      .from('room_occupancy_v')
      .select('category_id, capacity, free_beds, manual_status')
      .eq('tenant_id', tenant.id),
    supabase
      .from('occupant_feedback')
      .select('overall_rating, comments, submitted_at, occupants(first_name, last_name)')
      .eq('tenant_id', tenant.id)
      .eq('status', 'approved')
      .eq('featured', true)
      .not('comments', 'is', null)
      .order('submitted_at', { ascending: false })
      .limit(6),
    loadTenantRateOverrides(tenant.id, supabase as any),
  ])

  // Today's price per room type, with any discount from Settings → Rates
  // (the same offer the booking page shows and the booking charges).
  const today = todayISO()
  const categories = (categoryRows ?? []).map((c) => ({ ...c, offer: offerOn(c.base_rate, c.id, today, overrides) }))

  const beds = new Map<string, { available: number; total: number }>()
  for (const row of (occupancy ?? []) as unknown as OccupancyRow[]) {
    const agg = beds.get(row.category_id) ?? { available: 0, total: 0 }
    agg.total += row.capacity
    if (row.manual_status !== 'maintenance' && row.manual_status !== 'blocked') agg.available += row.free_beds
    beds.set(row.category_id, agg)
  }

  return { tenant, categories, beds, testimonials: testimonials ?? [] }
})

/** The property page's address on the platform's own domain, whichever
 *  host served it. */
const listingUrl = (slug: string) => `${SITE_URL}/listing/${encodeURIComponent(slug)}`

/** The room type with the lowest price today (offers included). */
function cheapestOf<C extends { offer: { price: number } }>(categories: C[]): C | null {
  if (categories.length === 0) return null
  return categories.reduce((min, x) => (x.offer.price < min.offer.price ? x : min), categories[0])
}

/** "From GH₵5,500 per semester", or null with no rooms listed. */
function fromPrice(categories: Array<{ offer: { price: number }; rate_unit: string | null }>): string | null {
  const c = cheapestOf(categories)
  if (!c) return null
  return `From ${formatGHSPrice(c.offer.price)}${c.rate_unit ? ` per ${c.rate_unit}` : ''}`
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const result = await getListing(slug)
  if (!result) return { title: 'Property not found' }
  const { tenant, categories } = result
  const name = displayName(tenant.name)
  const place = listingLocation(tenant.address_city, tenant.address_region) || 'Ghana'
  const kind = stayTypeLabel(tenant.business_type, tenant.accommodation_type)
  const price = fromPrice(categories)
  const url = listingUrl(tenant.slug)
  const title = `${name}, ${place}`
  // Facts from the page: what it is, where, from how much.
  const description = [
    tenant.tagline?.trim(),
    `${kind} in ${place}.`,
    price && `Rooms ${price.charAt(0).toLowerCase()}${price.slice(1)}.`,
    'Book directly with the property.',
  ].filter(Boolean).join(' ')
  // The owner's own photo when there is one, otherwise the site's image.
  const images = tenant.hero_image_url ? [{ url: tenant.hero_image_url, alt: `${name}, ${place}` }] : [DEFAULT_SHARE_IMAGE]
  return {
    metadataBase: new URL(SITE_URL),
    title: { absolute: `${name} — ${kind} in ${displayPlace(tenant.address_city) ?? place} — Beddilo` },
    description,
    alternates: { canonical: url },
    robots: INDEX,
    openGraph: { type: 'website', locale: 'en_GH', siteName: 'Beddilo', url, title, description, images },
    twitter: { card: 'summary_large_image', title, description, images },
  }
}

const STAY_ICON = { hostel: BedDouble, hotel: Building2, apartment: Home } as const

export default async function ListingProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const result = await getListing(slug)
  if (!result) notFound()

  const { tenant, categories, beds, testimonials } = result
  const cms = (tenant.website_content ?? {}) as CmsContent
  const isHostel = tenant.business_type === 'hostel'
  const vertical = stayVertical(tenant.business_type, tenant.accommodation_type)
  const stayType = stayTypeLabel(tenant.business_type, tenant.accommodation_type)
  const StayIcon = STAY_ICON[vertical]
  const nounPlural = vertical === 'hostel' ? 'Hostels' : vertical === 'apartment' ? 'Apartments' : 'Hotels'
  const browseHref = (extra: Record<string, string> = {}) => {
    const qs = new URLSearchParams({ ...extra, ...(vertical === 'hostel' ? {} : { type: vertical }) }).toString()
    return qs ? `/browse?${qs}` : '/browse'
  }

  // Guests book on Beddilo itself (app/(public)/book/[slug]): never the
  // property's own domain, which may not exist or may never have been set
  // up, and which would take app users out to the browser.
  const bookUrl = `/book/${encodeURIComponent(tenant.slug)}`
  // Owners can pause online booking (Settings → Public Listing); the
  // booking page then shows nothing bookable, so don't send guests there.
  const bookingOpen = tenant.online_booking_enabled !== false && categories.length > 0

  // Shown in normal case (see displayName); links and lookups keep the stored values.
  const name = displayName(tenant.name)
  const city = displayPlace(tenant.address_city)
  const location = listingLocation(tenant.address_city, tenant.address_region)
  const fullAddress = [tenant.address_line1?.trim(), location].filter(Boolean).join(', ')

  // Gallery: the owner's property photo leads when set, followed by the CMS
  // gallery (or every room photo across categories as a fallback) — all
  // real, owner-uploaded images, no stock imagery.
  const roomPhotos = categories.flatMap((c) => c.image_urls ?? [])
  const baseGallery = cms.gallery_urls && cms.gallery_urls.length > 0 ? cms.gallery_urls : roomPhotos
  const gallery = (tenant.hero_image_url
    ? [tenant.hero_image_url, ...baseGallery.filter((u) => u !== tenant.hero_image_url)]
    : baseGallery
  ).slice(0, 9)

  // Amenities across all room types, plus any the owner listed on their site.
  const facilities = Array.from(new Set(
    [...categories.flatMap((c) => c.amenities ?? []), ...(cms.amenities ?? [])].map(amenityLabel),
  )).slice(0, 12)
  const faqs = (cms.faqs ?? []).filter((f) => f.q?.trim() && f.a?.trim())
  const cheapest = cheapestOf(categories)
  const lead = cms.hero_subheading || tenant.tagline

  // Structured data: only what the page itself shows (no ratings — there
  // are no aggregate reviews to back one).
  const pageUrl = listingUrl(tenant.slug)
  const price = fromPrice(categories)
  const lodgingLd = {
    '@context': 'https://schema.org',
    '@type': vertical === 'hostel' ? 'Hostel' : vertical === 'hotel' ? 'Hotel' : 'LodgingBusiness',
    '@id': `${pageUrl}#property`,
    name,
    url: pageUrl,
    ...(lead ? { description: lead } : {}),
    address: {
      '@type': 'PostalAddress',
      ...(tenant.address_line1?.trim() ? { streetAddress: tenant.address_line1.trim() } : {}),
      ...(city ? { addressLocality: city } : {}),
      ...(tenant.address_region ? { addressRegion: displayPlace(tenant.address_region) } : {}),
      addressCountry: 'GH',
    },
    ...(gallery.length > 0 ? { image: gallery.slice(0, 3) } : {}),
    ...(tenant.contact_phone ? { telephone: tenant.contact_phone } : {}),
    ...(price ? { priceRange: price } : {}),
    ...(facilities.length > 0
      ? { amenityFeature: facilities.map((f) => ({ '@type': 'LocationFeatureSpecification', name: f, value: true })) }
      : {}),
  }
  const crumbs = [
    { name: 'Home', url: `${SITE_URL}/` },
    { name: nounPlural, url: `${SITE_URL}${browseHref()}` },
    ...(tenant.address_region ? [{ name: tenant.address_region, url: `${SITE_URL}${browseHref({ region: tenant.address_region })}` }] : []),
    { name, url: pageUrl },
  ]
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: c.url })),
  }

  const sections = [
    { id: 'overview', label: 'Overview' },
    { id: 'rooms', label: 'Rooms & prices' },
    ...(facilities.length > 0 ? [{ id: 'amenities', label: 'Amenities' }] : []),
    ...(location ? [{ id: 'location', label: 'Location' }] : []),
    ...(faqs.length > 0 ? [{ id: 'good-to-know', label: 'Good to know' }] : []),
    ...(testimonials.length > 0 ? [{ id: 'reviews', label: 'Reviews' }] : []),
  ]


  const showHeroHeading = Boolean(cms.hero_heading && cms.hero_heading !== tenant.name && cms.hero_heading !== name)
  const hasOverview = showHeroHeading || Boolean(lead) || Boolean(cms.about_text) || Boolean(tenant.contact_phone || tenant.contact_email)

  const contactActions = (tenant.contact_phone || tenant.contact_email) && (
    <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
      {tenant.contact_phone && (
        <a
          href={`tel:${tenant.contact_phone.replace(/[^\d+]/g, '')}`}
          className="bd-btn-secondary bd-focus min-w-0 justify-start"
        >
          <Phone className="h-4 w-4 shrink-0 text-bd-violet" aria-hidden="true" />
          <span className="sr-only">Call </span>
          <span className="[overflow-wrap:anywhere]">{tenant.contact_phone}</span>
        </a>
      )}
      {tenant.contact_email && (
        <a
          href={`mailto:${tenant.contact_email}`}
          className="bd-btn-secondary bd-focus min-w-0 justify-start py-2"
        >
          <Mail className="h-4 w-4 shrink-0 text-bd-violet" aria-hidden="true" />
          <span className="sr-only">Email </span>
          <span className="min-w-0 [overflow-wrap:anywhere]">{tenant.contact_email}</span>
        </a>
      )}
    </div>
  )

  return (
    <div className="relative min-h-screen bg-white text-bd-ink antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(lodgingLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd) }} />

      <MarketplaceNav />
      <TrackView event="listing_view" vertical={vertical} slug={tenant.slug} />

      <main className="pb-12 lg:pb-20">
        {/* ── Hero — the homepage's slanted band carries the name; the
               photos (or the designed no-photo cover) sit on a white frame
               over its edge, like the homepage's search panel ────────── */}
        <PageHero
          id="property-heading"
          size="compact"
          title={<span className="[overflow-wrap:anywhere]">{name}</span>}
          lead={
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-white">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <StayIcon className="h-4 w-4 shrink-0" aria-hidden="true" /> {stayType}
              </span>
              {location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {location}
                </span>
              )}
            </span>
          }
        >
          <div className="rounded-[26px] bg-white p-1.5 shadow-[0_24px_48px_-20px_rgba(34,20,48,0.35),0_0_0_1px_rgba(34,20,48,0.06)] sm:rounded-[28px] sm:p-2">
            {gallery.length > 0 ? (
              <ListingGallery photos={gallery} name={name} />
            ) : (
              <>
                <NoPhotoCover slug={tenant.slug} rawName={tenant.name} name={name} logoUrl={tenant.logo_url} roomTypes={categories.length} />
                <p className="flex items-start gap-2 px-2.5 pb-1.5 pt-2.5 text-[13px] leading-snug text-bd-slate sm:px-3 sm:text-[14px]">
                  <ImageOff className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
                  No photos yet. Contact the property if you&apos;d like to see the rooms.
                </p>
              </>
            )}
          </div>
        </PageHero>

        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          {/* ── Breadcrumb, share and the way to the rooms ───────────── */}
          <div className="mt-4 flex items-center justify-between gap-3 sm:mt-5">
            <nav aria-label="Breadcrumb" className="min-w-0 text-[13px] text-bd-slate sm:text-[14px]">
              <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <li><Link href="/" className="bd-focus rounded font-medium text-bd-violet hover:underline">Home</Link></li>
                <li aria-hidden="true">›</li>
                <li><Link href={browseHref()} className="bd-focus rounded font-medium text-bd-violet hover:underline">{nounPlural}</Link></li>
                {tenant.address_region && (
                  <>
                    <li aria-hidden="true" className="hidden sm:block">›</li>
                    <li className="hidden sm:block">
                      <Link href={browseHref({ region: tenant.address_region })} className="bd-focus rounded font-medium text-bd-violet hover:underline">
                        {tenant.address_region}
                      </Link>
                    </li>
                  </>
                )}
                <li aria-hidden="true">›</li>
                <li aria-current="page" className="min-w-0 truncate">{name}</li>
              </ol>
            </nav>
            <div className="flex shrink-0 items-center gap-2">
              <ShareButton title={name} />
              {bookingOpen && (
                <a href="#rooms" className="bd-btn-primary bd-btn-sm bd-focus hidden min-h-[44px] sm:inline-flex lg:hidden">
                  See rooms <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          {/* ── Section links ─────────────────────────────────────── */}
          <nav
            aria-label="On this page"
            className="sticky z-30 -mx-4 mt-4 border-b border-bd-ink/[0.08] bg-white/95 px-4 backdrop-blur-md sm:-mx-6 sm:px-6"
            style={{ top: 'calc(4rem + env(safe-area-inset-top))' }}
          >
            <ul className="mp-no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-2">
              {sections.map((s) => (
                <li key={s.id} className="shrink-0">
                  <a href={`#${s.id}`} className="bd-chip bd-focus h-11 px-4 font-medium sm:h-10">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-7 gap-10 sm:mt-9 lg:flex">
            {/* ── Main column ─────────────────────────────────────── */}
            <div className="min-w-0 flex-1">
              <section id="overview" aria-labelledby="overview-heading" className={`scroll-mt-36 space-y-5 ${hasOverview ? 'mb-12 sm:mb-14' : ''}`}>
                <h2 id="overview-heading" className="sr-only">Overview</h2>
                {showHeroHeading && (
                  <p className="font-display text-[20px] font-bold leading-snug tracking-[-0.02em] text-bd-ink sm:text-[22px]">{cms.hero_heading}</p>
                )}
                {lead && <p className="max-w-2xl text-[17px] leading-relaxed text-bd-ink">{lead}</p>}
                {cms.about_text && (
                  <div>
                    <h3 className="bd-h3">About this {isHostel ? 'hostel' : vertical === 'apartment' ? 'property' : 'hotel'}</h3>
                    <p className="mt-2 max-w-2xl whitespace-pre-line text-[16px] leading-relaxed text-bd-slate">{cms.about_text}</p>
                  </div>
                )}
                {contactActions && (
                  <div id="contact" className="scroll-mt-36">
                    <h3 className="mb-3 text-[15px] font-semibold text-bd-ink">Contact the property</h3>
                    {contactActions}
                  </div>
                )}
              </section>

              <div className="space-y-12 sm:space-y-14">
                {/* Rooms & prices */}
                <section id="rooms" aria-labelledby="rooms-heading" className="scroll-mt-36">
                  <h2 id="rooms-heading" className="font-display text-[24px] font-bold leading-[1.1] tracking-[-0.03em] text-bd-ink sm:text-[30px]">
                    Rooms &amp; prices
                  </h2>
                  {categories.length === 0 ? (
                    <p className="bd-panel mt-4 px-5 py-6 text-[15px] text-bd-slate">No rooms are listed yet — check back soon.</p>
                  ) : (
                    <>
                      {!bookingOpen && (
                        <p className="bd-panel mt-4 px-5 py-4 text-[15px] leading-snug text-bd-ink">
                          {name} isn&apos;t taking online bookings right now. Contact the property to ask about a room.
                        </p>
                      )}
                      <ul className="mt-4 space-y-4 sm:mt-5">
                        {categories.map((c) => {
                          const photo = c.image_urls?.[0]
                          const capacity = capacityLabel(c.capacity, tenant.business_type)
                          const availability = roomTypeAvailability(beds.get(c.id), tenant.business_type)
                          const soldOut = availability?.tone === 'full'
                          const amenities = (c.amenities ?? []).map(amenityLabel)
                          return (
                            <li key={c.id} className="bd-card flex flex-col gap-2 p-2 sm:flex-row sm:gap-3">
                              {photo && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={photo}
                                  alt={`${c.name} at ${name}`}
                                  loading="lazy"
                                  decoding="async"
                                  className="aspect-[16/9] w-full shrink-0 rounded-[18px] bg-bd-lilac object-cover sm:aspect-auto sm:w-52 lg:w-56"
                                />
                              )}
                              <div className="flex min-w-0 flex-1 flex-col px-2.5 pb-2.5 pt-2 sm:px-3 sm:pt-3">
                                <h3 className="font-display text-[19px] font-bold leading-snug tracking-[-0.02em] text-bd-ink [overflow-wrap:anywhere] sm:text-[20px]">{c.name}</h3>
                                {capacity && (
                                  <p className="mt-1 inline-flex items-center gap-1.5 text-[14px] text-bd-slate">
                                    <Users className="h-4 w-4 shrink-0" aria-hidden="true" /> {capacity}
                                  </p>
                                )}
                                {c.description && (
                                  <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-bd-slate">{c.description}</p>
                                )}
                                {amenities.length > 0 && (
                                  <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Room amenities">
                                    {amenities.slice(0, 4).map((a) => (
                                      <li key={a} className="rounded-full bg-bd-lilac px-2.5 py-1 text-[13px] font-medium text-bd-ink">{a}</li>
                                    ))}
                                    {amenities.length > 4 && (
                                      <li className="px-1 py-1 text-[13px] text-bd-slate">+{amenities.length - 4} more</li>
                                    )}
                                  </ul>
                                )}

                                {/* Price with its unit; availability said once, beside the button */}
                                <div className="mt-auto pt-4">
                                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-bd-ink/[0.07] pt-4">
                                    <div className="min-w-0">
                                      <Price amount={c.offer.price} was={c.offer.was} unit={c.rate_unit} size="lg" />
                                      {c.offer.deal && <div className="mt-1.5"><DealTag deal={c.offer.deal} /></div>}
                                      {availability && bookingOpen && !soldOut && (
                                        <p className="mt-1 inline-flex items-center gap-1.5 whitespace-nowrap text-[14px] font-semibold text-bd-success">
                                          <span className="h-2 w-2 shrink-0 rounded-full bg-current" aria-hidden="true" />
                                          {availability.label}
                                        </p>
                                      )}
                                    </div>
                                    {bookingOpen && (soldOut ? (
                                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[15px] font-semibold text-bd-slate">
                                        <span className="h-2 w-2 shrink-0 rounded-full ring-[1.5px] ring-inset ring-current" aria-hidden="true" />
                                        Fully booked
                                      </span>
                                    ) : (
                                      <a
                                        href={`${bookUrl}?room=${encodeURIComponent(c.id)}`}
                                        className="bd-btn-primary bd-focus w-full shrink-0 sm:w-auto"
                                      >
                                        {isHostel ? 'Select room' : 'Check availability'}
                                        <span className="sr-only">: {c.name}</span>
                                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                      </a>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                      {bookingOpen && (
                        <p className="mt-4 px-1 text-[13px] leading-snug text-bd-slate">
                          You&apos;ll choose your {isHostel ? 'room and stay' : 'dates'} and pay on {name}&apos;s booking page.
                        </p>
                      )}
                    </>
                  )}
                </section>

                {facilities.length > 0 && (
                  <section id="amenities" aria-labelledby="amenities-heading" className="scroll-mt-36">
                    <h2 id="amenities-heading" className="font-display text-[24px] font-bold leading-[1.1] tracking-[-0.03em] text-bd-ink sm:text-[30px]">Amenities</h2>
                    <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:mt-5 sm:grid-cols-3">
                      {facilities.map((f) => {
                        const Icon = amenityIcon(f)
                        return (
                          <li key={f} className="flex items-center gap-3 text-[15px] text-bd-ink">
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-bd-lilac" aria-hidden="true">
                              <Icon className="h-[18px] w-[18px] text-bd-ink" />
                            </span>
                            <span className="min-w-0 [overflow-wrap:anywhere]">{f}</span>
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                )}

                {location && (
                  <section id="location" aria-labelledby="location-heading" className="scroll-mt-36">
                    <h2 id="location-heading" className="font-display text-[24px] font-bold leading-[1.1] tracking-[-0.03em] text-bd-ink sm:text-[30px]">Location</h2>
                    <div className="bd-panel mt-4 p-5 sm:mt-5 sm:p-6">
                      <p className="flex items-start gap-3 text-[16px] font-medium text-bd-ink">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white" aria-hidden="true">
                          <MapPin className="h-[18px] w-[18px] text-bd-violet" />
                        </span>
                        <span className="min-w-0 pt-2 [overflow-wrap:anywhere]">{fullAddress}</span>
                      </p>
                      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${tenant.name}, ${fullAddress}`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bd-btn-secondary bd-focus"
                        >
                          View on map <ExternalLink className="h-4 w-4" aria-hidden="true" />
                          <span className="sr-only">(opens Google Maps in a new tab)</span>
                        </a>
                        {tenant.address_city && (
                          <Link href={browseHref({ city: tenant.address_city })} className="bd-btn-secondary bd-focus">
                            More {nounPlural.toLowerCase()} in {city}
                          </Link>
                        )}
                      </div>
                    </div>
                  </section>
                )}

                {faqs.length > 0 && (
                  <section id="good-to-know" aria-labelledby="faq-heading" className="scroll-mt-36">
                    <h2 id="faq-heading" className="font-display text-[24px] font-bold leading-[1.1] tracking-[-0.03em] text-bd-ink sm:text-[30px]">Good to know</h2>
                    <div className="bd-card mt-4 divide-y divide-bd-ink/[0.07] overflow-hidden sm:mt-5">
                      {faqs.map((f, i) => (
                        <details key={i} className="group px-5">
                          <summary className="bd-focus flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-3 py-3 text-[16px] font-semibold text-bd-ink [&::-webkit-details-marker]:hidden">
                            {f.q}
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-bd-lilac text-[18px] leading-none text-bd-violet transition-transform group-open:rotate-45 motion-reduce:transition-none" aria-hidden="true">+</span>
                          </summary>
                          <p className="whitespace-pre-line pb-5 text-[15px] leading-relaxed text-bd-slate">{f.a}</p>
                        </details>
                      ))}
                    </div>
                  </section>
                )}

                {/* Guest reviews — real, staff-moderated occupant_feedback,
                    never the platform's own marketplace reviews. */}
                {testimonials.length > 0 && (
                  <section id="reviews" aria-labelledby="reviews-heading" className="scroll-mt-36">
                    <h2 id="reviews-heading" className="font-display text-[24px] font-bold leading-[1.1] tracking-[-0.03em] text-bd-ink sm:text-[30px]">What residents say</h2>
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:mt-5 sm:grid-cols-2">
                      {testimonials.map((t, i) => {
                        const occ = Array.isArray(t.occupants) ? t.occupants[0] : t.occupants
                        return (
                          <figure key={i} className="bd-card p-6">
                            <div className="flex items-center gap-0.5 text-bd-peach-700" role="img" aria-label={`Rated ${t.overall_rating} out of 5`}>
                              {Array.from({ length: 5 }).map((_, s) => (
                                <Star
                                  key={s}
                                  className={`h-4 w-4 ${s < t.overall_rating ? 'fill-current' : 'opacity-30'}`}
                                  aria-hidden="true"
                                />
                              ))}
                            </div>
                            <blockquote className="mt-3 text-[16px] leading-relaxed text-bd-ink">&ldquo;{t.comments}&rdquo;</blockquote>
                            <figcaption className="mt-3 text-[14px] font-semibold text-bd-slate">
                              {occ ? `${occ.first_name} ${occ.last_name.charAt(0)}.` : 'Resident'}
                            </figcaption>
                          </figure>
                        )
                      })}
                    </div>
                  </section>
                )}
              </div>
            </div>

            {/* ── Sidebar ───────────────────────────────────────────── */}
            <aside className="mt-12 w-full shrink-0 lg:mt-0 lg:w-[340px]">
              <div className="space-y-4 lg:sticky" style={{ top: 'calc(8.5rem + env(safe-area-inset-top))' }}>
                {cheapest && (
                  <div className="bd-card hidden p-6 shadow-[0_24px_48px_-28px_rgba(34,20,48,0.35)] lg:block">
                    <Price amount={cheapest.offer.price} was={cheapest.offer.was} unit={cheapest.rate_unit} from size="lg" />
                    {cheapest.offer.deal && <DealTag deal={cheapest.offer.deal} className="mt-2" />}
                    <p className="mt-1.5 text-[14px] text-bd-slate">
                      {categories.length} room type{categories.length === 1 ? '' : 's'} · {stayType.toLowerCase()}
                    </p>
                    {bookingOpen ? (
                      <a href="#rooms" className="bd-btn-primary bd-focus mt-5 w-full">
                        See rooms &amp; prices
                      </a>
                    ) : (
                      <p className="bd-panel mt-4 px-4 py-3 text-[14px] text-bd-ink">Online booking is paused — contact the property.</p>
                    )}
                  </div>
                )}

                <div className="bd-panel p-6">
                  <h2 className="font-display text-[17px] font-bold tracking-[-0.02em] text-bd-ink">Already have a room here?</h2>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-bd-slate">
                    If {name} sent you login details, sign in to your {isHostel ? 'student' : 'guest'} portal.
                  </p>
                  <Link href="/login" className="bd-btn-secondary bd-focus mt-4 w-full">
                    Sign in
                  </Link>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </main>

      {/* ── Phone booking bar — price + next step always in reach ── */}
      {cheapest && (
        <div
          className="fixed inset-x-0 bottom-0 z-40 border-t border-bd-ink/10 bg-white/95 px-4 pt-3 backdrop-blur-md lg:hidden"
          style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <Price amount={cheapest.offer.price} was={cheapest.offer.was} unit={cheapest.rate_unit} from />
            <a
              href={bookingOpen ? '#rooms' : contactActions ? '#contact' : '#rooms'}
              className="bd-btn-primary bd-focus shrink-0"
            >
              {bookingOpen ? 'See rooms' : 'Contact'}
            </a>
          </div>
        </div>
      )}

      <MarketplaceFooter />
      {/* Room for the fixed phone booking bar below the footer. */}
      {cheapest && <div className="h-20 bg-bd-lilac lg:hidden" aria-hidden="true" />}
    </div>
  )
}

/* Designed cover for a property with no photos, matching the StayCard's
   no-photo cover (components/marketplace/stay-card.tsx): the same four
   brand colourings (coverFor from stay-card.tsx), so a property
   keeps its colour from card to page. The logo's bed slot with the
   initials lying in it, or the owner's logo on a white tile. */
function NoPhotoCover({ slug, rawName, name, logoUrl, roomTypes }: {
  slug: string
  rawName: string
  name: string
  logoUrl: string | null
  roomTypes: number
}) {
  const c = coverFor(slug)
  return (
    <div
      role="img"
      aria-label={`${name}: no photos yet`}
      className={`relative grid aspect-[16/10] place-items-center overflow-hidden rounded-[20px] sm:aspect-[16/7] lg:aspect-[32/9] ${logoUrl ? 'bg-bd-lilac' : c.bg}`}
    >
      {logoUrl ? (
        <span className="flex h-24 max-w-[60%] items-center justify-center overflow-hidden rounded-3xl bg-white p-4 shadow-[0_1px_4px_rgba(34,20,48,0.12)] sm:h-32" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoUrl} alt="" decoding="async" className="max-h-full max-w-full object-contain" />
        </span>
      ) : (
        <span
          aria-hidden="true"
          className={`-mt-[4%] flex h-[84px] w-[208px] items-center gap-3 rounded-full py-2 pl-2.5 pr-5 shadow-[0_18px_36px_-16px_rgba(34,20,48,0.55)] sm:h-[112px] sm:w-[280px] sm:gap-4 sm:py-2.5 sm:pl-3 sm:pr-7 ${c.slot}`}
        >
          <span className="aspect-[5/4] h-full shrink-0 rounded-full bg-bd-peach" />
          <span className={`flex-1 text-center font-display text-[36px] font-bold tracking-[-0.03em] sm:text-[48px] ${c.initials}`}>
            {listingInitials(rawName)}
          </span>
        </span>
      )}
      {roomTypes > 0 && (
        <span className={`absolute bottom-3 left-4 text-[12px] font-medium sm:bottom-4 sm:left-5 sm:text-[13px] ${logoUrl ? 'text-bd-slate' : c.note}`} aria-hidden="true">
          {roomTypes} room type{roomTypes === 1 ? '' : 's'}
        </span>
      )}
    </div>
  )
}
