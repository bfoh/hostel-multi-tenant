'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { User } from '@supabase/supabase-js'
import { ArrowLeft, Building2, CreditCard, LayoutDashboard, Store, Wallet } from 'lucide-react'

import { cn } from '@/lib/utils'
import { BeddiloMark } from '@/components/brand/beddilo-logo'
import { ConfirmProvider } from '@/components/ui/confirm-dialog'
import { BottomTabBar } from '@/components/ui/mobile-nav'
import { HeaderTrail, UserMenu } from './app-header'
import { HeaderCrumbsProvider } from '@/components/ui/header-crumbs'
import { SkipLink } from '@/components/ui/skip-link'

// One name per section on every screen size. "Plans" (property subscriptions)
// is short enough for five 78 px phone tabs; "Subscriptions" was not.
const ITEMS = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/tenants', label: 'Properties', icon: Building2 },
  { href: '/admin/subscriptions', label: 'Plans', icon: CreditCard },
  { href: '/admin/payouts', label: 'Payouts', icon: Wallet },
  { href: '/admin/marketplace', label: 'Marketplace', icon: Store },
]

/**
 * Platform-admin chrome on the same system as the owner app: black rail,
 * warm neutral content, teal accents. A small "Platform admin" tag makes
 * the context obvious without a red alarm bar. Phones get the same bottom
 * tab bar as the owner app (five sections, no hamburger).
 */
export function AdminShell({ user, children }: { user: User; children: React.ReactNode }) {
  const pathname = usePathname() ?? ''
  const isOn = (i: (typeof ITEMS)[number]) => (i.exact ? pathname === i.href : pathname === i.href || pathname.startsWith(i.href + '/'))
  const current = ITEMS.find(isOn)

  const nav = (
    <nav aria-label="Platform admin" className="flex flex-1 flex-col gap-px px-2.5 py-3">
      {ITEMS.map((i) => {
        const on = isOn(i)
        const Icon = i.icon
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={on ? 'page' : undefined}
            className={cn(
              'relative flex h-8 items-center gap-3 rounded-md px-2 text-[13px] transition-colors',
              // left bar is the only "you are here" marker (same as the owner app)
              on
                ? 'font-medium text-white before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-full before:bg-brand-on-dark'
                : 'text-sidebar-text hover:bg-sidebar-item-hover hover:text-white',
            )}
          >
            <Icon className={cn('size-4', on ? 'text-white' : 'text-sidebar-muted')} aria-hidden="true" />
            {i.label}
          </Link>
        )
      })}
      <div className="mt-auto border-t border-sidebar-border pt-2">
        <Link
          href="/dashboard"
          className="flex h-8 items-center gap-3 rounded-md px-2 text-[13px] text-sidebar-text transition-colors hover:bg-sidebar-item-hover hover:text-white"
        >
          <ArrowLeft className="size-4 text-sidebar-muted" aria-hidden="true" />
          Back to my property
        </Link>
      </div>
    </nav>
  )

  return (
    <ConfirmProvider>
      <HeaderCrumbsProvider>
      {/* data-app-shell: PageHeader hides its in-page trail on desktop, as the top bar shows it */}
      <div data-tabbar-shell data-app-shell className="app-ui flex h-[100dvh] overflow-hidden bg-background">
        <SkipLink />
        <aside className="sidebar on-dark hidden w-sidebar shrink-0 flex-col border-r border-sidebar-border bg-sidebar-bg lg:flex">
          <div className="flex h-12 shrink-0 items-center gap-2.5 border-b border-sidebar-border px-3">
            <BeddiloMark tone="paper" variant="small" title="" className="size-7" />
            <span className="text-sm font-semibold text-white">Beddilo</span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-medium text-sidebar-text">Platform admin</span>
          </div>
          {nav}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center gap-2 border-b border-border bg-surface px-3 sm:px-4 lg:px-6">
            {/* Phones: logo + section name; the sections live in the bottom tab bar */}
            <BeddiloMark tone="ink" variant="small" title="" className="size-7 lg:hidden" />
            <p className="min-w-0 flex-1 truncate text-[15px] font-semibold text-text-primary lg:hidden">{current?.label ?? 'Platform admin'}</p>
            <HeaderTrail
              className="hidden flex-1 lg:block"
              page={{
                group: 'Platform admin',
                label: current?.label ?? 'Overview',
                href: current && pathname !== current.href ? current.href : undefined,
              }}
            />
            <Link
              href="/dashboard"
              className="inline-flex h-11 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-text-secondary hover:bg-surface-sunken hover:text-text-primary lg:hidden"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              My property
            </Link>
            <UserMenu user={user} role="admin" />
          </header>
          <main id="main" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto focus:outline-none">
            <div className="mx-auto w-full max-w-[90rem] px-4 pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+1.5rem)] pt-5 sm:px-6 sm:pt-6 lg:px-8 lg:py-8">
              {children}
            </div>
          </main>
        </div>

        {/* Side padding so "Overview" and "Marketplace" never touch the screen edges */}
        <BottomTabBar
          className="px-1 lg:hidden"
          aria-label="Platform admin"
          items={ITEMS.map((i) => ({ href: i.href, label: i.label, icon: <i.icon />, exact: i.exact }))}
        />
      </div>
      </HeaderCrumbsProvider>
    </ConfirmProvider>
  )
}
