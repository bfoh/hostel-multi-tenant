import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, GraduationCap } from 'lucide-react'
import { MarketplaceNav } from '@/components/marketplace/marketplace-nav'
import { MarketplaceFooter } from '@/components/marketplace/marketplace-footer'
import { PageHero } from '@/components/marketplace/page-hero'
import { SITE_URL } from '@/lib/brand'
import { DEFAULT_SHARE_IMAGE, INDEX } from '@/lib/seo'
import { CAMPUS_GUIDES, universityAndCity } from '@/lib/campus-guides'

const TITLE = 'Student hostel prices near Ghana’s universities'
const DESCRIPTION = 'What students pay for halls and private hostels near KNUST, Legon, UCC and UPSA, from university fee schedules and published reports, with sources.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { absolute: `${TITLE} — Beddilo` },
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/guides` },
  openGraph: { type: 'website', locale: 'en_GH', url: `${SITE_URL}/guides`, siteName: 'Beddilo', title: TITLE, description: DESCRIPTION, images: [DEFAULT_SHARE_IMAGE] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: [DEFAULT_SHARE_IMAGE] },
  robots: INDEX,
}

export default function GuidesPage() {
  return (
    <div className="relative min-h-screen bg-white text-bd-ink antialiased">
      <MarketplaceNav />
      <main>
        <PageHero
          id="guides-heading"
          size="compact"
          title="Student hostel guides"
          lead="What a room costs near Ghana’s universities: hall fees from the universities’ own schedules and private hostel prices from published reports, each with its source."
        />
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 sm:pb-24 sm:pt-12">
          <ul className="grid gap-4 sm:grid-cols-2">
            {CAMPUS_GUIDES.map((g) => (
              <li key={g.slug}>
                <Link
                  href={`/guides/${g.slug}`}
                  className="bd-focus group flex h-full flex-col rounded-[24px] p-5 ring-1 ring-bd-ink/[0.08] transition-colors hover:bg-bd-lilac sm:p-7"
                >
                  <span className="flex items-center gap-2 text-[14px] font-medium text-bd-slate">
                    <GraduationCap className="h-4 w-4 text-bd-violet" aria-hidden="true" /> {universityAndCity(g)}
                  </span>
                  <span className="mt-2 font-display text-[24px] font-bold leading-tight tracking-[-0.025em] text-bd-ink">
                    Hostels near {g.campus}
                  </span>
                  <span className="mt-3 text-[15px] leading-relaxed text-bd-slate">{g.glance[0].label}: <strong className="font-semibold text-bd-ink">{g.glance[0].value}</strong> {g.glance[0].detail}</span>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-[15px] font-semibold text-bd-violet-700">
                    Read the guide <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </main>
      <MarketplaceFooter />
    </div>
  )
}
