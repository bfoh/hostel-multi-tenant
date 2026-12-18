import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import { MarketplaceNav } from '@/components/marketplace/marketplace-nav'
import { MarketplaceFooter } from '@/components/marketplace/marketplace-footer'
import { formatDate } from '@/lib/format'

/**
 * The document layout for Beddilo's reading pages: Terms, Privacy, the
 * Connect API guide and account deletion (decision 15: a quiet plain
 * header rather than the slanted band). A lilac header with the title and
 * "Last updated", then one ~68-character reading column. When there are
 * three or more sections, a table of contents built from the `Section`
 * headings sits in a sticky left rail on desktop and in a collapsible
 * "On this page" list on phone.
 *
 * `children` is the body: use the exported Section / Bullets helpers.
 */
export function LegalLayout({
  title,
  eyebrow,
  lead,
  lastUpdated,
  children,
  id = 'doc-heading',
}: {
  title: ReactNode
  /** A short line above the title: "Legal", "Developers". */
  eyebrow?: ReactNode
  lead?: ReactNode
  /** ISO date (YYYY-MM-DD) of the last change. */
  lastUpdated?: string
  children: ReactNode
  id?: string
}) {
  const toc = Children.toArray(children)
    .filter((c): c is ReactElement<SectionProps> => isValidElement(c) && c.type === Section)
    .map((c) => ({ id: c.props.id ?? sectionId(c.props.heading), heading: c.props.heading }))
  const withToc = toc.length >= 3

  return (
    <div className="min-h-screen bg-white text-bd-ink antialiased">
      <MarketplaceNav />

      <main>
        <header aria-labelledby={id} className="border-b border-bd-ink/[0.07] bg-bd-lilac">
          <div className="mx-auto max-w-6xl px-5 pb-9 pt-9 sm:px-6 sm:pb-14 sm:pt-16">
            {eyebrow && (
              <p className="flex items-center gap-2.5 text-[14px] font-semibold text-bd-slate">
                <span className="h-2 w-4 shrink-0 rounded-full bg-bd-peach" aria-hidden="true" />
                {eyebrow}
              </p>
            )}
            <h1
              id={id}
              className="mt-3 max-w-3xl font-display text-[32px] font-bold leading-[1.05] tracking-[-0.035em] text-bd-ink [text-wrap:balance] sm:text-[48px]"
            >
              {title}
            </h1>
            {lead && (
              <div className="mt-3 max-w-2xl text-[17px] leading-relaxed text-bd-slate [text-wrap:pretty] sm:mt-4 sm:text-[19px]">
                {lead}
              </div>
            )}
            {lastUpdated && (
              <p className="mt-4 text-[14px] text-bd-slate sm:mt-5">
                Last updated <time dateTime={lastUpdated} className="font-semibold text-bd-ink">{formatDate(lastUpdated)}</time>
              </p>
            )}
          </div>
        </header>

        <div
          className={`mx-auto max-w-6xl px-5 pb-20 pt-8 sm:px-6 sm:pb-28 sm:pt-14 ${
            withToc ? 'lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16' : ''
          }`}
        >
          {withToc && (
            <>
              {/* Phone and tablet: a collapsible contents list */}
              <details className="bd-accordion mb-8 border-t lg:hidden">
                <summary className="bd-focus rounded-md">On this page</summary>
                <TocList items={toc} />
              </details>
              {/* Desktop: a sticky rail */}
              <nav aria-label="On this page" className="hidden lg:block">
                <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pb-6">
                  <p className="text-[14px] font-semibold text-bd-ink">On this page</p>
                  <TocList items={toc} />
                </div>
              </nav>
            </>
          )}

          <div className="max-w-[68ch] space-y-10 sm:space-y-12">{children}</div>
        </div>
      </main>

      <MarketplaceFooter />
    </div>
  )
}

function TocList({ items }: { items: { id: string; heading: string }[] }) {
  return (
    <ol className="mt-1 space-y-0.5 pb-3 lg:mt-3 lg:border-l lg:border-bd-ink/10">
      {items.map((t) => (
        <li key={t.id}>
          <a
            href={`#${t.id}`}
            className="bd-focus -ml-px flex min-h-[44px] items-center rounded-r-md border-l-2 border-transparent py-1.5 pl-3 text-[15px] leading-snug text-bd-slate transition-colors hover:border-bd-violet hover:text-bd-ink lg:min-h-0 lg:text-[14px]"
          >
            {t.heading}
          </a>
        </li>
      ))}
    </ol>
  )
}

/** "4. Accounts & eligibility" → "accounts-eligibility" */
export function sectionId(heading: string) {
  return heading
    .toLowerCase()
    .replace(/^\d+\.\s*/, '')
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

type SectionProps = { heading: string; id?: string; children: ReactNode }

/* The body is free-form copy: links, bold words, inline code and code
   blocks are styled here (there is no typography plugin). */
const PROSE = [
  'mt-3 space-y-4 text-[16px] leading-[1.7] text-bd-slate sm:mt-4',
  '[&_a:not([class*=bd-btn])]:rounded-sm [&_a:not([class*=bd-btn])]:font-semibold [&_a:not([class*=bd-btn])]:text-bd-violet [&_a:not([class*=bd-btn])]:underline [&_a:not([class*=bd-btn])]:decoration-bd-violet/30 [&_a:not([class*=bd-btn])]:underline-offset-4 hover:[&_a:not([class*=bd-btn])]:decoration-bd-violet',
  '[&_strong]:font-semibold [&_strong]:text-bd-ink',
  '[&_:not(pre)>code]:rounded-md [&_:not(pre)>code]:bg-bd-lilac [&_:not(pre)>code]:px-1.5 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[14px] [&_:not(pre)>code]:text-bd-ink',
].join(' ')

export function Section({ heading, id, children }: SectionProps) {
  const anchor = id ?? sectionId(heading)
  return (
    <section id={anchor} aria-labelledby={`${anchor}-h`} className="scroll-mt-24">
      <h2
        id={`${anchor}-h`}
        className="font-display text-[21px] font-bold leading-tight tracking-[-0.02em] text-bd-ink sm:text-[24px]"
      >
        {heading}
      </h2>
      <div className={PROSE}>{children}</div>
    </section>
  )
}

export function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="space-y-2.5">
      {items.map((it, i) => (
        <li key={i} className="relative pl-6">
          <span className="absolute left-0 top-[0.72em] h-1.5 w-1.5 rounded-full bg-bd-violet" aria-hidden="true" />
          {it}
        </li>
      ))}
    </ul>
  )
}
