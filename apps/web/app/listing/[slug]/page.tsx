import type { Metadata } from 'next'
import { NoPhotoCover } from '@/components/marketplace/stay-card'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { TrackView } from '@/components/analytics/track-view'
import { MapPin, Phone, Mail, Star, ExternalLink, Users, BedDouble, Building2, Home, BadgeCheck, Receipt, CreditCard, Wallet, Navigation } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { amenityIcon, amenityLabel } from '@/lib/amenity-icons'
import { stayTypeLabel, stayVertical, capacityLabel, roomTypeAvailability, displayName, displayPlace, listingLocation } from '@/lib/listing-display'
import { inGhana, mapsDirectionsUrl, mapsPinUrl, storedPin } from '@/lib/map-location'
import { MarketplaceNav } from '@/components/marketplace/marketplace-nav'
import { MarketplaceFooter } from '@/components/marketplace/marketplace-footer'
import { ShareButton } from '@/components/public/share-button'
import { ListingGallery } from '@/components/public/listing-gallery'
import { ListingPhoto } from '@/components/public/listing-photo'
import { Price, DealTag } from '@/components/public/price'
import { getBookableCategories } from '@/lib/booking/public-rooms'
import { SITE_URL } from '@/lib/brand'
import { formatGHSPrice } from '@/lib/utils'
import { DEFAULT_SHARE_IMAGE, INDEX, jsonLd } from '@/lib/seo'
import { browseHref as landingHref } from '@/lib/browse-paths'

interface CmsContent {
  hero_heading?:    string | null
  hero_subheading?: string | null
  about_text?:      string | null
  amenities?:       string[]
  gallery_urls?:    string[]
  faqs?:            Array<{ q?: string | null; a?: string | null }>
}

// Read once per request, by the metadata and the page alike.
const getListing = cache(async (slug: string) => {
  const supabase = createAdminClient()

  const { data: tenant } = await supabase
    .from('tenants')
    .select('id, slug, name, tagline, logo_url, hero_image_url, primary_color, contact_phone, contact_email, address_line1, address_city, address_region, latitude, longitude, website_content, listed_publicly, status, business_type, accommodation_type, online_booking_enabled')
    .eq('slug', slug)
    .maybeSingle()

  if (!tenant || !tenant.listed_publicly || !['trial', 'active', 'trial_expired'].includes(tenant.status)) {
    return null
  }

  const [bookable, { data: testimonials }] = await Promise.all([
    // The same rooms, prices (offers included) and free-bed counts the
    // booking page uses, including properties whose own system manages
    // their rooms (lib/booking/public-rooms.ts).
    getBookableCategories(tenant.id),
    supabase
      .from('occupant_feedback')
      .select('overall_rating, comments, submitted_at, occupants(first_name, last_name)')
      .eq('tenant_id', tenant.id)
      .eq('status', 'approved')
      .eq('featured', true)
      .not('comments', 'is', null)
      .order('submitted_at', { ascending: false })
      .limit(6),
  ])

  const categories = bookable.map(({ available: _a, total: _t, rate_overrides: _r, calendar: _c, ...c }) => c)
  const beds = new Map(bookable.map((c) => [c.id, { available: c.available, total: c.total }]))

  return { tenant, categories, beds, testimonials: testimonials ?? [] }
})

/** The property page's address on the platform's own domain, whichever
 *  host served it. */
const listingUrl = (slug: string) => `${SITE_URL}/listing/${encodeURIComponent(slug)}`

/** An owner's line as a sentence: trimmed, with a full stop when it has no
 *  closing punctuation, so the generated words after it don't run on
 *  ("…football pitch Student hostel in Accra"). */
function sentence(text: string | null | undefined): string | null {
  const t = text?.trim()
  if (!t) return null
  return /[.!?…]$/.test(t) ? t : `${t}.`
}

/** A Ghana phone number in international form (+233…), or null when it
 *  isn't one: structured data should not carry a number nobody can dial. */
function ghanaPhone(phone: string | null | undefined): string | null {
  const digits = phone?.replace(/\D/g, '') ?? ''
  if (/^0\d{9}$/.test(digits)) return `+233${digits.slice(1)}`
  if (/^233\d{9}$/.test(digits)) return `+${digits}`
  return null
}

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
    sentence(tenant.tagline),
    `${kind} in ${place}.`,
    price && `Rooms ${price.charAt(0).toLowerCase()}${price.slice(1)}.`,
    'Book directly with the property.',
  ].filter(Boolean).join(' ')
  // The owner's own photo when there is one, otherwise the site's image.
  // The owner's cover photo, else the first room photo, else the site's.
  const firstPhoto = tenant.hero_image_url ?? categories.flatMap((c) => c.image_urls ?? []).find(Boolean) ?? null
  const images = firstPhoto ? [{ url: firstPhoto, alt: `${name}, ${place}` }] : [DEFAULT_SHARE_IMAGE]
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

/* What booking here means, from how the platform works (see BOOKING_FACTS
   on the homepage): no claims beyond that. */
const TRUST = [
  { icon: BadgeCheck, text: 'Book directly with the property' },
  { icon: Receipt, text: 'No booking fee from Beddilo' },
  { icon: CreditCard, text: 'Mobile Money, card or bank transfer through Paystack' },
  { icon: Wallet, text: 'Pay online, or on arrival where the property offers it' },
] as const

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
  // Landing pages for this kind of stay (lib/browse-paths.ts): /hotels,
  // /hotels/ashanti-region, /hotels/kumasi.
  const browseHref = (extra: { city?: string | null; region?: string | null } = {}) =>
    landingHref({ type: vertical, city: extra.city ?? undefined, region: extra.region ?? undefined })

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
  // The owner's map pin (Settings → Profile), when it's set and in Ghana.
  const savedPin = storedPin(tenant.latitude, tenant.longitude)
  const pin = savedPin && inGhana(savedPin) ? savedPin : null
  const mapUrl = pin
    ? mapsPinUrl(pin)
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${tenant.name}, ${fullAddress}`)}`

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
  // How many room types have space, when the property shares live counts.
  const counted = categories.filter((c) => beds.get(c.id))
  const freeTypes = counted.length > 0
    ? counted.filter((c) => roomTypeAvailability(beds.get(c.id), tenant.business_type)?.tone !== 'full').length
    : null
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
    ...(lead || cms.about_text?.trim() ? { description: (lead || cms.about_text!.trim()).slice(0, 500) } : {}),
    address: {
      '@type': 'PostalAddress',
      ...(tenant.address_line1?.trim() ? { streetAddress: tenant.address_line1.trim() } : {}),
      ...(city ? { addressLocality: city } : {}),
      ...(tenant.address_region ? { addressRegion: displayPlace(tenant.address_region) } : {}),
      addressCountry: 'GH',
    },
    ...(pin ? { geo: { '@type': 'GeoCoordinates', latitude: pin.lat, longitude: pin.lng }, hasMap: mapUrl } : {}),
    ...(gallery.length > 0 ? { image: gallery.slice(0, 3) } : {}),
    ...(ghanaPhone(tenant.contact_phone) ? { telephone: ghanaPhone(tenant.contact_phone) } : {}),
    ...(price ? { priceRange: price } : {}),
    ...(facilities.length > 0
      ? { amenityFeature: facilities.map((f) => ({ '@type': 'LocationFeatureSpecification', name: f, value: true })) }
      : {}),
  }
  const crumbs = [
    { name: 'Beddilo', url: `${SITE_URL}/` },
    { name: nounPlural, url: `${SITE_URL}${browseHref()}` },
    ...(tenant.address_region ? [{ name: displayPlace(tenant.address_region)!, url: `${SITE_URL}${browseHref({ region: tenant.address_region })}` }] : []),
    ...(city ? [{ name: city, url: `${SITE_URL}${browseHref({ city })}` }] : []),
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
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          {/* ── Header on white: breadcrumb, name, kind · town, share ── */}
          <nav aria-label="Breadcrumb" className="pt-1 text-[13px] text-bd-slate sm:pt-4 sm:text-[14px]">
            <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <li><Link href="/" className="bd-focus inline-flex min-h-[44px] items-center rounded font-medium text-bd-slate hover:text-bd-ink hover:underline sm:min-h-0">Home</Link></li>
              <li aria-hidden="true">/</li>
              <li><Link href={browseHref()} className="bd-focus inline-flex min-h-[44px] items-center rounded font-medium text-bd-slate hover:text-bd-ink hover:underline sm:min-h-0">{nounPlural}</Link></li>
              {tenant.address_region && (
                <>
                  <li aria-hidden="true">/</li>
                  <li>
                    <Link href={browseHref({ region: tenant.address_region })} className="bd-focus inline-flex min-h-[44px] items-center rounded font-medium text-bd-slate hover:text-bd-ink hover:underline sm:min-h-0">
                      {tenant.address_region}
                    </Link>
                  </li>
                </>
              )}
              <li aria-hidden="true" className="sr-only sm:not-sr-only">/</li>
              <li aria-current="page" className="sr-only min-w-0 truncate text-bd-ink sm:not-sr-only">{name}</li>
            </ol>
          </nav>

          <div className="mt-1 flex items-start justify-between gap-4 sm:mt-3">
            <div className="min-w-0">
              <h1 id="property-heading" className="font-display text-[28px] font-bold leading-[1.08] tracking-[-0.03em] text-bd-ink [overflow-wrap:anywhere] [text-wrap:balance] sm:text-[40px]">
                {name}
              </h1>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-bd-slate sm:text-[16px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-bd-violet-700">
                  <StayIcon className="h-4 w-4 shrink-0" aria-hidden="true" /> {stayType}
                </span>
                {location && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {location}
                    </span>
                  </>
                )}
              </p>
            </div>
            <div className="shrink-0 pt-1">
              <ShareButton title={name} />
            </div>
          </div>

          {/* ── Photos, or a short cover strip when there are none ── */}
          <div className="-mx-4 mt-5 sm:mx-0 sm:mt-6 [&_section>div:first-child]:max-sm:rounded-none [&_section>div:first-child>div]:max-sm:rounded-none">
            {gallery.length > 0 ? (
              <ListingGallery photos={gallery} name={name} />
            ) : (
              <div className="px-4 sm:px-0">
                <NoPhotoCover name={name} color={tenant.primary_color} logoUrl={tenant.logo_url} size="page" className="h-[168px] rounded-[20px] sm:h-[200px]" />
              </div>
            )}
          </div>

          {/* ── Section links ─────────────────────────────────────── */}
          <nav
            aria-label="On this page"
            className="sticky z-30 mt-6 border-b border-bd-ink/[0.08] bg-white/95 backdrop-blur-md sm:mt-8"
            style={{ top: 'calc(4rem + env(safe-area-inset-top))' }}
          >
            <ul className="mp-no-scrollbar -mx-3.5 flex gap-1 overflow-x-auto py-1.5 [mask-image:linear-gradient(to_right,#000_88%,transparent)] sm:[mask-image:none]">
              {sections.map((s) => (
                <li key={s.id} className="shrink-0">
                  <a href={`#${s.id}`} className="bd-focus inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full px-3.5 text-[14px] font-semibold text-bd-slate transition-colors hover:bg-bd-lilac hover:text-bd-ink">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-7 gap-12 sm:mt-9 lg:flex">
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
                  <h2 id="rooms-heading" className="font-display text-[22px] font-bold leading-[1.15] tracking-[-0.025em] text-bd-ink sm:text-[26px]">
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
                          // "Single room · 1 bed free": hostels count beds, hotels and apartments rooms.
                          const free = beds.get(c.id)?.available ?? 0
                          const freeLabel = !bookingOpen ? null
                            : soldOut ? 'Fully booked'
                            : isHostel ? `${free} bed${free === 1 ? '' : 's'} available`
                            : 'Available'
                          const amenities = (c.amenities ?? []).map(amenityLabel)
                          return (
                            <li key={c.id} className="bd-card flex gap-3 p-2.5 sm:gap-4 sm:p-3">
                              {photo && (
                                // Resized and re-encoded by next/image: owners
                                // upload full-size screenshots (one was 2.5 MB).
                                <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-[16px] bg-bd-lilac sm:h-auto sm:min-h-[148px] sm:w-48 lg:w-52">
                                  <ListingPhoto
                                    src={photo}
                                    alt={`${c.name} at ${name}`}
                                    name={name}
                                    sizes="(min-width: 1024px) 208px, (min-width: 640px) 192px, 96px"
                                  />
                                </div>
                              )}
                              <div className={`flex min-w-0 flex-1 flex-col ${photo ? 'py-0.5 sm:py-1.5 sm:pr-1.5' : 'px-2 py-1.5 sm:px-3'}`}>
                                <h3 className="font-display text-[17px] font-bold leading-snug tracking-[-0.015em] text-bd-ink [overflow-wrap:anywhere] sm:text-[19px]">{c.name}</h3>
                                <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[14px] text-bd-slate">
                                  {capacity && <span>{capacity}</span>}
                                  {capacity && freeLabel && <span aria-hidden="true">·</span>}
                                  {freeLabel && (
                                    <span className={`font-semibold ${soldOut ? 'text-bd-slate' : 'text-bd-success'}`}>{freeLabel}</span>
                                  )}
                                </p>
                                {c.description && (
                                  <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-bd-slate max-sm:hidden">{c.description}</p>
                                )}
                                {amenities.length > 0 && (
                                  <p className="mt-2 text-[14px] leading-snug text-bd-ink max-sm:hidden">
                                    <span className="sr-only">Room amenities: </span>
                                    {amenities.slice(0, 4).join(' · ')}
                                    {amenities.length > 4 && <span className="text-bd-slate"> · +{amenities.length - 4} more</span>}
                                  </p>
                                )}

                                {/* Price with its unit, and the one booking action */}
                                <div className="mt-auto flex items-end justify-between gap-3 pt-3">
                                  <div className="min-w-0">
                                    <Price amount={c.offer.price} was={c.offer.was} unit={c.rate_unit} size="lg" className="max-sm:[&>span:nth-of-type(2)]:text-[19px]" />
                                    {c.offer.deal && <div className="mt-1.5"><DealTag deal={c.offer.deal} /></div>}
                                  </div>
                                  {bookingOpen && !soldOut && (
                                    <a
                                      href={`${bookUrl}?room=${encodeURIComponent(c.id)}`}
                                      className="bd-btn-primary bd-btn-sm bd-focus shrink-0 sm:min-w-[120px]"
                                    >
                                      Book<span className="sr-only"> {c.name}</span>
                                    </a>
                                  )}
                                </div>
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                      {bookingOpen && (
                        <p className="mt-4 text-[14px] leading-snug text-bd-slate">
                          You&apos;ll choose your {isHostel ? 'room and stay' : 'dates'} and pay on the property&apos;s own booking page.
                        </p>
                      )}
                    </>
                  )}
                </section>

                {facilities.length > 0 && (
                  <section id="amenities" aria-labelledby="amenities-heading" className="scroll-mt-36">
                    <h2 id="amenities-heading" className="font-display text-[22px] font-bold leading-[1.15] tracking-[-0.025em] text-bd-ink sm:text-[26px]">Amenities</h2>
                    <ul className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 sm:mt-5 sm:grid-cols-2">
                      {facilities.map((f) => {
                        const Icon = amenityIcon(f)
                        return (
                          <li key={f} className="flex items-center gap-3 border-b border-bd-ink/[0.07] pb-3 text-[15px] text-bd-ink">
                            <Icon className="h-5 w-5 shrink-0 text-bd-ink" strokeWidth={1.75} aria-hidden="true" />
                            <span className="min-w-0 [overflow-wrap:anywhere]">{f}</span>
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                )}

                {location && (
                  <section id="location" aria-labelledby="location-heading" className="scroll-mt-36">
                    <h2 id="location-heading" className="font-display text-[22px] font-bold leading-[1.15] tracking-[-0.025em] text-bd-ink sm:text-[26px]">Location</h2>
                    <div className="bd-panel mt-4 p-5 sm:mt-5 sm:p-6">
                      <p className="flex items-start gap-3 text-[16px] font-medium text-bd-ink">
                        <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-bd-violet" aria-hidden="true" />
                        <span className="min-w-0 [overflow-wrap:anywhere]">{fullAddress}</span>
                      </p>
                      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
                        {pin && (
                          <a
                            href={mapsDirectionsUrl(pin)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bd-btn-secondary bd-focus"
                          >
                            <Navigation className="h-4 w-4" aria-hidden="true" /> Get directions
                            <span className="sr-only">(opens Google Maps in a new tab)</span>
                          </a>
                        )}
                        <a
                          href={mapUrl}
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
                    <h2 id="faq-heading" className="font-display text-[22px] font-bold leading-[1.15] tracking-[-0.025em] text-bd-ink sm:text-[26px]">Good to know</h2>
                    <div className="mt-2 border-t border-bd-ink/10 sm:mt-3">
                      {faqs.map((f, i) => (
                        <details key={i} className="bd-accordion">
                          <summary className="bd-focus rounded-md">{f.q}</summary>
                          <p className="bd-accordion-body whitespace-pre-line">{f.a}</p>
                        </details>
                      ))}
                    </div>
                  </section>
                )}

                {/* Guest reviews — real, staff-moderated occupant_feedback,
                    never the platform's own marketplace reviews. */}
                {testimonials.length > 0 && (
                  <section id="reviews" aria-labelledby="reviews-heading" className="scroll-mt-36">
                    <h2 id="reviews-heading" className="font-display text-[22px] font-bold leading-[1.15] tracking-[-0.025em] text-bd-ink sm:text-[26px]">What residents say</h2>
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
            <aside className="mt-12 w-full shrink-0 lg:mt-0 lg:w-[360px]">
              <div className="space-y-4 lg:sticky" style={{ top: 'calc(8.25rem + env(safe-area-inset-top))' }}>
                {cheapest && (
                  <div className="bd-card bd-float hidden p-6 lg:block">
                    <Price amount={cheapest.offer.price} was={cheapest.offer.was} unit={cheapest.rate_unit} from size="lg" />
                    {cheapest.offer.deal && <DealTag deal={cheapest.offer.deal} className="mt-2" />}
                    <p className="mt-1.5 text-[14px] text-bd-slate">
                      {categories.length} room type{categories.length === 1 ? '' : 's'}
                      {freeTypes != null && bookingOpen && <> · <span className={freeTypes > 0 ? 'font-semibold text-bd-success' : ''}>{freeTypes > 0 ? `${freeTypes} with space now` : 'all fully booked'}</span></>}
                    </p>
                    {bookingOpen ? (
                      <a href="#rooms" className="bd-btn-primary bd-focus mt-5 w-full">
                        Choose a room
                      </a>
                    ) : (
                      <p className="bd-panel mt-4 px-4 py-3 text-[14px] text-bd-ink">Online booking is paused. Contact the property to ask about a room.</p>
                    )}
                    <ul className="mt-5 grid gap-2.5 border-t border-bd-ink/[0.08] pt-5 text-[14px] leading-snug text-bd-ink">
                      {TRUST.map(({ icon: Icon, text }) => (
                        <li key={text} className="flex gap-2.5">
                          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-bd-violet" aria-hidden="true" />
                          {text}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="rounded-[24px] p-6 ring-1 ring-bd-ink/[0.08]">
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
        <div className="bd-mobile-bar justify-between lg:hidden" data-sticky-footer>
          <div className="min-w-0">
            <Price amount={cheapest.offer.price} was={cheapest.offer.was} unit={cheapest.rate_unit} from />
            {freeTypes != null && bookingOpen && (
              <p className={`mt-0.5 text-[13px] font-semibold ${freeTypes > 0 ? 'text-bd-success' : 'text-bd-slate'}`}>
                {freeTypes > 0 ? `${freeTypes} room type${freeTypes === 1 ? '' : 's'} with space` : 'Fully booked'}
              </p>
            )}
          </div>
          <a
            href={bookingOpen ? '#rooms' : contactActions ? '#contact' : '#rooms'}
            className="bd-btn-primary bd-focus shrink-0"
          >
            {bookingOpen ? 'Choose a room' : 'Contact'}
          </a>
        </div>
      )}

      <MarketplaceFooter />
      {/* Room for the fixed phone booking bar below the footer. */}
      {cheapest && <div className="h-24 bg-bd-lilac lg:hidden" aria-hidden="true" />}
    </div>
  )
}
