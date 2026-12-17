'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import type { User } from '@supabase/supabase-js'
import { ArrowLeft, Building2, CreditCard, LayoutDashboard, Menu, Store, Wallet, X } from 'lucide-react'

import { cn } from '@/lib/utils'
import { BeddiloMark } from '@/components/brand/beddilo-logo'
import { ConfirmProvider } from '@/components/ui/confirm-dialog'
import { UserMenu } from './app-header'

const ITEMS = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/tenants', label: 'Properties', icon: Building2 },
  { href: '/admin/subscriptions', label: 'Subscriptions', icon: CreditCard },
  { href: '/admin/payouts', label: 'Payouts', icon: Wallet },
  { href: '/admin/marketplace', label: 'Marketplace', icon: Store },
]

/**
 * Platform-admin chrome on the same system as the owner app: black rail,
 * warm neutral content, teal accents. A small "Platform admin" tag makes
 * the context obvious without a red alarm bar.
 */
export function AdminShell({ user, children }: { user: User; children: React.ReactNode }) {
  const pathname = usePathname() ?? ''
  const [open, setOpen] = React.useState(false)
  React.useEffect(() => setOpen(false), [pathname])

  const nav = (
    <nav aria-label="Platform admin" className="flex flex-1 flex-col gap-px px-2.5 py-3">
      {ITEMS.map((i) => {
        const on = i.exact ? pathname === i.href : pathname === i.href || pathname.startsWith(i.href + '/')
        const Icon = i.icon
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={on ? 'page' : undefined}
            className={cn(
              'relative flex h-11 items-center gap-3 rounded-md px-2 text-sm transition-colors lg:h-8 lg:text-[13px]',
              on
                ? 'bg-sidebar-item-active font-medium text-white before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-brand-on-dark'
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
          className="flex h-11 items-center gap-3 rounded-md px-2 text-sm text-sidebar-text transition-colors hover:bg-sidebar-item-hover hover:text-white lg:h-8 lg:text-[13px]"
        >
          <ArrowLeft className="size-4 text-sidebar-muted" aria-hidden="true" />
          Back to my property
        </Link>
      </div>
    </nav>
  )

  const brand = (
    <div className="flex h-12 shrink-0 items-center gap-2.5 border-b border-sidebar-border px-3">
      <BeddiloMark tone="light" variant="small" title="" className="size-7" />
      <span className="text-sm font-semibold text-white">Beddilo</span>
      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium text-sidebar-text">Platform admin</span>
    </div>
  )

  return (
    <ConfirmProvider>
      <div className="app-ui flex h-[100dvh] overflow-hidden bg-background">
        <aside className="sidebar on-dark hidden w-sidebar shrink-0 flex-col border-r border-sidebar-border bg-sidebar-bg lg:flex">
          {brand}
          {nav}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center gap-2 border-b border-border bg-surface px-2 sm:px-4 lg:px-6">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
              aria-expanded={open}
              className="flex size-11 items-center justify-center rounded-md text-text-secondary hover:bg-surface-sunken lg:hidden"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
            <p className="min-w-0 flex-1 truncate text-[13px] text-text-tertiary">
              <span className="font-medium text-text-secondary">Platform admin</span>
            </p>
            <UserMenu user={user} role="admin" />
          </header>
          <main className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-[90rem] px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">{children}</div>
          </main>
        </div>

        <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[rgb(10_10_9/0.5)] data-[state=open]:animate-in data-[state=open]:fade-in-0 lg:hidden" />
            <DialogPrimitive.Content
              aria-describedby={undefined}
              className="sidebar on-dark fixed inset-y-0 left-0 z-50 flex w-[85vw] max-w-[300px] flex-col bg-sidebar-bg pt-[env(safe-area-inset-top)] shadow-xl outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-left data-[state=open]:duration-200 lg:hidden"
            >
              <DialogPrimitive.Title className="sr-only">Platform admin menu</DialogPrimitive.Title>
              <div className="relative">
                {brand}
                <DialogPrimitive.Close aria-label="Close menu" className="absolute right-1 top-0.5 flex size-11 items-center justify-center rounded-md text-sidebar-text hover:text-white">
                  <X className="size-5" aria-hidden="true" />
                </DialogPrimitive.Close>
              </div>
              {nav}
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      </div>
    </ConfirmProvider>
  )
}
