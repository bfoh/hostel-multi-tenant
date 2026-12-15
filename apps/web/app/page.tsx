import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowRight, Check, Star } from 'lucide-react'

import { createClient } from '@/lib/supabase/server'
import { AuthErrorRedirect } from '@/components/auth/auth-error-redirect'
import { searchListings } from '@/lib/directory'
import { featuredReviews } from '@/lib/marketplace-public'
import { townsWithListings } from '@/lib/listing-display'
import { townSearchHref } from '@/lib/marketplace-search'
import { MarketplaceNav } from '@/components/marketplace/marketplace-nav'
import { MarketplaceFooter } from '@/components/marketplace/marketplace-footer'
import { StayCard } from '@/components/marketplace/stay-card'
import { StaySearch, StayTabs, type StayFilter } from '@/components/marketplace/stay-search'
import { classifyHost, platformDomainEnv } from '@/lib/tenant/host-classification'
import { TrackView } from '@/components/analytics/track-view'
import { CONTACT_EMAIL, SITE_URL, SOCIAL_PROFILES } from '@/lib/brand'
import { jsonLd } from '@/lib/seo'

/* ──────────────────────────────────────────────────────────────────────────────
   BEDDILO — Marketplace homepage (hostels, hotels, apartments)
   Listings first, the way Airbnb and Booking.com work on a phone: a short
   heading, one "Where are you going?" search, kind-of-stay tabs, then real
   property cards straight away. Below them: towns, guest reviews (only once
   real featured reviews exist), how booking works, and one invitation to
   property owners. Only real listings and real claims.
   Brief: .impeccable/surfaces/app-page-tsx.md.
   Served on the platform domain (SITE_URL in lib/brand.ts): gh-hostels.com
   until the move to beddilo.com (docs/runbooks/domain-move.md).
   ────────────────────────────────────────────────────────────────────────── */


export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Beddilo — Find your stay. Feel at home.',
  description:
    'Hostels, hotels and apartments across Ghana, booked directly with the property. Compare rooms and prices, then pay by MoMo or card.',
  keywords: [
    'accommodation booking',
    'book hotels',
    'student hostels',
    'apartments and short-lets',
    'student hostel booking Ghana',
    'Legon hostels',
    'KNUST hostels',
    'UCC hostels',
    'hotel booking Ghana',
  ],
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    type: 'website',
    locale: 'en_GH',
    url: SITE_URL,
    siteName: 'Beddilo',
    title: 'Beddilo — Find your stay. Feel at home.',
    description:
      'Hostels, hotels and apartments across Ghana, booked directly with the property.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Beddilo — Find your stay. Feel at home.',
    description:
      'Hostels, hotels and apartments across Ghana, booked directly with the property.',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  category: 'travel',
}

const orgLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Beddilo',
  slogan: 'A world of stays',
  url: SITE_URL,
  logo: `${SITE_URL}/icons/icon-512.png`,
  description: 'Find and book hotels, student hostels and apartments — and software for the people who run them.',
  foundingLocation: { '@type': 'Place', name: 'Accra, Ghana' },
  areaServed: { '@type': 'Country', name: 'Ghana' },
  sameAs: [...SOCIAL_PROFILES],
  contactPoint: {
    '@type': 'ContactPoint',
    email: CONTACT_EMAIL.support,
    contactType: 'customer support',
    areaServed: 'GH',
    availableLanguage: ['English'],
  },
}

/** What each tab's listings are called. */
const STAY_NOUN: Record<StayFilter, { one: string; many: string }> = {
  all: { one: 'place to stay', many: 'places to stay' },
  hostel: { one: 'hostel', many: 'hostels' },
  hotel: { one: 'hotel', many: 'hotels' },
  apartment: { one: 'apartment', many: 'apartments' },
}

/** ?stay= from the tabs, or the old ?tab= links (hostels/hotels/apartments). */
function parseStay(stay?: string, tab?: string): StayFilter {
  const v = stay ?? (tab ? tab.replace(/s$/, '') : undefined)
  return v === 'hostel' || v === 'hotel' || v === 'apartment' ? v : 'all'
}

/* How booking works, from how the platform actually works: guest payments
   settle to the property's own Paystack subaccount with no platform
   commission (lib/paystack.ts), pay on arrival is a per-property setting,
   availability is read from the property's own booking system, and prices
   carry their billing unit. No verification, security or price promises. */
const BOOKING_FACTS = [
  {
    title: 'No booking fee',
    body: 'You pay the property’s own price. Beddilo adds nothing on top.',
  },
  {
    title: 'Paid to the property',
    body: 'MoMo or card through Paystack goes straight to the property. Some also let you pay when you arrive.',
  },
  {
    title: 'Rooms as they really are',
    body: 'Beds and rooms come from the system the property runs on, so what’s free here is free there.',
  },
  {
    title: 'Prices with their terms',
    body: 'Every price says how it’s billed: a night, a month or a semester.',
  },
] as const

/* From the owner offer on /for-owners: the 30-day trial with no card, Paystack
   MoMo and card payments, and a listing that stays up after the trial. */
const OWNER_POINTS = [
  'Free for 30 days, no card needed',
  'MoMo and card payments through Paystack',
  'Bookings, rooms and payments in one dashboard',
  'Your listing stays up after the trial',
] as const

/** The review section only appears once there are this many real ones. */
const MIN_REVIEWS = 3

export default async function LandingPage({
  searchParams,
}: {
  searchParams: Promise<{ stay?: string; tab?: string }>
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const headersList = await headers()
  const host = headersList.get('host') ?? ''
  // Classified as middleware does (APP_DOMAIN first), so this agrees with
  // it about which host is the platform's own.
  const hostClass = classifyHost(host, platformDomainEnv())
  const isAppDomain = hostClass.isApexDomain || hostClass.isFixedAppHost || hostClass.isLocalDev

  if (user && isAppDomain) redirect('/dashboard')

  const { stay: rawStay, tab: rawTab } = await searchParams
  const stay = parseStay(rawStay, rawTab)
  const noun = STAY_NOUN[stay]
  const browseAllHref = `/browse?type=${stay}`

  // Every listing of the selected kind (a regional directory — small) for
  // the count and the towns; the first eight, photos first, with live beds
  // free, for the cards.
  const [{ listings: everyListing, total }, { listings: featured }, reviews] = await Promise.all([
    searchListings({ businessType: stay, limit: 1000, sort: 'newest' }),
    searchListings({ businessType: stay, limit: 8, sort: 'featured', withAvailability: true }),
    featuredReviews(),
  ])
  const towns = townsWithListings(everyListing)

  return (
    <div className="relative min-h-screen bg-white text-bd-ink antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(orgLd) }} />
      <AuthErrorRedirect />

      <MarketplaceNav stayLinks={false} />
      <TrackView event="home_view" eventKey={stay} vertical={stay === 'all' ? undefined : stay} />

      <main>
      {/* ── SEARCH ─────────────────────────────────────────────── */}
      <section aria-labelledby="hero-heading" className="mx-auto max-w-6xl px-5 pb-5 pt-6 sm:px-6 sm:pb-8 sm:pt-12 sm:text-center">
        <h1 id="hero-heading" className="font-display text-[26px] font-bold leading-[1.1] tracking-[-0.025em] text-bd-teal sm:text-[40px]">
          Places to stay in Ghana
        </h1>
        <p className="mt-1.5 text-[15px] leading-snug text-bd-slate sm:mt-3 sm:text-[17px]">
          Hostels, hotels and apartments, booked directly with the property.
        </p>
        <div className="mt-5 sm:mx-auto sm:mt-7 sm:max-w-2xl sm:text-left">
          <StaySearch stay={stay} towns={towns.map((t) => t.town)} />
        </div>
      </section>

      <StayTabs stay={stay} />

      {/* ── LISTINGS ───────────────────────────────────────────── */}
      <section aria-labelledby="listings-heading" className="mx-auto max-w-6xl px-5 pt-5 sm:px-6 sm:pt-8">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="listings-heading" className={total > 0 ? 'text-[14px] font-medium text-bd-slate' : 'sr-only'}>
            {total > 0
              ? `${total} ${total === 1 ? noun.one : noun.many}${towns.length > 0 ? ` in ${towns.length} town${towns.length === 1 ? '' : 's'}` : ''}`
              : `No ${noun.many} yet`}
          </h2>
          {total > featured.length && (
            <Link href={browseAllHref} className="bd-focus group inline-flex shrink-0 items-center gap-1 rounded-md text-[14px] font-semibold text-bd-teal hover:underline hover:underline-offset-4">
              See all <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
            </Link>
          )}
        </div>

        {featured.length > 0 ? (
          <>
            {/* Four across only when the cards fill whole rows of four;
                otherwise three, so six never leave a half-empty row. */}
            <ul className={`mt-4 grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 ${featured.length % 4 === 0 ? 'xl:grid-cols-4' : ''}`}>
              {featured.map((l) => (
                <li key={l.slug}>
                  <StayCard listing={l} />
                </li>
              ))}
            </ul>
            <div className="mt-10 flex justify-center">
              <Link
                href={browseAllHref}
                className="bd-focus inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-bd-ink/20 px-6 text-[15px] font-semibold text-bd-ink transition-colors hover:border-bd-ink/40 hover:bg-bd-mist sm:w-auto"
              >
                {total > featured.length ? `See all ${total} ${noun.many}` : `Search ${noun.many} by town or price`}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </>
        ) : (
          <div className="mt-4 rounded-2xl bg-bd-mist px-6 py-12 text-center">
            <p className="text-[17px] font-semibold">No {noun.many} listed yet</p>
            <p className="mx-auto mt-1 max-w-sm text-[15px] text-bd-slate">
              {stay === 'all'
                ? 'New places are on the way. Run one? List it on Beddilo.'
                : `Run ${stay === 'apartment' ? 'an' : 'a'} ${noun.one}? Be the first to list it on Beddilo.`}
            </p>
            <div className="mt-5 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {stay !== 'all' && (
                <Link href="/" scroll={false} className="bd-focus inline-flex min-h-[44px] items-center rounded-lg border border-bd-ink/20 bg-white px-5 text-[15px] font-semibold text-bd-ink hover:border-bd-ink/40">
                  See all places to stay
                </Link>
              )}
              <Link href="/list-your-property" className="bd-focus inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-bd-teal px-5 text-[15px] font-semibold text-white transition-colors hover:bg-bd-teal-900">
                List your property <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* ── TOWNS ──────────────────────────────────────────────── */}
      {towns.length > 1 && (
        <section aria-labelledby="towns-heading" className="mx-auto max-w-6xl px-5 pt-16 sm:px-6 sm:pt-24">
          <h2 id="towns-heading" className="font-display text-[22px] font-bold tracking-[-0.015em] sm:text-[28px]">
            {stay === 'all' ? 'Places to stay by town' : `${noun.many[0].toUpperCase()}${noun.many.slice(1)} by town`}
          </h2>
          <ul className="mt-5 grid grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-4">
            {towns.map((t) => (
              <li key={t.town} className="border-t border-bd-ink/10">
                <Link href={townSearchHref(t.town, stay)} className="bd-focus group flex min-h-[64px] flex-col justify-center rounded-md py-2.5">
                  <span className="text-[16px] font-semibold text-bd-ink group-hover:underline group-hover:underline-offset-2">{t.town}</span>
                  <span className="text-[14px] text-bd-slate">
                    {t.count} {t.count === 1 ? noun.one : noun.many}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ── REVIEWS — only real, featured ones, and only enough of them ── */}
      {reviews.length >= MIN_REVIEWS && (
        <section aria-labelledby="reviews-heading" className="mx-auto max-w-6xl px-5 pt-16 sm:px-6 sm:pt-24">
          <h2 id="reviews-heading" className="font-display text-[22px] font-bold tracking-[-0.015em] sm:text-[28px]">
            What guests say
          </h2>
          <ul className="mt-6 grid gap-x-10 gap-y-8 md:grid-cols-3">
            {reviews.slice(0, 3).map((r, i) => (
              <li key={i}>
                <figure>
                  {r.rating != null && (
                    <p className="flex gap-0.5 text-bd-amber-700" aria-label={`Rated ${r.rating} out of 5`}>
                      {Array.from({ length: 5 }, (_, s) => (
                        <Star key={s} className={`h-4 w-4 ${s < Math.round(r.rating!) ? 'fill-current' : 'opacity-30'}`} aria-hidden="true" />
                      ))}
                    </p>
                  )}
                  <blockquote className="mt-3 line-clamp-6 text-[16px] leading-relaxed text-bd-ink">“{r.comments}”</blockquote>
                  <figcaption className="mt-3 text-[14px] text-bd-slate">
                    {r.guest}, stayed at{' '}
                    <Link href={`/listing/${r.slug}`} className="bd-focus rounded font-medium text-bd-ink underline decoration-bd-ink/25 underline-offset-4 hover:decoration-bd-ink">
                      {r.property}
                    </Link>
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ── HOW BOOKING WORKS — only what the platform actually does ── */}
      <section aria-labelledby="booking-heading" className="mx-auto max-w-6xl px-5 pt-16 sm:px-6 sm:pt-24">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
          <div>
            <h2 id="booking-heading" className="font-display text-[22px] font-bold leading-tight tracking-[-0.015em] sm:text-[28px]">
              Book straight with the property
            </h2>
            <p className="mt-3 max-w-md text-[16px] leading-relaxed text-bd-slate">
              Beddilo shows the rooms each property has free and sends your booking to them. They confirm it, and you pay them.
            </p>
          </div>
          <dl className="grid gap-x-10 sm:grid-cols-2">
            {BOOKING_FACTS.map((f) => (
              <div key={f.title} className="border-t border-bd-ink/10 py-5">
                <dt className="text-[16px] font-semibold text-bd-ink">{f.title}</dt>
                <dd className="mt-1 text-[15px] leading-relaxed text-bd-slate">{f.body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ── OWNERS — routes into the existing onboarding flow ─────── */}
      <section aria-labelledby="owners-heading" className="mx-auto max-w-6xl px-5 py-16 sm:px-6 sm:py-24">
        <div className="grid gap-8 rounded-3xl bg-bd-teal p-6 text-white sm:p-10 lg:grid-cols-[1.2fr_1fr] lg:items-center lg:gap-14 lg:p-12">
          <div>
            <h2 id="owners-heading" className="font-display text-[26px] font-bold leading-tight tracking-[-0.015em] text-white sm:text-[32px]">
              Run a hostel, hotel or apartment?
            </h2>
            <p className="mt-3 max-w-lg text-[16px] leading-relaxed text-white/80">
              List it on Beddilo, take bookings online and manage rooms, residents and payments from one place.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/list-your-property"
                className="bd-focus-on-dark inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-bd-amber px-6 text-[15px] font-semibold text-bd-teal transition-colors hover:bg-bd-amber-300"
              >
                List your property <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/for-owners"
                className="bd-focus-on-dark inline-flex min-h-[48px] items-center justify-center rounded-lg border border-white/30 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-white/10"
              >
                See how it works
              </Link>
            </div>
          </div>
          <ul className="grid gap-3.5">
            {OWNER_POINTS.map((point) => (
              <li key={point} className="flex gap-3 text-[15px] leading-snug text-white/90">
                <Check className="mt-0.5 h-5 w-5 shrink-0 text-bd-amber" strokeWidth={2.2} aria-hidden="true" />
                {point}
              </li>
            ))}
          </ul>
        </div>
      </section>
      </main>

      <MarketplaceFooter />
    </div>
  )
}
