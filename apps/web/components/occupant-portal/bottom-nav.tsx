'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'
import {
  Home, Wallet, Wrench, MessageCircle, Menu,
  Bell, FileText, Utensils, UserRound, KeyRound, LogOut,
} from 'lucide-react'
import { BottomTabBar, type TabItem } from '@/components/ui/mobile-nav'
import { Sheet, BottomSheet } from '@/components/ui/sheet'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { PropertyTheme } from '@/components/ui/property-theme'
import { cn } from '@/lib/utils'

/**
 * Resident portal navigation: five tabs (decision 6). Everything else —
 * notices, receipts, food, profile, password, sign out — lives in the
 * "More" sheet, so every page stays one tap from anywhere.
 */
const MORE_PATHS = [
  '/occupant-portal/notices',
  '/occupant-portal/invoices',
  '/occupant-portal/food',
  '/occupant-portal/profile',
  '/occupant-portal/settings',
]

export function BottomNav({ foodEnabled = false, tenantColor }: { foodEnabled?: boolean; tenantColor?: string | null }) {
  const pathname = usePathname() ?? ''
  const [open, setOpen] = React.useState(false)
  const inMore = MORE_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'))
  // Inside a conversation (message thread or request detail) the composer
  // owns the bottom edge on phones, so the tabs step aside below 1024 px.
  // The report form has its own "Send request" bar, so it gets the same
  // treatment: one bar at the bottom, not two.
  const inThread = /^\/occupant-portal\/(messages|maintenance)\/[^/]+$/.test(pathname)

  // Close the sheet after navigating from it.
  React.useEffect(() => { setOpen(false) }, [pathname])

  const items: TabItem[] = [
    { href: '/occupant-portal', label: 'Home', icon: <Home />, exact: true },
    { href: '/occupant-portal/payments', label: 'Payments', icon: <Wallet /> },
    { href: '/occupant-portal/maintenance', label: 'Requests', icon: <Wrench /> },
    { href: '/occupant-portal/messages', label: 'Messages', icon: <MessageCircle /> },
    { label: 'More', icon: <Menu />, onClick: () => setOpen(true), expanded: open },
  ]

  return (
    <>
      <BottomTabBar items={items} rail aria-label="Resident portal" className={cn('bg-surface supports-[backdrop-filter]:bg-surface backdrop-blur-none', inThread && 'max-lg:hidden')} />
      {/* The "More" button has no href, so mark it when a More page is open. */}
      {inMore && (
        <style>{`nav[aria-label="Resident portal"] li:last-child button{color:rgb(var(--prop-text))}nav[aria-label="Resident portal"] li:last-child button>span:first-child{opacity:1}`}</style>
      )}

      <Sheet open={open} onOpenChange={setOpen}>
        <BottomSheet title="More" bare className="lg:inset-x-auto lg:bottom-6 lg:left-[100px] lg:w-[360px] lg:rounded-xl lg:border lg:border-border lg:pb-0">
          <PropertyTheme color={tenantColor}>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pb-4 pt-4">
              <ListGroup>
                <ListRow href="/occupant-portal/notices" leading={<Bell />} title="Notices" subtitle="Announcements from the property" />
                <ListRow href="/occupant-portal/invoices" leading={<FileText />} title="Receipts and invoices" />
                {foodEnabled && (
                  <ListRow href="/occupant-portal/food" leading={<Utensils />} title="Food" subtitle="Today’s menu and your orders" />
                )}
              </ListGroup>
              <ListGroup>
                <ListRow href="/occupant-portal/profile" leading={<UserRound />} title="Profile" subtitle="Your details, stays and help" />
                <ListRow href="/occupant-portal/settings/update-password" leading={<KeyRound />} title="Change password" />
              </ListGroup>
              <form action="/api/auth/signout" method="POST">
                <ul role="list" className="overflow-hidden rounded-lg border border-border bg-surface">
                  <li>
                    <button
                      type="submit"
                      className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left text-[15px] font-medium text-danger transition-colors duration-fast hover:bg-surface-raised active:bg-surface-sunken"
                    >
                      <LogOut className="size-5" aria-hidden="true" />
                      Sign out
                    </button>
                  </li>
                </ul>
              </form>
            </div>
          </PropertyTheme>
        </BottomSheet>
      </Sheet>
    </>
  )
}
