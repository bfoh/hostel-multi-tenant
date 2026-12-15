import Link from 'next/link'
import { ArrowRight, Check, ChevronDown, X } from 'lucide-react'

import { MarketplaceNav } from '@/components/marketplace/marketplace-nav'
import { MarketplaceFooter } from '@/components/marketplace/marketplace-footer'
import { PageHero } from '@/components/marketplace/page-hero'
import { CONTACT_EMAIL } from '@/lib/brand'
import { jsonLd as toJsonLd } from '@/lib/seo'

/* ──────────────────────────────────────────────────────────────────────────────
   Owners' comparison pages (/compare/*). Same "Studio" design as the
   homepage and /for-owners: the shared nav and footer, the slanted
   violet-to-peach band for the headline, a white pitch panel, framed
   cards, the plum band with peach markers for the reasons, and the violet
   owners' card to close. Violet for actions, Plum text, peach only with
   Plum text.
   ────────────────────────────────────────────────────────────────────────── */

export type CompareValue = boolean | 'manual' | 'partial' | 'addon' | string

export type CompareRow = {
  capability: string
  /** Leave out on every row to show Beddilo's column alone (no claims about the other product). */
  competitor?: CompareValue
  gh: CompareValue
  detail?: string
}

export type CompareShellProps = {
  competitorName: string
  competitorTagline: string
  /** Defaults to "Beddilo vs {competitorName}". */
  tableHeading?: string
  pageEyebrow: string
  pageHeadline: React.ReactNode
  pageSub: string
  ctaLabel?: string
  intro: React.ReactNode
  rows: CompareRow[]
  reasons: { title: string; body: string }[]
  faqs: { q: string; a: string }[]
  bottomLine: React.ReactNode
  jsonLd?: object
}

/** The owners' page sections, linked from the pitch panel. */
const OWNER_LINKS = [
  { label: 'Features', href: '/for-owners#features' },
  { label: 'Pricing', href: '/for-owners#pricing' },
  { label: 'FAQ', href: '/for-owners#faq' },
] as const

/* The intro is free-form copy (paragraphs, a list, bold words); there is
   no typography plugin, so its elements are styled here. List items carry
   the peach pill marker from the homepage. */
const INTRO_STYLES = [
  'space-y-5 text-[17px] leading-relaxed text-bd-slate sm:text-[18px]',
  '[&_strong]:font-semibold [&_strong]:text-bd-ink',
  '[&_ul]:space-y-3 [&_li]:relative [&_li]:pl-8',
  "[&_li]:before:absolute [&_li]:before:left-0 [&_li]:before:top-[0.68em] [&_li]:before:h-2 [&_li]:before:w-4 [&_li]:before:rounded-full [&_li]:before:bg-bd-peach [&_li]:before:content-['']",
].join(' ')

const REASON_COUNT: Record<number, string> = { 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven' }

export function CompareShell(props: CompareShellProps) {
  const {
    competitorName,
    competitorTagline,
    tableHeading = `Beddilo vs ${competitorName}`,
    pageEyebrow,
    pageHeadline,
    pageSub,
    ctaLabel = 'Start 30-day free trial',
    intro,
    rows,
    reasons,
    faqs,
    bottomLine,
    jsonLd,
  } = props
  const showCompetitor = rows.some((row) => row.competitor !== undefined)
  const tableCols = showCompetitor
    ? 'grid-cols-[minmax(0,1fr)_86px_60px] sm:grid-cols-[2fr_1fr_1fr]'
    : 'grid-cols-[minmax(0,1fr)_64px] sm:grid-cols-[3fr_1fr]'

  return (
    <div className="min-h-screen bg-white text-bd-ink antialiased">
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: toJsonLd(jsonLd) }}
        />
      )}

      <MarketplaceNav />

      <main>
        {/* ── HERO — headline on the band, the pitch on a white panel ── */}
        {/* Comparison headlines run long, so they set a step smaller on
            phones to stay on the violet part of the band. */}
        <PageHero
          id="compare-hero-heading"
          title={<span className="block text-[27px] leading-[1.05] sm:text-[1em] sm:leading-[1]">{pageHeadline}</span>}
        >
          <div className="rounded-[24px] bg-white p-5 shadow-[0_24px_48px_-20px_rgba(34,20,48,0.35),0_0_0_1px_rgba(34,20,48,0.06)] sm:p-8">
            <p className="flex items-center gap-2.5 text-[14px] font-semibold text-bd-ink">
              <span className="h-2 w-4 shrink-0 rounded-full bg-bd-peach" aria-hidden="true" />
              {pageEyebrow}
            </p>
            <p className="mt-3 max-w-3xl text-[17px] leading-relaxed text-bd-ink sm:text-[19px]">
              {pageSub}
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link href="/signup?plan=trial" className="bd-btn-primary bd-focus">
                {ctaLabel}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/for-owners#pricing" className="hide-in-app bd-btn-secondary bd-focus">
                See pricing
              </Link>
            </div>
            <nav aria-label="For property owners" className="mt-5 border-t border-bd-ink/[0.08] pt-4">
              <ul className="-ml-3 flex flex-wrap items-center gap-x-1 text-[14px] [&>li:first-child]:pl-3">
                <li className="w-full text-bd-slate sm:mr-2 sm:w-auto">Beddilo for owners:</li>
                {OWNER_LINKS.map((l) => (
                  <li key={l.label} className={l.href.endsWith('#pricing') ? 'hide-in-app' : undefined}>
                    <Link
                      href={l.href}
                      className="bd-focus inline-flex min-h-[44px] items-center rounded-full px-3 font-semibold text-bd-violet transition-colors hover:bg-bd-lilac"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </PageHero>

        {/* ── INTRO ─────────────────────────────────────────────── */}
        <section aria-label="Introduction" className="mx-auto max-w-3xl px-5 pt-14 sm:px-6 sm:pt-20">
          <div className={INTRO_STYLES}>{intro}</div>
        </section>

        {/* ── COMPARISON TABLE ─────────────────────────────────── */}
        <section
          id="compare"
          aria-labelledby="compare-heading"
          className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6 sm:py-24"
        >
          <div className="max-w-2xl px-1 sm:px-0">
            <h2 id="compare-heading" className="bd-h2">
              {tableHeading}
            </h2>
            <p className="mt-3 text-[17px] leading-relaxed text-bd-slate">{competitorTagline}</p>
          </div>

          <div className="bd-card mt-8 overflow-hidden sm:mt-10">
            <div
              className={`grid ${tableCols} items-center gap-3 bg-bd-lilac px-4 py-3.5 text-[13px] font-semibold text-bd-slate sm:px-6 sm:text-[14px]`}
            >
              <div>Capability</div>
              {showCompetitor && <div className="text-center">{competitorName}</div>}
              <div className="flex items-center justify-center gap-2 text-bd-ink">
                <span className="hidden h-2 w-4 shrink-0 rounded-full bg-bd-peach sm:block" aria-hidden="true" />
                Beddilo
              </div>
            </div>

            <ul className="divide-y divide-bd-ink/[0.08]">
              {rows.map((row) => (
                <li
                  key={row.capability}
                  className={`grid ${tableCols} items-start gap-3 px-4 py-4 sm:px-6`}
                >
                  <div className="min-w-0">
                    <p className="text-[15px] font-medium text-bd-ink">{row.capability}</p>
                    {row.detail && (
                      <p className="mt-1 text-[14px] leading-relaxed text-bd-slate">{row.detail}</p>
                    )}
                  </div>
                  {showCompetitor && (
                    <Cell value={row.competitor ?? false} label={competitorName} />
                  )}
                  <Cell value={row.gh} label="Beddilo" highlight />
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── REASONS — the plum band with peach markers ───────── */}
        <section aria-labelledby="reasons-heading" className="bg-bd-plum text-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1fr_2fr] lg:gap-16">
            <div>
              <p className="text-[14px] font-semibold text-white/70">Why hostels switch</p>
              <h2
                id="reasons-heading"
                className="mt-2 font-display text-[28px] font-bold leading-[1.05] tracking-[-0.035em] text-white sm:text-[40px]"
              >
                {REASON_COUNT[reasons.length] ?? reasons.length} reasons we win in Ghana.
              </h2>
            </div>
            <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {reasons.map((r) => (
                <div key={r.title}>
                  <dt className="flex items-start gap-2.5 text-[17px] font-semibold leading-snug text-white">
                    <span className="mt-[0.45em] h-2 w-4 shrink-0 rounded-full bg-bd-peach" aria-hidden="true" />
                    {r.title}
                  </dt>
                  <dd className="mt-1.5 pl-[26px] text-[15px] leading-relaxed text-white/75">{r.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ── FAQ ───────────────────────────────────────────────── */}
        <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:grid lg:grid-cols-[1fr_1.7fr] lg:gap-16">
            <div className="px-1 sm:px-0">
              <h2 id="faq-heading" className="bd-h2">
                {competitorName} questions, answered.
              </h2>
            </div>
            <div className="bd-card mt-8 divide-y divide-bd-ink/[0.08] lg:mt-0">
              {faqs.map((faq) => (
                <details key={faq.q} className="group">
                  <summary className="bd-focus flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 rounded-[24px] px-5 py-4 text-[16px] font-semibold text-bd-ink sm:px-6 [&::-webkit-details-marker]:hidden">
                    {faq.q}
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-bd-lilac text-bd-ink transition-colors group-open:bg-bd-violet group-open:text-white">
                      <ChevronDown
                        className="h-4 w-4 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
                        aria-hidden="true"
                      />
                    </span>
                  </summary>
                  <p className="px-5 pb-5 pr-14 text-[15px] leading-relaxed text-bd-slate sm:px-6 sm:pr-16">
                    {faq.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ── CLOSING CTA — the homepage's violet owners card ───── */}
        <section aria-labelledby="compare-cta-heading" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-24">
          <div className="relative overflow-hidden rounded-[28px] bg-bd-violet p-7 text-white sm:p-12 lg:flex lg:items-center lg:justify-between lg:gap-12">
            <div
              aria-hidden="true"
              className="absolute -bottom-32 -right-24 h-80 w-80 rounded-full bg-[radial-gradient(circle,#FDC58A_0%,transparent_68%)] opacity-40"
            />
            <h2
              id="compare-cta-heading"
              className="relative max-w-xl font-display text-[28px] font-bold leading-[1.08] tracking-[-0.035em] text-white sm:text-[40px]"
            >
              {bottomLine}
            </h2>
            <div className="relative mt-7 lg:mt-0 lg:shrink-0">
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link href="/signup?plan=trial" className="bd-btn-peach bd-focus-on-dark">
                  {ctaLabel} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a href={`mailto:${CONTACT_EMAIL.sales}`} className="bd-btn-on-dark bd-focus-on-dark">
                  Talk to sales
                </a>
              </div>
              <p className="mt-4 text-[13px] text-white/80">
                No credit card · 30-day free trial · Cancel anytime
              </p>
            </div>
          </div>
        </section>
      </main>

      <MarketplaceFooter />
    </div>
  )
}

/** One cell of the comparison: an icon or a short word, with its meaning
 *  spelled out for screen readers. */
function Cell({ value, label, highlight }: { value: CompareValue; label: string; highlight?: boolean }) {
  if (value === true) {
    return (
      <div className="text-center">
        <span
          className={`mx-auto flex h-7 w-7 items-center justify-center rounded-full ${highlight ? 'bg-bd-peach text-bd-ink' : 'bg-bd-lilac text-bd-slate'}`}
        >
          <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
        </span>
        <span className="sr-only">{label}: yes</span>
      </div>
    )
  }
  if (value === false) {
    return (
      <div className="text-center">
        <X className="mx-auto h-5 w-5 text-bd-ink/30" strokeWidth={2.5} aria-hidden="true" />
        <span className="sr-only">{label}: no</span>
      </div>
    )
  }
  if (value === 'manual' || value === 'partial' || value === 'addon') {
    const word = value === 'manual' ? 'Manual' : value === 'partial' ? 'Partial' : 'Add-on $'
    return <div className="text-center text-[13px] font-medium text-bd-slate">{word}</div>
  }
  return <div className="text-center text-[13px] text-bd-slate">{value}</div>
}
