import { MarketplaceNav } from '@/components/marketplace/marketplace-nav'
import { MarketplaceFooter } from '@/components/marketplace/marketplace-footer'
import { PageHero } from '@/components/marketplace/page-hero'

/**
 * Shared shell for public legal pages (Privacy, Terms), on the marketplace
 * nav/footer and the homepage's compact slanted band so they read as part
 * of the same site. One readable column on white. `children` is the legal
 * body — use the exported Section/Bullets helpers for consistent styling.
 */
export function LegalLayout({
  title,
  lastUpdated,
  children,
}: {
  title: string
  lastUpdated: string
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen bg-white text-bd-ink antialiased">
      <MarketplaceNav />

      <main>
        <PageHero id="legal-heading" size="compact" title={title} lead={`Last updated: ${lastUpdated}`}>
          {/* Template notice — remove once reviewed by counsel */}
          <div className="max-w-3xl rounded-[24px] bg-white p-5 text-[14px] leading-relaxed text-bd-ink shadow-[0_24px_48px_-20px_rgba(34,20,48,0.35),0_0_0_1px_rgba(34,20,48,0.06)] sm:p-6 sm:text-[15px]">
            <p className="flex items-center gap-2.5 font-semibold text-bd-ink">
              <span className="h-2 w-4 shrink-0 rounded-full bg-bd-peach" aria-hidden="true" />
              Template — review before launch.
            </p>
            <p className="mt-1.5 text-bd-slate">
              This is a starting draft. Replace the bracketed placeholders and have it reviewed by a
              qualified lawyer (Ghana Data Protection Act, 2012 / Act 843 and consumer law) before
              relying on it.
            </p>
          </div>
        </PageHero>

        <div className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:px-6 sm:pb-24 sm:pt-14">
          <div className="max-w-3xl space-y-9 px-1 sm:space-y-11 sm:px-0">{children}</div>
        </div>
      </main>

      <MarketplaceFooter />
    </div>
  )
}

export function Section({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-display text-[20px] font-bold leading-tight tracking-[-0.02em] text-bd-ink sm:text-[24px]">{heading}</h2>
      <div className="mt-3 space-y-3 text-[16px] leading-relaxed text-bd-slate [&_a]:rounded-sm [&_a]:font-semibold [&_a]:text-bd-violet [&_a]:underline [&_a]:decoration-bd-violet/30 [&_a]:underline-offset-4 hover:[&_a]:decoration-bd-violet [&_strong]:font-semibold [&_strong]:text-bd-ink">
        {children}
      </div>
    </section>
  )
}

export function Bullets({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="ml-5 list-disc space-y-2 marker:text-bd-violet">
      {items.map((it, i) => <li key={i}>{it}</li>)}
    </ul>
  )
}
