import { cn } from '@/lib/utils'

/**
 * Shared pieces of the owner and staff phone apps.
 *
 * MobileAppHeader — 56 px black bar (the dashboard sidebar colour, never the
 * property colour) with the property mark, name and the viewer's role.
 * Sign out lives on the More tab, not here.
 */
export function MobileAppHeader({
  name,
  logo,
  role,
}: {
  name: string
  logo?: string | null
  role: string
}) {
  return (
    <header className="sticky top-0 z-30 bg-sidebar-bg pt-[env(safe-area-inset-top)] text-white">
      <div className="mx-auto flex h-14 max-w-[640px] items-center gap-3 px-4">
        {logo ? (
          <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo} alt="" className="size-7 object-contain" />
          </span>
        ) : (
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-md bg-white/10 text-sm font-semibold text-white"
          >
            {name.charAt(0).toUpperCase()}
          </span>
        )}
        <p className="min-w-0 flex-1 truncate text-[15px] font-semibold leading-5">{name}</p>
        <span className="shrink-0 rounded-full border border-white/15 px-2.5 py-0.5 text-xs font-medium capitalize text-sidebar-text">
          {role}
        </span>
      </div>
    </header>
  )
}

/**
 * Keeps keyboard focus clear of the fixed bars (WCAG 2.4.11): anything
 * scrolled into view stops 8 px under the header and 16 px above the tab bar.
 * The tab bar shows at every width here, so toasts always sit above it.
 */
const SCROLL_PADDING = `html{scroll-padding-top:calc(3.5rem + env(safe-area-inset-top) + 8px);scroll-padding-bottom:calc(var(--tabbar-h, 3.5rem) + env(safe-area-inset-bottom) + 16px)}body{--toast-offset:calc(var(--tabbar-h, 3.5rem) + 1rem)}`

/** Classes for the owner and staff tab bar: opaque, so content never shows through. */
export const MOBILE_TABBAR_CLASS = 'bg-surface backdrop-blur-none supports-[backdrop-filter]:bg-surface lg:block'

/** Centred phone column with room for the tab bar. */
export function MobileMain({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="mx-auto w-full max-w-[640px] px-4 pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+2rem)] pt-5">
      <style>{SCROLL_PADDING}</style>
      {children}
    </main>
  )
}

/** Page title block: 24 px title, one quiet line under it, optional action. */
export function MobilePageTitle({
  title,
  description,
  action,
  className,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('mb-5 flex items-start justify-between gap-3', className)}>
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold leading-8 tracking-tight text-text-primary">{title}</h1>
        {description && <p className="mt-0.5 text-sm text-text-secondary">{description}</p>}
      </div>
      {/* Centred on the 32 px title line, whatever the button's height */}
      {action && <div className="flex h-8 shrink-0 items-center">{action}</div>}
    </div>
  )
}

/**
 * A titled list card for the phone apps. Same look as ListGroup, but the
 * heading sits flush with the card's outer edge (one gutter everywhere).
 * Children are <ListRow>s or <li>s.
 */
export function MobileGroup({
  title,
  description,
  action,
  children,
  className,
}: {
  title?: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn('flex flex-col gap-2', className)}>
      {(title || action) && (
        <div className="flex min-h-5 items-center justify-between gap-3">
          {title && <h2 className="text-[13px] font-semibold text-text-secondary">{title}</h2>}
          {action && <div className="-my-3 text-[13px]">{action}</div>}
        </div>
      )}
      <ul role="list" className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface">
        {children}
      </ul>
      {description && <p className="text-[13px] text-text-tertiary">{description}</p>}
    </section>
  )
}
