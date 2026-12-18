import Link from 'next/link'
import { ArrowRight, Check, Minus } from 'lucide-react'

import { MarketplaceNav } from '@/components/marketplace/marketplace-nav'
import { MarketplaceFooter } from '@/components/marketplace/marketplace-footer'
import { PageHero } from '@/components/marketplace/page-hero'
import { CONTACT_EMAIL } from '@/lib/brand'
import { jsonLd as toJsonLd } from '@/lib/seo'

/* ──────────────────────────────────────────────────────────────────────────────
   Owners' comparison pages (/compare/*). The shared nav and footer, the
   slanted violet band carrying the headline, pitch and actions, the
   argument beside an owners' panel, then the comparison (a real table
   when the page states the other product's side, else a checklist), the
   plum band of reasons, one accordion FAQ and the violet card to close.
   Violet for actions, Plum text, peach only with Plum text.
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
        {/* ── HERO — the slanted band carries the headline, the pitch and
               the two actions; nothing overlaps its edge ── */}
        <PageHero
          id="compare-hero-heading"
          eyebrow={pageEyebrow}
          title={<span className="block text-[28px] leading-[1.06] sm:text-[1em] sm:leading-[1.02]">{pageHeadline}</span>}
          lead={
            <>
              <p className="max-w-3xl">{pageSub}</p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link href="/signup?plan=trial" className="bd-btn-peach bd-focus-on-dark">
                  {ctaLabel}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link href="/for-owners#pricing" className="hide-in-app bd-btn-on-dark bd-focus-on-dark">
                  See pricing
                </Link>
              </div>
            </>
          }
        />

        {/* ── INTRO — the argument, with the owners' links alongside ── */}
        <section aria-label="Introduction" className="mx-auto max-w-6xl px-5 pt-12 sm:px-6 sm:pt-16">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-16">
            <div className={`max-w-[68ch] ${INTRO_STYLES}`}>{intro}</div>
            <aside aria-label="Beddilo for owners" className="lg:pt-1">
              <div className="bd-panel p-6 lg:sticky lg:top-24">
                <p className="font-display text-[18px] font-bold tracking-[-0.015em] text-bd-ink">Beddilo for owners</p>
                <p className="mt-1 text-[14px] leading-relaxed text-bd-slate">
                  No credit card · 30-day free trial · Cancel anytime
                </p>
                <nav aria-label="For property owners" className="mt-4">
                  <ul className="divide-y divide-bd-ink/[0.08] border-y border-bd-ink/[0.08]">
                    {OWNER_LINKS.map((l) => (
                      <li key={l.label} className={l.href.endsWith('#pricing') ? 'hide-in-app' : undefined}>
                        <Link
                          href={l.href}
                          className="bd-focus group flex min-h-[48px] items-center justify-between rounded-md text-[15px] font-semibold text-bd-ink hover:text-bd-violet"
                        >
                          {l.label}
                          <ArrowRight className="h-4 w-4 text-bd-slate transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-bd-violet motion-reduce:transition-none" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
                <Link href="/signup?plan=trial" className="bd-btn-primary bd-btn-sm bd-focus mt-5 w-full">
                  {ctaLabel}
                </Link>
              </div>
            </aside>
          </div>
        </section>

        {/* ── COMPARISON ─────────────────────────────────────────── */}
        <section
          id="compare"
          aria-labelledby="compare-heading"
          className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16 sm:px-6 sm:py-24"
        >
          <div className="max-w-2xl">
            <h2 id="compare-heading" className="bd-h2">
              {tableHeading}
            </h2>
            <p className="mt-3 text-[17px] leading-relaxed text-bd-slate">{competitorTagline}</p>
          </div>

          {showCompetitor ? (
            <CompareTable rows={rows} competitorName={competitorName} />
          ) : (
            /* Beddilo's column alone makes no claims about the other
               product, so it reads as a checklist, not a one-column table. */
            <ul className="mt-8 grid gap-x-12 border-t border-bd-ink/10 sm:mt-10 md:grid-cols-2">
              {rows.map((row) => (
                <li key={row.capability} className="flex gap-3.5 border-b border-bd-ink/10 py-5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-bd-violet text-white">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[16px] font-semibold leading-snug text-bd-ink">{row.capability}</p>
                    {row.detail && <p className="mt-1 text-[15px] leading-relaxed text-bd-slate">{row.detail}</p>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ── REASONS — the plum band with peach markers ───────── */}
        <section aria-labelledby="reasons-heading" className="bg-bd-plum text-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1fr_2fr] lg:gap-16">
            <div>
              <p className="text-[14px] font-semibold text-white/75">Why hostels switch</p>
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
                  <dd className="mt-1.5 pl-[26px] text-[15px] leading-relaxed text-white/80">{r.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ── FAQ ───────────────────────────────────────────────── */}
        <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-6 sm:py-24 lg:grid lg:grid-cols-[1fr_1.7fr] lg:gap-16">
            <h2 id="faq-heading" className="bd-h2">
              {competitorName} questions, answered.
            </h2>
            <div className="mt-8 border-t border-bd-ink/10 lg:mt-0">
              {faqs.map((faq) => (
                <details key={faq.q} className="bd-accordion">
                  <summary className="bd-focus rounded-md">{faq.q}</summary>
                  <p className="bd-accordion-body pr-8">{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ── CLOSING CTA — the violet owners' card ───────────────── */}
        <section aria-labelledby="compare-cta-heading" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-24">
          <div className="rounded-[28px] bg-bd-violet p-7 text-white sm:p-12 lg:flex lg:items-center lg:justify-between lg:gap-12">
            <h2
              id="compare-cta-heading"
              className="max-w-xl font-display text-[28px] font-bold leading-[1.08] tracking-[-0.035em] text-white sm:text-[40px]"
            >
              {bottomLine}
            </h2>
            <div className="mt-7 lg:mt-0 lg:shrink-0">
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link href="/signup?plan=trial" className="bd-btn-peach bd-focus-on-dark">
                  {ctaLabel} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a href={`mailto:${CONTACT_EMAIL.sales}`} className="bd-btn-on-dark bd-focus-on-dark">
                  Talk to sales
                </a>
              </div>
              <p className="mt-4 text-[14px] text-white/85">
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

/** A real comparison: capability, the other product, Beddilo. On phone the
 *  two value columns stay narrow beside the capability. */
function CompareTable({ rows, competitorName }: { rows: CompareRow[]; competitorName: string }) {
  const cols = 'grid-cols-[minmax(0,1fr)_76px_76px] sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]'
  return (
    <div className="mt-8 overflow-hidden rounded-[24px] ring-1 ring-bd-ink/[0.08] sm:mt-10">
      <div className={`grid ${cols} items-end border-b border-bd-ink/10 bg-white text-[13px] font-semibold leading-tight sm:text-[14px]`}>
        <div className="px-4 py-4 text-bd-slate sm:px-6">Capability</div>
        <div className="px-2 py-4 text-center text-bd-slate">{competitorName}</div>
        <div className="flex h-full items-end justify-center bg-bd-violet-50 px-2 py-4 text-center text-bd-violet-700">Beddilo</div>
      </div>
      <ul>
        {rows.map((row, i) => (
          <li key={row.capability} className={`grid ${cols} ${i > 0 ? 'border-t border-bd-ink/[0.08]' : ''}`}>
            <div className="min-w-0 px-4 py-4 sm:px-6">
              <p className="text-[15px] font-semibold leading-snug text-bd-ink">{row.capability}</p>
              {row.detail && <p className="mt-1 text-[14px] leading-relaxed text-bd-slate">{row.detail}</p>}
            </div>
            <div className="flex items-start justify-center px-2 py-4">
              <Cell value={row.competitor ?? false} label={competitorName} />
            </div>
            <div className="flex items-start justify-center bg-bd-violet-50 px-2 py-4">
              <Cell value={row.gh} label="Beddilo" highlight />
            </div>
          </li>
        ))}
      </ul>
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
          className={`mx-auto flex h-6 w-6 items-center justify-center rounded-full ${highlight ? 'bg-bd-violet text-white' : 'bg-bd-lilac text-bd-ink'}`}
        >
          <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
        </span>
        <span className="sr-only">{label}: yes</span>
      </div>
    )
  }
  if (value === false) {
    return (
      <div className="text-center">
        <Minus className="mx-auto h-5 w-5 text-bd-slate/70" strokeWidth={2.5} aria-hidden="true" />
        <span className="sr-only">{label}: no</span>
      </div>
    )
  }
  if (value === 'manual' || value === 'partial' || value === 'addon') {
    const word = value === 'manual' ? 'Manual' : value === 'partial' ? 'Partial' : 'Add-on $'
    return <div className="pt-0.5 text-center text-[13px] font-semibold text-bd-ink">{word}</div>
  }
  return <div className="pt-0.5 text-center text-[13px] leading-snug text-bd-ink">{value}</div>
}
