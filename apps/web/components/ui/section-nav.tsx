'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'

/**
 * SectionNav and SettingsLayout — secondary navigation for areas with
 * many sub-pages (Settings, Accounting, Reports).
 *
 *   <SettingsLayout title="Settings" groups={[
 *     { label: 'Property', items: [{ href: '/settings/profile', label: 'Profile' }, …] },
 *     { label: 'Money', items: [{ href: '/settings/payouts', label: 'Payouts' }] },
 *   ]}>
 *     …page content…
 *   </SettingsLayout>
 *
 * ≥1024 px: a 220 px sticky rail of grouped links on the left.
 * Phones: a native select ("Jump to…") so it never pushes the content
 * down. Active = aria-current="page" + brand bar. The longest matching
 * href wins, so /settings and /settings/billing don't both light up.
 */
export interface SectionNavItem {
  href: string
  label: string
  icon?: React.ReactNode
  badge?: React.ReactNode
  /** Exact match only */
  exact?: boolean
}
export interface SectionNavGroup {
  label?: string
  items: SectionNavItem[]
}

function activeHref(pathname: string, groups: SectionNavGroup[]) {
  let best: string | null = null
  for (const g of groups)
    for (const i of g.items) {
      const hit = i.exact
        ? pathname === i.href
        : pathname === i.href || pathname.startsWith(i.href + '/')
      if (hit && (!best || i.href.length > best.length)) best = i.href
    }
  return best
}

export function SectionNav({
  groups,
  className,
  'aria-label': ariaLabel = 'Section',
  part = 'both',
  selectHiddenOn,
}: {
  groups: SectionNavGroup[]
  className?: string
  'aria-label'?: string
  /** 'select': only the phone "Jump to" select; 'rail': only the desktop rail */
  part?: 'both' | 'select' | 'rail'
  /** Paths where the phone select is left out (an index page that already lists every page) */
  selectHiddenOn?: string[]
}) {
  const pathname = usePathname() ?? ''
  const router = useRouter()
  const current = activeHref(pathname, groups)
  const selectId = React.useId()

  return (
    <>
      {/* Phone / tablet */}
      {part !== 'rail' && !selectHiddenOn?.includes(pathname) && (
        <div className={cn('lg:hidden', className)}>
          <label htmlFor={selectId} className="sr-only">
            {ariaLabel}
          </label>
          <select
            id={selectId}
            value={current ?? ''}
            onChange={(e) => router.push(e.target.value)}
            className="select-base h-11 font-medium"
          >
            {!current && <option value="">Choose a page…</option>}
            {groups.map((g, gi) =>
              g.label ? (
                <optgroup key={gi} label={g.label}>
                  {g.items.map((i) => (
                    <option key={i.href} value={i.href}>
                      {i.label}
                    </option>
                  ))}
                </optgroup>
              ) : (
                g.items.map((i) => (
                  <option key={i.href} value={i.href}>
                    {i.label}
                  </option>
                ))
              )
            )}
          </select>
        </div>
      )}

      {/* Desktop rail */}
      {part !== 'select' && (
        <nav aria-label={ariaLabel} className={cn('hidden lg:block', className)}>
          <div className="flex flex-col gap-5">
            {groups.map((g, gi) => (
              <div key={gi}>
                {g.label && (
                  <p className="text-text-tertiary mb-1 px-3 text-xs font-medium">{g.label}</p>
                )}
                <ul className="flex flex-col gap-px">
                  {g.items.map((i) => {
                    const on = i.href === current
                    return (
                      <li key={i.href}>
                        <Link
                          href={i.href}
                          aria-current={on ? 'page' : undefined}
                          className={cn(
                            'duration-fast relative flex h-8 items-center gap-2 rounded-md px-3 text-sm transition-colors [&_svg]:size-4 [&_svg]:shrink-0',
                            on
                              ? 'text-text-primary before:bg-brand font-medium before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-full'
                              : 'text-text-secondary hover:bg-surface-sunken hover:text-text-primary'
                          )}
                        >
                          {i.icon}
                          <span className="flex-1 truncate">{i.label}</span>
                          {i.badge}
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </div>
        </nav>
      )}
    </>
  )
}

export function SettingsLayout({
  title,
  description,
  groups,
  navLabel,
  width = 'form',
  children,
}: {
  title?: React.ReactNode
  description?: React.ReactNode
  groups: SectionNavGroup[]
  navLabel?: string
  /** form = 720 px content (default), wide = full width (tables) */
  width?: 'form' | 'wide'
  children: React.ReactNode
}) {
  return (
    <div className="w-full">
      {title && (
        <div className="mb-6">
          <h1 className="font-display text-text-primary text-xl font-semibold leading-7 tracking-[-0.015em] sm:text-2xl sm:leading-8">
            {title}
          </h1>
          {description && <p className="text-text-secondary mt-1 text-sm">{description}</p>}
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
        <SectionNav
          groups={groups}
          aria-label={navLabel ?? (typeof title === 'string' ? title : 'Section')}
          className="lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start"
        />
        <div className={cn('min-w-0', width === 'form' && 'max-w-form')}>{children}</div>
      </div>
    </div>
  )
}
