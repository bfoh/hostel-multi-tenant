'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import type { User } from '@supabase/supabase-js'
import { BedDouble, CalendarCheck, HardHat, LayoutDashboard, Menu, MessageCircle, Shield, Sparkles, Users, X } from 'lucide-react'

import { AppSidebar } from './app-sidebar'
import { AppHeader } from './app-header'
import { cn } from '@/lib/utils'
import { HeaderCrumbsProvider } from '@/components/ui/header-crumbs'
import { BottomTabBar, type TabItem } from '@/components/ui/mobile-nav'
import { ConfirmProvider } from '@/components/ui/confirm-dialog'
import { TooltipProvider } from '@/components/ui/tooltip'
import { SkipLink } from '@/components/ui/skip-link'

interface AppShellProps {
  user: User
  tenantRole: string
  tenantId: string
  initialDraftCount: number
  initialEnquiryCount: number
  isImpersonating: boolean
  trialBanner?: React.ReactNode
  children: React.ReactNode
}

const COLLAPSE_KEY = 'bd.sidebar.collapsed'

function useIsDesktop() {
  // Only gates the phone menu sheet; the rail and tab bar are shown by CSS.
  // null until measured, so neither sidebar mounts live badges during SSR.
  const [desktop, setDesktop] = React.useState<boolean | null>(null)
  React.useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const on = () => setDesktop(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return desktop
}

/** Phone tab bar (decision 3): four places this role uses most + More. */
function tabsFor(role: string, openMore: () => void, moreOpen: boolean): TabItem[] {
  const home: TabItem = { href: '/dashboard', label: 'Home', icon: <LayoutDashboard />, exact: true }
  const messages: TabItem = { href: '/messages', label: 'Messages', icon: <MessageCircle /> }
  const more: TabItem = { label: 'More', icon: <Menu />, onClick: openMore, expanded: moreOpen, fallback: true }
  if (role === 'housekeeper')
    return [home, { href: '/housekeeping', label: 'Cleaning', icon: <Sparkles /> }, { href: '/maintenance', label: 'Repairs', icon: <HardHat /> }, messages, more]
  if (role === 'security')
    return [home, { href: '/security', label: 'Security', icon: <Shield /> }, { href: '/occupants', label: 'Occupants', icon: <Users /> }, messages, more]
  return [home, { href: '/bookings', label: 'Bookings', icon: <CalendarCheck /> }, { href: '/rooms', label: 'Rooms', icon: <BedDouble /> }, messages, more]
}

/**
 * Owner/staff app chrome.
 *
 * Desktop (≥1024): black sidebar rail (collapsible, remembered) + 48 px
 * header + content capped at 1440 px with 32 px padding.
 * Phone: 48 px header, bottom tab bar with More, and the full grouped menu
 * in a sheet (Radix Dialog: focus trapped, Escape closes, focus returns).
 *
 * The sidebar is rendered exactly once (rail on desktop, inside the sheet
 * on phones — kept mounted while closed) so the live badges keep one
 * realtime subscription each.
 */
export function AppShell({
  user,
  tenantRole,
  tenantId,
  initialDraftCount,
  initialEnquiryCount,
  isImpersonating,
  trialBanner,
  children,
}: AppShellProps) {
  const [menuOpen, setMenuOpen] = React.useState(false)
  const [collapsed, setCollapsed] = React.useState(false)
  const isDesktop = useIsDesktop()
  const pathname = usePathname()

  React.useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSE_KEY) === '1')
    } catch {
      /* ignore */
    }
  }, [])
  function onCollapsedChange(v: boolean) {
    setCollapsed(v)
    try {
      localStorage.setItem(COLLAPSE_KEY, v ? '1' : '0')
    } catch {
      /* ignore */
    }
  }

  // Close the menu on navigation and when growing to desktop.
  React.useEffect(() => setMenuOpen(false), [pathname])
  React.useEffect(() => {
    if (isDesktop) setMenuOpen(false)
  }, [isDesktop])

  const sidebarProps = { user, tenantRole, tenantId, initialDraftCount, initialEnquiryCount }

  return (
    <TooltipProvider delayDuration={300}>
      <ConfirmProvider>
        <HeaderCrumbsProvider>
        <div data-app-shell className="app-ui flex h-[100dvh] flex-col overflow-hidden bg-background">
          <SkipLink />
          {isImpersonating && (
            <div className="on-dark z-[60] flex shrink-0 items-center justify-between gap-3 bg-danger px-4 py-1.5 text-[13px] font-medium text-white" role="status">
              <span className="truncate">You&apos;re viewing this property as a platform admin</span>
              <a href="/api/admin/impersonate/clear" className="shrink-0 rounded px-1 underline underline-offset-2 hover:no-underline">
                Exit
              </a>
            </div>
          )}

          <div className="flex min-h-0 flex-1">
            {/* Rendered on the server for every size; CSS shows it from 1024 px
                (display:none also keeps it out of the accessibility tree on phones). */}
            <div className="hidden lg:flex">
              <AppSidebar
                {...sidebarProps}
                collapsed={collapsed}
                onCollapsedChange={onCollapsedChange}
                liveBadges={isDesktop === true}
              />
            </div>

            <div className="flex min-w-0 flex-1 flex-col">
              <AppHeader user={user} tenantRole={tenantRole} />
              <div className="min-h-0 flex-1 overflow-y-auto" id="app-scroll">
                {trialBanner}
                <main
                  id="main"
                  tabIndex={-1}
                  className="mx-auto w-full focus:outline-none max-w-[90rem] px-4 pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+1.5rem)] pt-5 sm:px-6 sm:pt-6 lg:px-8 lg:pb-10 lg:pt-8"
                >
                  {children}
                </main>
              </div>
            </div>
          </div>

          {/* Server-rendered so phones get the tab bar on first paint, not after hydration. */}
          <BottomTabBar
            className="lg:hidden"
            items={tabsFor(tenantRole, () => setMenuOpen(true), menuOpen)}
            aria-label="Quick navigation"
          />
          {isDesktop === false && (
            <>
              <DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
                {/* No forceMount: a mounted modal Content hides the rest of the page
                    (aria-hidden + pointer-events:none) even while closed. Radix
                    Presence keeps it mounted for the exit animation. */}
                <DialogPrimitive.Portal>
                  <DialogPrimitive.Overlay
                    className="fixed inset-0 z-50 bg-[rgb(10_10_9/0.5)] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0"
                  />
                  <DialogPrimitive.Content
                    aria-describedby={undefined}
                    className={cn(
                      'fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col overflow-hidden rounded-t-xl bg-sidebar-bg pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-xl outline-none',
                      'duration-200 ease-out data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom',
                    )}
                  >
                    <div className="flex shrink-0 items-center justify-between gap-3 border-b border-sidebar-border px-4 py-2">
                      <DialogPrimitive.Title className="font-sans text-[15px] font-semibold text-white">Menu</DialogPrimitive.Title>
                      <DialogPrimitive.Close
                        aria-label="Close menu"
                        className="on-dark flex size-11 items-center justify-center rounded-md text-sidebar-text hover:bg-sidebar-item-hover hover:text-white"
                      >
                        <X className="size-5" aria-hidden="true" />
                      </DialogPrimitive.Close>
                    </div>
                    <AppSidebar {...sidebarProps} variant="sheet" className="min-h-0 flex-1" />
                  </DialogPrimitive.Content>
                </DialogPrimitive.Portal>
              </DialogPrimitive.Root>
            </>
          )}
        </div>
        </HeaderCrumbsProvider>
      </ConfirmProvider>
    </TooltipProvider>
  )
}
