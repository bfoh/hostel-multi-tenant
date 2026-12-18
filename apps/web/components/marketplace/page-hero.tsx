import type { ReactNode } from 'react'

/**
 * The homepage's slanted violet band (`.bd-band`, decision 15), for the top
 * of any Beddilo-branded page. White heading and lead sit on the band.
 *
 * The band's height follows its content, so it never covers what comes
 * after it. Anything passed as children (the search panel, a card) is
 * pulled up so it overlaps the band's slanted lower edge, as on the
 * homepage; the band reserves room for that overlap.
 *
 * size="compact" is for inner pages (search results, sign-up steps) where
 * the content should start high on a phone.
 */
export function PageHero({
  title,
  lead,
  eyebrow,
  id,
  size = 'full',
  children,
  className = '',
}: {
  title: ReactNode
  lead?: ReactNode
  /** Small line above the title (a breadcrumb or the kind of page). */
  eyebrow?: ReactNode
  /** id of the heading, for aria-labelledby on the section */
  id?: string
  size?: 'full' | 'compact'
  children?: ReactNode
  className?: string
}) {
  const compact = size === 'compact'
  const overlap = !!children
  // Slant height, and how far the children ride up over the band.
  const band = compact
    ? '[--bd-band-slant:28px] sm:[--bd-band-slant:48px]'
    : '[--bd-band-slant:36px] sm:[--bd-band-slant:72px]'
  const reserve = overlap
    ? compact
      ? 'pb-[calc(var(--bd-band-slant)+40px)] sm:pb-[calc(var(--bd-band-slant)+56px)]'
      : 'pb-[calc(var(--bd-band-slant)+48px)] sm:pb-[calc(var(--bd-band-slant)+72px)]'
    : ''
  const pull = compact ? '-mt-[calc(var(--bd-band-slant)+40px)] sm:-mt-[calc(var(--bd-band-slant)+56px)]' : '-mt-[calc(var(--bd-band-slant)+48px)] sm:-mt-[calc(var(--bd-band-slant)+72px)]'

  return (
    <section aria-labelledby={id} className={`relative ${band} ${className}`}>
      <div className={`bd-band ${reserve}`}>
        <div
          className={`mx-auto max-w-6xl px-4 sm:px-6 ${compact ? 'pt-6 sm:pt-10' : 'pt-8 sm:pt-16'} ${
            overlap ? (compact ? 'pb-6 sm:pb-8' : 'pb-7 sm:pb-12') : compact ? 'pb-4 sm:pb-6' : 'pb-6 sm:pb-10'
          }`}
        >
          {eyebrow && <div className="mb-2 text-[14px] font-medium text-white sm:mb-3">{eyebrow}</div>}
          <h1
            id={id}
            className={`max-w-3xl font-display font-bold tracking-[-0.035em] text-white [text-wrap:balance] ${
              compact ? 'text-[28px] leading-[1.08] sm:text-[44px]' : 'text-[34px] leading-[1.04] sm:text-[60px]'
            }`}
          >
            {title}
          </h1>
          {lead && (
            <div
              className={`mt-2 max-w-2xl leading-snug text-white [text-wrap:pretty] ${
                compact ? 'text-[16px] sm:mt-3 sm:text-[17px]' : 'text-[16px] sm:mt-4 sm:text-[19px]'
              }`}
            >
              {lead}
            </div>
          )}
        </div>
      </div>
      {overlap && (
        <div className={`relative z-10 mx-auto max-w-6xl px-4 sm:px-6 ${pull}`}>{children}</div>
      )}
    </section>
  )
}
