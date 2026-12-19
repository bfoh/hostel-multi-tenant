import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, CheckCircle2, ExternalLink, GraduationCap, MapPin } from 'lucide-react'
import { MarketplaceNav } from '@/components/marketplace/marketplace-nav'
import { MarketplaceFooter } from '@/components/marketplace/marketplace-footer'
import { PageHero } from '@/components/marketplace/page-hero'
import { StayCard } from '@/components/marketplace/stay-card'
import { searchListings } from '@/lib/directory'
import { SITE_URL } from '@/lib/brand'
import { DEFAULT_SHARE_IMAGE, INDEX, ORGANIZATION_ID, jsonLd } from '@/lib/seo'
import {
  CAMPUS_GUIDES, GUIDES_CHECKED, PERIOD_LABEL, formatCedis, guideBySlug, nearCampus, universityAndCity,
  type CampusGuide, type GuideProperty, type GuideSource,
} from '@/lib/campus-guides'

type Props = { params: Promise<{ slug: string }> }

export const dynamicParams = false
// The guide text is fixed; the "on Beddilo" listings refresh hourly.
export const revalidate = 3600

export function generateStaticParams() {
  return CAMPUS_GUIDES.map((g) => ({ slug: g.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = guideBySlug((await params).slug)
  if (!guide) return {}
  const url = `${SITE_URL}/guides/${guide.slug}`
  return {
    metadataBase: new URL(SITE_URL),
    title: { absolute: `${guide.title} — Beddilo` },
    description: guide.description,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      locale: 'en_GH',
      url,
      siteName: 'Beddilo',
      title: guide.title,
      description: guide.description,
      images: [DEFAULT_SHARE_IMAGE],
      modifiedTime: GUIDES_CHECKED,
    },
    twitter: { card: 'summary_large_image', title: guide.title, description: guide.description, images: [DEFAULT_SHARE_IMAGE] },
    robots: INDEX,
  }
}

const TIPS = [
  {
    title: 'Year or semester?',
    body: 'Hostels quote both, and a semester price looks half as big. Ask which one you are being quoted before you compare.',
  },
  {
    title: 'What the price includes',
    body: 'Ask about water, electricity (often a fixed quota, with extra units charged), hall or JCR dues, and any deposit, and whether the deposit comes back.',
  },
  {
    title: 'See it, then pay the hostel',
    body: 'Visit, or ask for a live video call, before paying. Pay into the hostel’s own bank account or a mobile money wallet in its name, never a person you met online, and keep the receipt.',
  },
  {
    title: 'Get the terms in writing',
    body: 'Move-in date, what happens if you leave early, and when the deposit is refunded. A receipt that names the room and the period helps if anything goes wrong.',
  },
]

function longDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

function shortDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

function SourceLink({ source }: { source: GuideSource | undefined }) {
  if (!source) return null
  return (
    <a
      href={source.url}
      target="_blank"
      rel="noopener noreferrer"
      className="bd-focus inline-flex items-center gap-1 rounded text-[13px] font-medium text-bd-slate underline decoration-bd-ink/25 underline-offset-4 hover:text-bd-ink hover:decoration-bd-ink"
    >
      Source: {source.publisher}, {shortDate(source.date)}
      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  )
}

function PropertyPrices({ property, source }: { property: GuideProperty; source: GuideSource | undefined }) {
  return (
    <article className="flex flex-col rounded-[24px] bg-white p-5 ring-1 ring-bd-ink/[0.08] sm:p-6">
      <h3 className="font-display text-[18px] font-bold leading-snug tracking-[-0.015em] text-bd-ink">{property.name}</h3>
      {property.where && (
        <p className="mt-1 flex items-start gap-1.5 text-[14px] text-bd-slate">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-bd-violet" aria-hidden="true" /> {property.where}
        </p>
      )}
      <dl className="mt-4 divide-y divide-bd-ink/[0.07] border-y border-bd-ink/[0.07]">
        {property.prices.map((p) => (
          <div key={p.room} className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="min-w-0 text-[15px] text-bd-ink">{p.room}</dt>
            <dd className="shrink-0 text-right">
              <span className="font-display text-[16px] font-bold tabular-nums text-bd-ink">{formatCedis(p.ghs)}</span>
              <span className={`block text-[12px] ${p.period === 'unstated' ? 'text-bd-slate/80 italic' : 'text-bd-slate'}`}>{PERIOD_LABEL[p.period]}</span>
            </dd>
          </div>
        ))}
      </dl>
      {property.note && <p className="mt-3 text-[14px] leading-relaxed text-bd-slate">{property.note}</p>}
      <div className="mt-auto pt-4"><SourceLink source={source} /></div>
    </article>
  )
}

function SectionHeading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="font-display text-[22px] font-bold leading-[1.15] tracking-[-0.025em] text-bd-ink sm:text-[28px]">
      {children}
    </h2>
  )
}

export default async function CampusGuidePage({ params }: Props) {
  const guide = guideBySlug((await params).slug)
  if (!guide) notFound()

  const sourceById = new Map(guide.sources.map((s) => [s.id, s]))
  // The guide stands on its own: if listings can't load, it shows without them.
  const listings = await searchListings({ businessType: 'hostel', limit: 1000, sort: 'featured' })
    .then((r) => r.listings)
    .catch(() => [])
  const nearby = listings.filter((l) => nearCampus(guide, l.address_city)).slice(0, 8)
  const related = guide.related.map(guideBySlug).filter((g): g is CampusGuide => !!g)

  const url = `${SITE_URL}/guides/${guide.slug}`
  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: guide.title,
    description: guide.description,
    url,
    mainEntityOfPage: url,
    dateModified: GUIDES_CHECKED,
    datePublished: GUIDES_CHECKED,
    inLanguage: 'en-GH',
    author: { '@id': ORGANIZATION_ID },
    publisher: { '@id': ORGANIZATION_ID },
    about: { '@type': 'CollegeOrUniversity', name: guide.university, address: { '@type': 'PostalAddress', addressLocality: guide.city, addressCountry: 'GH' } },
    citation: guide.sources.map((s) => s.url),
  }
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Beddilo', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'Student hostel guides', item: `${SITE_URL}/guides` },
      { '@type': 'ListItem', position: 3, name: `Hostels near ${guide.campus}`, item: url },
    ],
  }
  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: guide.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  }

  return (
    <div className="relative min-h-screen bg-white text-bd-ink antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(articleLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqLd) }} />
      <MarketplaceNav />

      <main>
        <PageHero
          id="guide-heading"
          size="compact"
          eyebrow={
            <nav aria-label="Breadcrumb">
              <ol className="flex flex-wrap items-center gap-x-1.5">
                <li><Link href="/" className="bd-focus rounded text-white/85 hover:text-white hover:underline">Home</Link></li>
                <li aria-hidden="true" className="text-white/60">/</li>
                <li><Link href="/guides" className="bd-focus rounded text-white/85 hover:text-white hover:underline">Student hostel guides</Link></li>
              </ol>
            </nav>
          }
          title={`Hostels near ${guide.campus}`}
          lead={guide.lead}
        />

        <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pb-24 sm:pt-10">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-bd-slate">
            <GraduationCap className="h-4 w-4 shrink-0 text-bd-violet" aria-hidden="true" />
            <span>{universityAndCity(guide)}</span>
            <span aria-hidden="true">·</span>
            <span>Prices checked <time dateTime={GUIDES_CHECKED}>{longDate(GUIDES_CHECKED)}</time> against the sources below</span>
          </p>

          {/* ── At a glance ── */}
          <section aria-labelledby="glance-heading" className="mt-6">
            <h2 id="glance-heading" className="sr-only">At a glance</h2>
            <dl className="grid gap-3 sm:grid-cols-3 sm:gap-4">
              {guide.glance.map((g) => (
                <div key={g.label} className="bd-panel p-5 sm:p-6">
                  <dt className="text-[14px] font-semibold text-bd-slate">{g.label}</dt>
                  <dd className="mt-1.5">
                    <span className="block font-display text-[28px] font-bold leading-none tracking-[-0.03em] tabular-nums text-bd-ink sm:text-[32px]">{g.value}</span>
                    <span className="mt-2 block text-[14px] leading-snug text-bd-slate">{g.detail}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-[14px] leading-relaxed text-bd-slate">
              Prices are per student. They change, and reports don’t always agree, so confirm with the hostel before you pay.
            </p>
          </section>

          {/* ── University halls ── */}
          <section aria-labelledby="official-heading" className="mt-12 sm:mt-16">
            <SectionHeading id="official-heading">University halls and hostels</SectionHeading>
            {'missing' in guide.official ? (
              <p className="mt-4 max-w-3xl rounded-[24px] bg-bd-lilac px-5 py-4 text-[15px] leading-relaxed text-bd-ink">{guide.official.missing}</p>
            ) : (
              <>
                <p className="mt-3 max-w-3xl text-[16px] leading-relaxed text-bd-slate">{guide.official.intro}</p>
                <ul className="mt-6 grid items-start gap-4 md:grid-cols-2">
                  {guide.official.rows.map((p) => (
                    <li key={p.name}><PropertyPrices property={p} source={sourceById.get(p.source)} /></li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {/* ── Private hostels ── */}
          <section aria-labelledby="private-heading" className="mt-12 sm:mt-16">
            <SectionHeading id="private-heading">Private hostels</SectionHeading>
            <p className="mt-3 max-w-3xl text-[16px] leading-relaxed text-bd-slate">
              {guide.private.intro}
              {guide.private.rows.length === 0 && related[0] && (
                <> <Link href={`/guides/${related[0].slug}`} className="bd-focus rounded font-semibold text-bd-violet-700 underline underline-offset-4">Hostels near {related[0].campus}</Link></>
              )}
            </p>
            {guide.private.rows.length > 0 && (
              <ul className="mt-6 grid items-start gap-4 md:grid-cols-2 lg:grid-cols-3">
                {guide.private.rows.map((p) => (
                  <li key={p.name}><PropertyPrices property={p} source={sourceById.get(p.source)} /></li>
                ))}
              </ul>
            )}
          </section>

          {/* ── Areas ── */}
          <section aria-labelledby="areas-heading" className="mt-12 sm:mt-16">
            <SectionHeading id="areas-heading">Where students live</SectionHeading>
            <ul className="mt-5 flex flex-wrap gap-2">
              {guide.areas.map((a) => (
                <li key={a} className="bd-chip h-10 pl-3 pr-4">
                  <MapPin className="h-3.5 w-3.5 text-bd-violet" aria-hidden="true" /> {a}
                </li>
              ))}
            </ul>
          </section>

          {/* ── On Beddilo ── */}
          <section aria-labelledby="beddilo-heading" className="mt-12 sm:mt-16">
            <SectionHeading id="beddilo-heading">Book near {guide.campus} on Beddilo</SectionHeading>
            {nearby.length > 0 ? (
              <>
                <p className="mt-3 max-w-3xl text-[16px] leading-relaxed text-bd-slate">
                  These hostels list their own rooms and prices on Beddilo, and you can book with no booking fee.
                </p>
                <ul className="mt-6 grid grid-cols-1 gap-x-3 gap-y-6 min-[380px]:grid-cols-2 sm:gap-x-5 lg:grid-cols-4">
                  {nearby.map((l, i) => <li key={l.slug}><StayCard listing={l} priority={i < 2} /></li>)}
                </ul>
              </>
            ) : (
              <div className="bd-panel mt-5 flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <p className="max-w-xl text-[15px] leading-relaxed text-bd-ink">
                  No hostels near {guide.campus} list on Beddilo yet. When they do, you’ll see their real rooms and prices here, and book with no booking fee.
                </p>
                <Link href="/hostels" className="bd-btn-secondary bd-focus shrink-0">
                  See all hostels <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            )}
          </section>

          {/* ── Before you pay ── */}
          <section aria-labelledby="tips-heading" className="mt-12 sm:mt-16">
            <SectionHeading id="tips-heading">Before you pay</SectionHeading>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {TIPS.map((t) => (
                <li key={t.title} className="flex gap-3 rounded-[24px] p-5 ring-1 ring-bd-ink/[0.08] sm:p-6">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-bd-violet" aria-hidden="true" />
                  <div>
                    <h3 className="font-display text-[17px] font-bold tracking-[-0.01em] text-bd-ink">{t.title}</h3>
                    <p className="mt-1 text-[15px] leading-relaxed text-bd-slate">{t.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* ── Questions ── */}
          <section aria-labelledby="faq-heading" className="mt-12 sm:mt-16">
            <SectionHeading id="faq-heading">Questions</SectionHeading>
            <div className="mt-5 max-w-3xl divide-y divide-bd-ink/10 border-y border-bd-ink/10">
              {guide.faqs.map((f) => (
                <details key={f.q} className="group py-1">
                  <summary className="bd-focus flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-4 rounded text-[16px] font-semibold text-bd-ink [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span aria-hidden="true" className="text-[22px] font-normal text-bd-violet transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="pb-4 pr-8 text-[15px] leading-relaxed text-bd-slate">{f.a}</p>
                </details>
              ))}
            </div>
          </section>

          {/* ── Sources ── */}
          <section aria-labelledby="sources-heading" className="mt-12 sm:mt-16">
            <SectionHeading id="sources-heading">Sources</SectionHeading>
            <ol className="mt-5 grid max-w-3xl list-decimal gap-3 pl-5 text-[15px] leading-relaxed text-bd-slate marker:text-bd-slate">
              {guide.sources.map((s) => (
                <li key={s.id}>
                  <span className="font-semibold text-bd-ink">{s.publisher}</span>, <a href={s.url} target="_blank" rel="noopener noreferrer" className="bd-focus rounded underline decoration-bd-ink/25 underline-offset-4 hover:text-bd-ink hover:decoration-bd-ink">{s.title}<span className="sr-only"> (opens in a new tab)</span></a>, {longDate(s.date)}.
                </li>
              ))}
            </ol>
            <p className="mt-4 max-w-3xl text-[14px] leading-relaxed text-bd-slate">
              Run a hostel near {guide.campus} and see something out of date? Email <a href="mailto:hello@beddilo.com" className="bd-focus rounded font-medium text-bd-ink underline underline-offset-4">hello@beddilo.com</a> with your current prices.
            </p>
          </section>

          {related.length > 0 && (
            <nav aria-labelledby="related-heading" className="mt-12 sm:mt-16">
              <h2 id="related-heading" className="text-[15px] font-semibold text-bd-slate">More student guides</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {related.map((g) => (
                  <li key={g.slug}>
                    <Link href={`/guides/${g.slug}`} className="bd-chip bd-focus h-11 px-4">Hostels near {g.campus}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          <div className="mt-12 flex flex-col items-start gap-3 rounded-[24px] p-5 ring-1 ring-bd-ink/[0.08] sm:flex-row sm:items-center sm:justify-between sm:px-7">
            <p className="flex items-center gap-2.5 text-[15px] font-semibold text-bd-ink">
              <span className="h-2 w-4 shrink-0 rounded-full bg-bd-peach" aria-hidden="true" />
              Run a hostel near {guide.campus}?
            </p>
            <Link href="/list-your-property" className="bd-btn-peach bd-btn-sm bd-focus min-h-[44px]">
              List it on Beddilo <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </main>

      <MarketplaceFooter />
    </div>
  )
}
