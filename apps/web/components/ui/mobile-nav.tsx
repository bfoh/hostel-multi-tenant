'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Phone navigation pieces: BottomTabBar (a left rail from 1024 px when
 * `rail`), MobileHeader and StickyActionBar.
 *
 *   <BottomTabBar items={[
 *     { href: '/portal', label: 'Home', icon: <Home/> , exact: true },
 *     { href: '/portal/payments', label: 'Payments', icon: <Wallet/>, badge: 2 },
 *     { label: 'More', icon: <Menu/>, onClick: openMore },
 *   ]} rail />
 *
 * Active item: brand-coloured icon and label with a 2 px indicator (top on
 * the bar, left on the rail). 24 px icons, 12 px labels, 56 px tall plus
 * the home-indicator safe area. The page needs bottom padding:
 * `pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))]` (or .mb-tabbar).
 */
export interface TabItem {
  label: string
  icon: React.ReactNode
  href?: string
  onClick?: () => void
  /** Only active on an exact path match */
  exact?: boolean
  /** Extra path prefixes that also make this tab active */
  match?: string[]
  badge?: number
  /** For buttons that open something (More sheet) */
  expanded?: boolean
  /** Shows as current when no other tab matches the page (More, on pages opened from its menu) */
  fallback?: boolean
}

function isActive(pathname: string, item: TabItem) {
  if (!item.href) return false
  const prefixes = [item.href, ...(item.match ?? [])]
  return prefixes.some((p) => (item.exact ? pathname === p : pathname === p || pathname.startsWith(p + '/')))
}

export function BottomTabBar({
  items,
  rail = false,
  className,
  'aria-label': ariaLabel = 'Main',
}: {
  items: TabItem[]
  /** Become a vertical left rail at ≥1024 px (guest portal). Otherwise hidden there. */
  rail?: boolean
  className?: string
  'aria-label'?: string
}) {
  const pathname = usePathname() ?? ''
  const anyActive = items.some((i) => isActive(pathname, i))
  return (
    <nav
      aria-label={ariaLabel}
      className={cn(
        'fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]',
        rail
          ? 'lg:inset-y-0 lg:left-0 lg:right-auto lg:w-[88px] lg:border-r lg:border-t-0 lg:bg-surface lg:pb-0 lg:pt-4'
          : 'lg:hidden',
        className,
      )}
    >
      <ul className={cn('mx-auto flex h-14 max-w-lg items-stretch', rail && 'lg:h-auto lg:flex-col lg:gap-1')}>
        {items.map((item) => {
          const active = isActive(pathname, item) || (Boolean(item.fallback) && !anyActive)
          const inner = (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  'absolute left-1/2 top-0 h-0.5 w-8 -translate-x-1/2 rounded-b-full bg-brand transition-opacity duration-fast',
                  rail && 'lg:left-0 lg:top-1/2 lg:h-8 lg:w-0.5 lg:-translate-y-1/2 lg:translate-x-0 lg:rounded-b-none lg:rounded-r-full',
                  active ? 'opacity-100' : 'opacity-0',
                )}
              />
              <span className="relative [&_svg]:size-6">
                {item.icon}
                {item.badge ? (
                  <span className="num absolute -top-1.5 left-[18px] flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-xs font-semibold leading-none text-white ring-2 ring-surface">
                    {item.badge > 9 ? '9+' : item.badge}
                    <span className="sr-only"> new</span>
                  </span>
                ) : null}
              </span>
              <span className="text-xs font-medium leading-4">{item.label}</span>
            </>
          )
          const cls = cn(
            // Inset focus ring: the bar's bottom edge would clip an outside one
            'relative flex h-full min-h-[44px] w-full flex-col items-center justify-center gap-0.5 transition-colors duration-fast focus-visible:outline-offset-[-2px]',
            rail && 'lg:h-16',
            active ? 'text-brand-text' : 'text-text-tertiary hover:text-text-primary',
          )
          return (
            <li key={item.label} className="flex-1">
              {item.href ? (
                <Link href={item.href} aria-current={active ? 'page' : undefined} className={cls}>
                  {inner}
                </Link>
              ) : (
                <button type="button" onClick={item.onClick} aria-expanded={item.expanded} aria-haspopup="dialog" aria-current={active ? 'page' : undefined} className={cls}>
                  {inner}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/**
 * MobileHeader — 56 px top bar for phone screens. `root` mode shows a
 * large title; `detail` mode shows a back link and a centred title.
 */
export function MobileHeader({
  title,
  back,
  actions,
  leading,
  className,
}: {
  title: React.ReactNode
  /** Back link (detail mode) */
  back?: { href: string; label?: string }
  actions?: React.ReactNode
  /** Replaces the back link, e.g. a menu button */
  leading?: React.ReactNode
  className?: string
}) {
  return (
    <header
      className={cn(
        'sticky top-0 z-30 border-b border-border bg-surface/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-surface/85',
        className,
      )}
    >
      <div className="relative flex h-14 items-center gap-2 px-2">
        {leading ??
          (back ? (
            <Link
              href={back.href}
              className="flex min-h-[44px] items-center gap-0.5 rounded-md pl-1 pr-2 text-[15px] font-medium text-brand-text"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
              <span className="max-w-[7rem] truncate">{back.label ?? 'Back'}</span>
            </Link>
          ) : null)}
        <h1
          className={cn(
            'min-w-0 truncate font-sans text-[17px] font-semibold text-text-primary',
            back ? 'pointer-events-none absolute inset-x-24 text-center' : 'flex-1 px-2',
          )}
        >
          {title}
        </h1>
        {actions && <div className="ml-auto flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
    </header>
  )
}

/**
 * StickyActionBar — the main action of a phone screen, pinned to the
 * bottom (above the tab bar when `aboveTabBar`). Desktop: renders inline.
 */
export function StickyActionBar({
  children,
  aboveTabBar = false,
  inlineOnDesktop = true,
  className,
}: {
  children: React.ReactNode
  aboveTabBar?: boolean
  inlineOnDesktop?: boolean
  className?: string
}) {
  return (
    <div
      data-sticky-footer=""
      className={cn(
        'fixed inset-x-0 z-30 flex items-center gap-2 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-surface/85 [&>*]:flex-1',
        aboveTabBar ? 'bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))]' : 'bottom-0 pb-[calc(0.75rem+env(safe-area-inset-bottom))]',
        inlineOnDesktop && 'lg:static lg:z-auto lg:mt-6 lg:justify-end lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none lg:[&>*]:flex-none',
        className,
      )}
    >
      {children}
    </div>
  )
}
