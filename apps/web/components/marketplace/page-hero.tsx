import type { ReactNode } from 'react'

/**
 * The homepage's slanted violet-to-peach band, for the top of any
 * Beddilo-branded page. White heading and lead sit on the band; anything
 * passed as children (a search panel, a card, buttons) follows and may
 * overlap the band's slanted edge.
 *
 * Peach only reaches the band's lower-right corner (behind the panel on
 * phones), so white text always sits on violet (4.9:1 or better).
 *
 * size="compact" is for inner pages (search results, legal, sign-up
 * steps) where the content should start high on a phone.
 */
export function PageHero({
  title,
  lead,
  id,
  size = 'full',
  children,
  className = '',
}: {
  title: ReactNode
  lead?: ReactNode
  /** id of the heading, for aria-labelledby on the section */
  id?: string
  size?: 'full' | 'compact'
  children?: ReactNode
  className?: string
}) {
  const compact = size === 'compact'
  return (
    <section aria-labelledby={id} className={`relative isolate ${className}`}>
      <div
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 -z-10 bg-[linear-gradient(165deg,#4F2FC6_0%,#6240E3_45%,#7553EA_78%,#FDC58A_100%)] sm:bg-[linear-gradient(115deg,#4F2FC6_0%,#6240E3_40%,#7553EA_72%,#FDC58A_100%)] [clip-path:polygon(0_0,100%_0,100%_72%,0_100%)] ${
          compact ? 'h-[190px] sm:h-[280px]' : 'h-[250px] sm:h-[420px]'
        }`}
      />
      <div className={`mx-auto max-w-6xl px-4 sm:px-6 ${compact ? 'pt-5 sm:pt-10' : 'pt-6 sm:pt-16'}`}>
        <h1
          id={id}
          className={`max-w-3xl px-1 font-display font-bold leading-[1] tracking-[-0.04em] text-white sm:px-0 ${
            compact ? 'text-[28px] sm:text-[44px]' : 'text-[32px] sm:text-[64px]'
          }`}
        >
          {title}
        </h1>
        {lead && (
          <p className={`mt-2 max-w-xl px-1 leading-snug text-white/85 sm:px-0 ${compact ? 'text-[15px] sm:mt-3 sm:text-[17px]' : 'text-[15px] sm:mt-4 sm:text-[19px]'}`}>
            {lead}
          </p>
        )}
        {children && <div className={compact ? 'mt-4 sm:mt-7' : 'mt-5 sm:mt-10'}>{children}</div>}
      </div>
    </section>
  )
}
