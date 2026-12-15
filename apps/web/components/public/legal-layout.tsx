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
        <PageHero id="legal-heading" size="compact" title={title} lead={`Last updated: ${lastUpdated}`} />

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
