import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowRight, Check, MapPin, Search, Star } from 'lucide-react'

import { createClient } from '@/lib/supabase/server'
import { AuthErrorRedirect } from '@/components/auth/auth-error-redirect'
import { searchListings } from '@/lib/directory'
import { featuredReviews } from '@/lib/marketplace-public'
import { townsWithListings } from '@/lib/listing-display'
import { townSearchHref } from '@/lib/marketplace-search'
import { MarketplaceNav } from '@/components/marketplace/marketplace-nav'
import { MarketplaceFooter } from '@/components/marketplace/marketplace-footer'
import { StayCard } from '@/components/marketplace/stay-card'
import { STAY_TABS, stayTabHref, type StayFilter } from '@/components/marketplace/stay-search'
import { classifyHost, platformDomainEnv } from '@/lib/tenant/host-classification'
import { TrackView } from '@/components/analytics/track-view'
import { CONTACT_EMAIL, SITE_URL, SOCIAL_PROFILES } from '@/lib/brand'
import { jsonLd } from '@/lib/seo'

/* ──────────────────────────────────────────────────────────────────────────────
   BEDDILO — Marketplace homepage (hostels, hotels, apartments)
   Design "Studio" from the December 2026 brand relaunch, with parts of the
   other two directions: a slanted violet-to-peach band carries the
   headline; search, kind of stay and one-tap towns sit on one white panel;
   then real property cards straight away, two across on phones. Below:
   guest reviews (only once enough real featured ones exist), how booking
   works on Plum, and one invitation to property owners. Only real listings
   and real claims.
   Served on the platform domain (SITE_URL in lib/brand.ts).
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
      {/* ── SEARCH — a slanted violet-to-peach band carries the headline;
             search, kind of stay and towns sit on one white panel ───── */}
      <section aria-labelledby="hero-heading" className="relative isolate">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 -z-10 h-[250px] bg-[linear-gradient(115deg,#4F2FC6_0%,#6240E3_38%,#8968EF_62%,#FDC58A_100%)] [clip-path:polygon(0_0,100%_0,100%_72%,0_100%)] sm:h-[420px]"
        />
        <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-16">
          <h1 id="hero-heading" className="max-w-3xl px-1 font-display text-[32px] font-bold leading-[1] tracking-[-0.04em] text-white sm:px-0 sm:text-[64px]">
            Places to stay in Ghana
          </h1>
          <p className="mt-2 max-w-xl px-1 text-[15px] leading-snug text-white/85 sm:mt-4 sm:px-0 sm:text-[19px]">
            Hostels, hotels and apartments, booked directly with the property.
          </p>

          <div className="mt-5 rounded-[24px] bg-white p-2 shadow-[0_24px_48px_-20px_rgba(34,20,48,0.35),0_0_0_1px_rgba(34,20,48,0.06)] sm:mt-10 sm:p-2.5">
            <div className="sm:flex sm:items-center sm:gap-2">
              <form
                action="/browse"
                method="get"
                role="search"
                aria-label="Search places to stay"
                className="flex flex-1 items-center gap-2 rounded-2xl bg-bd-lilac pl-4 pr-1.5 sm:bg-transparent"
              >
                <input type="hidden" name="type" value={stay} />
                <Search className="h-5 w-5 shrink-0 text-bd-violet" aria-hidden="true" />
                <input
                  name="where"
                  aria-label="Where are you going? Town or property name"
                  placeholder="Town or property name"
                  autoComplete="off"
                  enterKeyHint="search"
                  list={towns.length > 0 ? 'stay-towns' : undefined}
                  className="min-w-0 flex-1 bg-transparent py-3.5 text-[16px] text-bd-ink outline-none placeholder:text-bd-slate"
                />
                {towns.length > 0 && (
                  <datalist id="stay-towns">
                    {towns.map((t) => <option key={t.town} value={t.town} />)}
                  </datalist>
                )}
                <button type="submit" className="bd-focus h-11 shrink-0 rounded-full bg-bd-violet px-5 text-[15px] font-semibold text-white transition-colors hover:bg-bd-violet-700 sm:h-12 sm:px-7">
                  Search
                </button>
              </form>

              <nav aria-label="Kind of stay" className="mt-2 sm:mt-0 sm:border-l sm:border-bd-ink/10 sm:pl-2">
                <ul className="grid grid-cols-4 gap-1">
                  {STAY_TABS.map(({ key, label, icon: Icon }) => {
                    const current = key === stay
                    return (
                      <li key={key}>
                        <Link
                          href={stayTabHref(key)}
                          scroll={false}
                          aria-current={current ? 'page' : undefined}
                          className={`bd-focus flex h-14 flex-col items-center justify-center gap-0.5 rounded-2xl px-2 text-[12px] font-semibold transition-colors sm:px-3 ${
                            current ? 'bg-bd-violet-50 text-bd-violet' : 'text-bd-slate hover:bg-bd-lilac hover:text-bd-ink'
                          }`}
                        >
                          <Icon className="h-5 w-5" strokeWidth={current ? 2.2 : 1.7} aria-hidden="true" />
                          {label}
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </nav>
            </div>

            {/* Towns, one tap each */}
            {towns.length > 1 && (
              <ul aria-label="Towns" className="-mx-2 mt-1 flex gap-2 overflow-x-auto px-2 pb-0.5 pt-1 sm:mx-0 sm:mt-2 sm:flex-wrap sm:border-t sm:border-bd-ink/[0.07] sm:px-2 sm:pt-2.5">
                {towns.map((t) => (
                  <li key={t.town} className="shrink-0">
                    <Link
                      href={townSearchHref(t.town, stay)}
                      className="bd-focus inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-bd-lilac pl-3 pr-1.5 text-[14px] font-semibold text-bd-ink transition-colors hover:bg-bd-violet-100"
                    >
                      <MapPin className="h-3.5 w-3.5 text-bd-violet" aria-hidden="true" />
                      {t.town}
                      <span className="grid h-6 min-w-[1.5rem] place-items-center rounded-full bg-white px-1.5 text-[12px] tabular-nums text-bd-violet">
                        <span className="sr-only">, </span>{t.count}<span className="sr-only"> {t.count === 1 ? noun.one : noun.many}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* ── LISTINGS ───────────────────────────────────────────── */}
      <section aria-labelledby="listings-heading" className="mx-auto max-w-6xl px-4 pt-7 sm:px-6 sm:pt-14">
        <div className="flex items-baseline justify-between gap-4 px-1 sm:px-0">
          <h2 id="listings-heading" className={total > 0 ? 'font-sans text-[14px] font-semibold text-bd-slate' : 'sr-only'}>
            {total > 0
              ? `${total} ${total === 1 ? noun.one : noun.many}${towns.length > 0 ? ` in ${towns.length} town${towns.length === 1 ? '' : 's'}` : ''}`
              : `No ${noun.many} yet`}
          </h2>
          {total > featured.length && (
            <Link href={browseAllHref} className="bd-focus group inline-flex shrink-0 items-center gap-1 rounded-md text-[14px] font-semibold text-bd-violet">
              See all <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
            </Link>
          )}
        </div>

        {featured.length > 0 ? (
          <>
            <ul className={`mt-3 grid grid-cols-2 gap-3 sm:mt-4 sm:gap-5 lg:grid-cols-3 ${featured.length % 4 === 0 ? 'xl:grid-cols-4' : ''}`}>
              {featured.map((l) => (
                <li key={l.slug}>
                  <StayCard listing={l} />
                </li>
              ))}
            </ul>
            <div className="mt-8 flex justify-center sm:mt-10">
              <Link
                href={browseAllHref}
                className="bd-focus inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-bd-lilac px-7 text-[15px] font-semibold text-bd-violet transition-colors hover:bg-bd-violet-100 sm:w-auto"
              >
                {total > featured.length ? `See all ${total} ${noun.many}` : `Search ${noun.many} by town or price`}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </>
        ) : (
          <div className="mt-4 rounded-[24px] bg-bd-lilac px-6 py-12 text-center">
            <p className="text-[17px] font-semibold">No {noun.many} listed yet</p>
            <p className="mx-auto mt-1 max-w-sm text-[15px] text-bd-slate">
              {stay === 'all'
                ? 'New places are on the way. Run one? List it on Beddilo.'
                : `Run ${stay === 'apartment' ? 'an' : 'a'} ${noun.one}? Be the first to list it on Beddilo.`}
            </p>
            <div className="mt-5 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {stay !== 'all' && (
                <Link href="/" scroll={false} className="bd-focus inline-flex min-h-[44px] items-center rounded-full bg-white px-5 text-[15px] font-semibold text-bd-ink ring-1 ring-inset ring-bd-ink/15 hover:ring-bd-ink/30">
                  See all places to stay
                </Link>
              )}
              <Link href="/list-your-property" className="bd-focus inline-flex min-h-[44px] items-center gap-2 rounded-full bg-bd-violet px-5 text-[15px] font-semibold text-white transition-colors hover:bg-bd-violet-700">
                List your property <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* ── REVIEWS — only real, featured ones, and only enough of them ── */}
      {reviews.length >= MIN_REVIEWS && (
        <section aria-labelledby="reviews-heading" className="mx-auto max-w-6xl px-5 pt-16 sm:px-6 sm:pt-24">
          <h2 id="reviews-heading" className="font-display text-[24px] font-bold tracking-[-0.03em] text-bd-ink sm:text-[32px]">
            What guests say
          </h2>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {reviews.slice(0, 3).map((r, i) => (
              <li key={i} className="rounded-[24px] p-6 ring-1 ring-bd-ink/[0.08]">
                <figure>
                  {r.rating != null && (
                    <p className="flex gap-0.5 text-bd-peach-700" aria-label={`Rated ${r.rating} out of 5`}>
                      {Array.from({ length: 5 }, (_, s) => (
                        <Star key={s} className={`h-4 w-4 ${s < Math.round(r.rating!) ? 'fill-current' : 'opacity-30'}`} aria-hidden="true" />
                      ))}
                    </p>
                  )}
                  <blockquote className="mt-3 line-clamp-6 text-[16px] leading-relaxed text-bd-ink">“{r.comments}”</blockquote>
                  <figcaption className="mt-3 text-[14px] text-bd-slate">
                    {r.guest}, stayed at{' '}
                    <Link href={`/listing/${r.slug}`} className="bd-focus rounded font-medium text-bd-violet underline decoration-bd-violet/30 underline-offset-4 hover:decoration-bd-violet">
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
      <section aria-labelledby="booking-heading" className="mt-16 bg-bd-plum text-white sm:mt-24">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
          <div>
            <h2 id="booking-heading" className="font-display text-[28px] font-bold leading-[1.05] tracking-[-0.035em] text-white sm:text-[40px]">
              Book straight with the property.
            </h2>
            <p className="mt-3 max-w-md text-[16px] leading-relaxed text-white/70">
              Beddilo shows the rooms each property has free and sends your booking to them. They confirm it, and you pay them.
            </p>
          </div>
          <dl className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
            {BOOKING_FACTS.map((f) => (
              <div key={f.title}>
                <dt className="flex items-center gap-2.5 text-[17px] font-semibold text-bd-peach">
                  <span className="h-2 w-4 shrink-0 rounded-full bg-bd-peach" aria-hidden="true" />
                  {f.title}
                </dt>
                <dd className="mt-1.5 text-[15px] leading-relaxed text-white/75">{f.body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ── OWNERS — routes into the existing onboarding flow ─────── */}
      <section aria-labelledby="owners-heading" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="relative grid gap-8 overflow-hidden rounded-[28px] bg-bd-violet p-7 text-white sm:p-12 lg:grid-cols-[1.2fr_1fr] lg:items-center lg:gap-14">
          <div aria-hidden="true" className="absolute -right-24 -top-28 h-80 w-80 rounded-full bg-[radial-gradient(circle,#FDC58A_0%,transparent_68%)] opacity-40" />
          <div className="relative">
            <h2 id="owners-heading" className="font-display text-[28px] font-bold leading-[1.05] tracking-[-0.035em] text-white sm:text-[40px]">
              Run a hostel, hotel or apartment?
            </h2>
            <p className="mt-3 max-w-lg text-[16px] leading-relaxed text-white/80">
              List it on Beddilo, take bookings online and manage rooms, residents and payments from one place.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/list-your-property"
                className="bd-focus-on-dark inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-bd-peach px-7 text-[15px] font-semibold text-bd-ink transition-colors hover:bg-bd-peach-600"
              >
                List your property <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/for-owners"
                className="bd-focus-on-dark inline-flex min-h-[48px] items-center justify-center rounded-full px-6 text-[15px] font-semibold text-white ring-1 ring-inset ring-white/35 transition-colors hover:bg-white/10"
              >
                See how it works
              </Link>
            </div>
          </div>
          <ul className="relative grid gap-3.5">
            {OWNER_POINTS.map((point) => (
              <li key={point} className="flex gap-3 text-[15px] leading-snug text-white/90">
                <Check className="mt-0.5 h-5 w-5 shrink-0 text-bd-peach" strokeWidth={2.2} aria-hidden="true" />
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
