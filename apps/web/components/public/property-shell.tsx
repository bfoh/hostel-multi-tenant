import type { ReactNode } from 'react'
import { PropertyTheme } from '@/components/ui/property-theme'
import { BeddiloMark } from '@/components/brand/beddilo-logo'

/**
 * The shared look of a property's own guest pages (decision 16): check-in,
 * food ordering, visit payments and the booking lookup portal. The
 * property leads: its logo (or initials on its own colour) and name at the
 * top, its colour on every action through the contrast-safe `--prop*`
 * tokens (falling back to Beddilo violet). Beddilo signs off quietly at
 * the bottom. White page, Plum text, no gradients.
 *
 *   <PropertyShell tenant={{ name, logo_url, primary_color }} title="Self check-in">
 *     …page content…
 *   </PropertyShell>
 *
 * Inside, use `prop-btn` for the main action, `prop-text` for links,
 * `prop-chip-on` / `bg-prop-soft` for selected states and `PropertyCard`
 * for framed sections.
 */
export function PropertyShell({
  tenant,
  title,
  description,
  actions,
  back,
  width = 'narrow',
  children,
  footer,
}: {
  tenant: { name: string; logo_url?: string | null; primary_color?: string | null }
  /** What this page is for: "Self check-in", "Today's menu", "Gym day pass". */
  title?: ReactNode
  description?: ReactNode
  /** Right side of the header (e.g. a call button). */
  actions?: ReactNode
  /** A back link above the header (e.g. "Back to menu"). */
  back?: ReactNode
  /** narrow = 560 px forms and receipts; wide = 720 px menus and the portal. */
  width?: 'narrow' | 'wide'
  children: ReactNode
  /** Replaces the default "Powered by Beddilo" line. */
  footer?: ReactNode
}) {
  const max = width === 'wide' ? 'max-w-3xl' : 'max-w-xl'
  return (
    <PropertyTheme color={tenant.primary_color}>
      <div className="flex min-h-screen flex-col bg-bd-lilac-50 text-bd-ink antialiased">
        {/* A thin rule in the property's colour: its presence without a gradient */}
        <div className="h-1 bg-prop" aria-hidden="true" />
        <header className="border-b border-bd-ink/[0.07] bg-white">
          <div className={`mx-auto ${max} px-4 pb-5 pt-4 sm:px-6 sm:pb-6 sm:pt-6`}>
            {back && <div className="-ml-2 mb-3">{back}</div>}
            <div className="flex items-center gap-3.5">
              <PropertyLogo name={tenant.name} logoUrl={tenant.logo_url} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium text-bd-slate">{tenant.name}</p>
                {title && (
                  <h1 className="truncate font-display text-[22px] font-bold leading-tight tracking-[-0.02em] text-bd-ink sm:text-[24px]">
                    {title}
                  </h1>
                )}
              </div>
              {actions && <div className="shrink-0">{actions}</div>}
            </div>
            {description && <p className="mt-3 text-[15px] leading-relaxed text-bd-slate">{description}</p>}
          </div>
        </header>

        <main className={`mx-auto w-full ${max} flex-1 px-4 pb-16 pt-5 sm:px-6 sm:pt-8`}>{children}</main>

        <footer className="border-t border-bd-ink/[0.07] bg-white">
          <div className={`mx-auto ${max} px-4 py-5 sm:px-6`}>
            {footer ?? (
              <p className="flex items-center gap-2 text-[13px] text-bd-slate">
                <BeddiloMark className="h-5 w-5" variant="small" title="" />
                <span>
                  {tenant.name} · Powered by <span className="font-semibold text-bd-ink">Beddilo</span>
                </span>
              </p>
            )}
          </div>
        </footer>
      </div>
    </PropertyTheme>
  )
}

/** The property's logo on white, or its initial on its own colour. */
export function PropertyLogo({ name, logoUrl, size = 'md' }: { name: string; logoUrl?: string | null; size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'h-10 w-10 rounded-xl text-[17px]' : 'h-12 w-12 rounded-2xl text-[20px]'
  if (logoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={logoUrl} alt="" className={`${box} shrink-0 bg-white object-contain p-1 ring-1 ring-bd-ink/10`} />
    )
  }
  return (
    <span aria-hidden="true" className={`${box} flex shrink-0 items-center justify-center bg-prop font-display font-bold text-prop-ink`}>
      {initials(name)}
    </span>
  )
}

function initials(name: string) {
  const words = name.replace(/\b(hostel|hotel|lodge|apartments?|suites?|the)\b/gi, '').trim().split(/\s+/).filter(Boolean)
  const pick = (words.length ? words : name.split(/\s+/)).slice(0, 2)
  return pick.map((w) => w[0]?.toUpperCase() ?? '').join('') || name[0]?.toUpperCase() || '?'
}

/** A framed section on a property page. */
export function PropertyCard({ title, description, children, className = '' }: {
  title?: ReactNode
  description?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`rounded-[20px] bg-white p-5 ring-1 ring-bd-ink/[0.08] sm:p-6 ${className}`}>
      {title && <h2 className="font-display text-[18px] font-bold tracking-[-0.015em] text-bd-ink">{title}</h2>}
      {description && <p className="mt-1 text-[14px] leading-relaxed text-bd-slate">{description}</p>}
      <div className={title || description ? 'mt-4' : ''}>{children}</div>
    </section>
  )
}
