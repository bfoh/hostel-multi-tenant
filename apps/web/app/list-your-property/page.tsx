import { FOUNDING_SEATS, PRICE_LOCK_MONTHS, freeForPhrase, getTrialOffer, type TrialOffer } from '@/lib/founding-offer'
import type { Metadata } from 'next'
import Link from 'next/link'
import { BedDouble, Building2, Home, ArrowRight, Check } from 'lucide-react'
import { MarketplaceNav } from '@/components/marketplace/marketplace-nav'
import { MarketplaceFooter } from '@/components/marketplace/marketplace-footer'
import { PageHero } from '@/components/marketplace/page-hero'
import { bareRootDomain, verticalRootDomain } from '@/lib/tenant/host-classification'
import { SITE_URL } from '@/lib/brand'
import { INDEX } from '@/lib/seo'

export const metadata: Metadata = {
  title: { absolute: 'List Your Property — Beddilo' },
  description: 'List your hostel, hotel or apartment on Beddilo. Bring your property to more guests with a simpler way to manage and grow your accommodation business.',
  alternates: { canonical: `${SITE_URL}/list-your-property` },
  robots: INDEX,
}

/**
 * The owner-facing entry point, modeled on the Expedia Partner Central
 * "What would you like to list?" pattern — one property-type chooser that
 * routes into the right vertical's onboarding, rather than a single
 * hostel-only CTA. Hotels and apartments share the same hotel-management
 * application (an apartment owner runs a smaller version of the same
 * property), so both route to the hotel vertical.
 *
 * Before the DNS/domain cutover (NEXT_PUBLIC_VERTICAL_DOMAINS_ENABLED),
 * the hostel path falls back to today's /for-owners on the current host,
 * and both hotels and apartments fall back to /for-owners/hotels (the
 * same page — apartments have no distinct marketing content of their own
 * since they share the hotel vertical end to end). Hostels + hotels went
 * live 2026-09-25, apartments 2026-09-26.
 */
export default async function ListYourPropertyPage() {
  const offer = await getTrialOffer()
  const verticalDomainsLive = process.env.NEXT_PUBLIC_VERTICAL_DOMAINS_ENABLED === 'true'
  const rootDomain = bareRootDomain(process.env.NEXT_PUBLIC_APP_DOMAIN)
  const hostelHref = verticalDomainsLive ? `https://${verticalRootDomain(rootDomain, 'hostel')}` : '/for-owners'
  const hotelHref  = verticalDomainsLive ? `https://${verticalRootDomain(rootDomain, 'hotel')}`  : '/for-owners/hotels'

  const OPTIONS = [
    {
      key: 'hostels',
      label: 'Hostels',
      description: 'Student and shared-room accommodation near campuses.',
      icon: BedDouble,
      href: hostelHref,
      enabled: true,
    },
    {
      key: 'hotels',
      label: 'Hotels',
      description: 'Full-service hotels, guesthouses, and lodges.',
      icon: Building2,
      href: hotelHref,
      enabled: true,
    },
    {
      key: 'apartments',
      label: 'Apartments',
      description: 'Serviced apartments and short-let units.',
      icon: Home,
      // Apartments share the hotel vertical (same business_type='hotel'
      // tenant record and management dashboard) rather than being a
      // distinct third vertical — so this points at the exact same page
      // as Hotels, not a separate apartment-specific one.
      href: hotelHref,
      enabled: true,
    },
  ] as const

  return (
    <div className="relative min-h-screen bg-white text-bd-ink antialiased">
      <MarketplaceNav />

      <main>
        {/* ── The homepage's slanted band; the three choices ride up over
               its edge as the search does on the homepage ── */}
        <PageHero
          id="list-heading"
          size="compact"
          title="List your property on Beddilo"
          lead="Reach guests and students looking for a place to stay, and run bookings, rooms and payments from one dashboard."
        >
          <h2 id="property-type-heading" className="sr-only">What would you like to list?</h2>
          <ul aria-labelledby="property-type-heading" className="grid gap-3 sm:grid-cols-3 sm:gap-5">
            {OPTIONS.map((opt) => {
              const Icon = opt.icon
              const card = (
                <div className="flex h-full items-center gap-4 p-5 sm:flex-col sm:items-stretch sm:gap-0 sm:p-7">
                  <div className="min-w-0 flex-1 sm:flex-none">
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-5 w-5 shrink-0 text-bd-violet sm:h-6 sm:w-6" strokeWidth={1.8} aria-hidden="true" />
                      <span className="font-display text-[19px] font-bold tracking-[-0.02em] text-bd-ink sm:text-[22px]">{opt.label}</span>
                      {!opt.enabled && <span className="bd-badge">Coming soon</span>}
                    </span>
                    <p className="mt-1 text-[15px] leading-snug text-bd-slate sm:mt-2 sm:leading-relaxed">{opt.description}</p>
                  </div>
                  {opt.enabled && (
                    <span className="inline-flex shrink-0 items-center gap-2 text-[15px] font-semibold text-bd-violet sm:mt-auto sm:pt-8">
                      <span className="hidden sm:inline">Get started</span>
                      <ArrowRight className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                    </span>
                  )}
                </div>
              )

              return (
                <li key={opt.key}>
                  {opt.enabled && opt.href ? (
                    <Link
                      href={opt.href}
                      aria-label={`List ${opt.label.toLowerCase()} — get started`}
                      className="bd-card-link bd-float bd-focus group block h-full sm:min-h-[220px]"
                    >
                      {card}
                    </Link>
                  ) : (
                    <div className="bd-card bd-float h-full cursor-default opacity-70">{card}</div>
                  )}
                </li>
              )
            })}
          </ul>
        </PageHero>

        {/* ── How it works and what you get ── */}
        <section aria-labelledby="how-heading" className="mx-auto max-w-6xl px-5 pb-16 pt-14 sm:px-6 sm:pb-24 sm:pt-20">
          <div className="grid gap-12 lg:grid-cols-[1.25fr_1fr] lg:gap-20">
            <div>
              <h2 id="how-heading" className="bd-h2">How it works</h2>
              <ol className="mt-8 space-y-7">
                {steps(offer).map((step, i) => (
                  <li key={step.title} className="grid grid-cols-[40px_minmax(0,1fr)] gap-4">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-bd-lilac font-display text-[16px] font-bold text-bd-violet" aria-hidden="true">
                      {i + 1}
                    </span>
                    <div className="pt-1.5">
                      <h3 className="text-[17px] font-semibold text-bd-ink">{step.title}</h3>
                      <p className="mt-1 text-[15px] leading-relaxed text-bd-slate">{step.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="bd-panel self-start p-6 sm:p-8">
              <h2 className="bd-h3">What you get</h2>
              <ul className="mt-5 space-y-3.5">
                {ownerPoints(offer).map((point) => (
                  <li key={point} className="flex items-start gap-3 text-[15px] leading-snug text-bd-ink">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-bd-violet" strokeWidth={2.5} aria-hidden="true" />
                    {point}
                  </li>
                ))}
              </ul>
              <div className="mt-7 flex flex-col gap-3 border-t border-bd-ink/[0.08] pt-6">
                <Link href="/for-owners#pricing" className="bd-btn-secondary bd-btn-sm bd-focus self-start">
                  See plans and pricing
                </Link>
                <p className="text-[14px] text-bd-slate">
                  Already have an account?{' '}
                  <Link href="/login" className="bd-focus rounded-sm font-semibold text-bd-violet underline decoration-bd-violet/30 underline-offset-4 hover:decoration-bd-violet">
                    Sign in
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <MarketplaceFooter />
    </div>
  )
}

/* Each step is something the product does today (see /for-owners: the
   free trial with no card (90 days while founding seats last), CSV import, the listing on Beddilo). */
const steps = (offer: TrialOffer) => [
  { title: 'Choose your property type', body: 'Hostels, hotels or apartments. Hotels and apartments get hotel defaults: nightly billing and guest terms.' },
  { title: `Start your ${offer.trialDays}-day free trial`, body: offer.founding ? `Every Growth feature, no credit card needed. As one of our first ${FOUNDING_SEATS} owners you also get free setup and your price held for ${PRICE_LOCK_MONTHS} months.` : 'Every Growth feature, no credit card needed. Pick a plan only when you’re ready.' },
  { title: 'Add your rooms and prices', body: 'Set them up in the dashboard or import existing records from CSV, then take bookings and payments.' },
]

/* The same owner offer as on the homepage and /for-owners. */
const ownerPoints = (offer: TrialOffer) => [
  offer.founding ? `${freeForPhrase(offer)}: founding owner offer` : freeForPhrase(offer),
  'Mobile Money, card or bank transfer payments through Paystack',
  'Bookings, rooms and payments in one dashboard',
  'Your listing stays up after the trial',
]
