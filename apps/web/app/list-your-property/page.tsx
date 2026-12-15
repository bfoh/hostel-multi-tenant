import type { Metadata } from 'next'
import Link from 'next/link'
import { BedDouble, Building2, Home, ArrowRight } from 'lucide-react'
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
 * and both hotels and apartments fall back to /for-owners?type=hotel (the
 * same page — apartments have no distinct marketing content of their own
 * since they share the hotel vertical end to end). Hostels + hotels went
 * live 2026-09-25, apartments 2026-09-26.
 */
export default function ListYourPropertyPage() {
  const verticalDomainsLive = process.env.NEXT_PUBLIC_VERTICAL_DOMAINS_ENABLED === 'true'
  const rootDomain = bareRootDomain(process.env.NEXT_PUBLIC_APP_DOMAIN)
  const hostelHref = verticalDomainsLive ? `https://${verticalRootDomain(rootDomain, 'hostel')}` : '/for-owners'
  const hotelHref  = verticalDomainsLive ? `https://${verticalRootDomain(rootDomain, 'hotel')}`  : '/for-owners?type=hotel'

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
        {/* ── The homepage's slanted band; the chooser sits on a white
               panel that overlaps its edge, as the search does there ── */}
        <PageHero
          id="list-heading"
          size="compact"
          title="List your property on Beddilo"
          lead="Reach guests and students looking for a place to stay, and run bookings, rooms and payments from one dashboard."
        >
          <div className="rounded-[24px] bg-white p-4 shadow-[0_24px_48px_-20px_rgba(34,20,48,0.35),0_0_0_1px_rgba(34,20,48,0.06)] sm:p-7">
            <h2 id="property-type-heading" className="bd-h3 px-1 sm:px-0 sm:text-[22px]">
              What would you like to list?
            </h2>
            <ul aria-labelledby="property-type-heading" className="mt-4 grid gap-3 sm:mt-5 sm:grid-cols-3 sm:gap-4">
              {OPTIONS.map((opt) => {
                const Icon = opt.icon
                const card = (
                  <div className="flex h-full items-center gap-4 p-4 sm:flex-col sm:items-start sm:gap-0 sm:p-6">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-bd-lilac text-bd-violet transition-colors group-hover:bg-bd-violet-100 sm:h-14 sm:w-14">
                      <Icon className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={1.7} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1 sm:mt-5 sm:flex-none">
                      <span className="flex items-center gap-2">
                        <span className="font-display text-[18px] font-bold tracking-[-0.02em] text-bd-ink sm:text-[20px]">{opt.label}</span>
                        {!opt.enabled && (
                          <span className="rounded-full bg-bd-lilac px-2.5 py-0.5 text-[12px] font-semibold text-bd-slate">
                            Coming soon
                          </span>
                        )}
                      </span>
                      <p className="mt-0.5 text-[14px] leading-snug text-bd-slate sm:mt-1.5 sm:text-[15px] sm:leading-relaxed">{opt.description}</p>
                    </div>
                    {opt.enabled && (
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-[15px] font-semibold text-bd-violet sm:mt-auto sm:pt-5">
                        <span className="hidden sm:inline">Get started</span>
                        <span className="grid h-10 w-10 place-items-center rounded-full bg-bd-violet text-white transition-colors group-hover:bg-bd-violet-700 sm:h-auto sm:w-auto sm:bg-transparent sm:text-bd-violet sm:group-hover:bg-transparent">
                          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                        </span>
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
                        className="bd-card-link bd-focus group block h-full"
                      >
                        {card}
                      </Link>
                    ) : (
                      <div className="bd-card h-full cursor-default opacity-70">{card}</div>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        </PageHero>

        <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pb-24 sm:pt-8">
          <p className="flex items-center gap-2.5 px-1 text-[15px] text-bd-slate sm:px-0">
            <span className="h-2 w-4 shrink-0 rounded-full bg-bd-peach" aria-hidden="true" />
            <span>
              Already have an account?{' '}
              <Link href="/login" className="bd-focus rounded-sm font-semibold text-bd-violet underline decoration-bd-violet/30 underline-offset-4 hover:decoration-bd-violet">
                Sign in
              </Link>
            </span>
          </p>
        </div>
      </main>

      <MarketplaceFooter />
    </div>
  )
}
