'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import type { User } from '@supabase/supabase-js'
import { ChevronDown, LogOut, UserRound, Menu } from 'lucide-react'

import { createClient } from '@/lib/supabase/client'
import { useTenant } from '@/components/providers/tenant-provider'
import { cn, initials } from '@/lib/utils'
import { Avatar } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { pageLabelFor } from './nav-config'
import { useHeaderCrumbs } from '@/components/ui/header-crumbs'

interface AppHeaderProps {
  user: User
  tenantRole?: string
  /** Opens the full menu (phone). Omit to hide the button. */
  onMenuClick?: () => void
  menuOpen?: boolean
}

export const ROLE_LABEL: Record<string, string> = {
  owner: 'Owner',
  manager: 'Manager',
  receptionist: 'Receptionist',
  housekeeper: 'Housekeeper',
  accountant: 'Accountant',
  security: 'Security',
  admin: 'Admin',
  staff: 'Staff',
}

/**
 * 48 px header. Left: where you are (group / page, from the nav map —
 * each page still has its own h1). Right: the user menu with My account
 * and a labelled Log out. No notifications bell (decision 4).
 *
 * The old light/dark toggle is gone: no ThemeProvider was ever mounted,
 * so it never changed anything (written up in notes/system.md).
 */
export function AppHeader({ user, tenantRole = 'staff', onMenuClick, menuOpen }: AppHeaderProps) {
  const pathname = usePathname() ?? ''
  const { tenantName, tenantLogo } = useTenant()
  const page = pageLabelFor(pathname, tenantRole)
  return (
    <header
      // Grows by the notch / status-bar inset in the store app and home-screen PWA (viewport-fit=cover)
      className="sticky top-0 z-30 flex h-[calc(var(--header-h)+env(safe-area-inset-top))] shrink-0 items-center gap-2 border-b border-border bg-surface px-2 pt-[env(safe-area-inset-top)] sm:px-4 lg:px-6"
    >
      {onMenuClick && (
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open menu"
          aria-expanded={menuOpen}
          aria-haspopup="dialog"
          className="flex size-11 shrink-0 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-sunken hover:text-text-primary lg:hidden"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
      )}

      {/* Phone: property name. Desktop: group › page. */}
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-2.5 lg:hidden">
          <HeaderMark name={tenantName} logo={tenantLogo} />
          <span className="truncate text-[15px] font-semibold text-text-primary">{tenantName || page?.label || ''}</span>
        </p>
        <HeaderTrail page={page} className="hidden lg:block" />
      </div>

      <UserMenu user={user} role={tenantRole} />
    </header>
  )
}

export function UserMenu({ user, role }: { user: User; role: string }) {
  const router = useRouter()
  const [loggingOut, setLoggingOut] = React.useState(false)
  const name = (user.user_metadata?.full_name as string | undefined) || user.email || 'Account'

  async function handleSignOut() {
    setLoggingOut(true)
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Account menu"
          className="flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-md pl-1 pr-1.5 text-sm text-text-secondary transition-colors hover:bg-surface-sunken hover:text-text-primary data-[state=open]:bg-surface-sunken lg:h-9"
        >
          <Avatar name={name} size="md" className="lg:size-7" />
          <span className="hidden max-w-[12rem] truncate font-medium text-text-primary xl:inline">{name}</span>
          <ChevronDown className="hidden size-4 text-text-tertiary sm:block" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="pb-2 pt-1.5">
          <span className="block truncate text-sm font-medium text-text-primary">{name}</span>
          <span className="block truncate text-xs font-normal text-text-tertiary">
            {user.email && name !== user.email ? `${user.email} · ` : ''}
            {ROLE_LABEL[role] ?? role}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/my-account" className={cn('flex items-center gap-2.5')}>
            <UserRound aria-hidden="true" />
            My account
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          icon={<LogOut aria-hidden="true" />}
          disabled={loggingOut}
          onSelect={(e) => {
            e.preventDefault()
            void handleSignOut()
          }}
        >
          {loggingOut ? 'Logging out…' : 'Log out'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * The desktop "you are here" trail: group / the page's registered
 * breadcrumbs (from <PageHeader breadcrumbs>), or the section label until
 * the page registers them. Used by the owner app and the admin shell.
 */
export function HeaderTrail({
  page,
  className,
}: {
  page: { label: string; group?: string; href?: string } | null
  className?: string
}) {
  const crumbs = useHeaderCrumbs()
  return (
    <nav aria-label="Breadcrumb" className={cn('min-w-0', className)}>
      <ol className="flex min-w-0 items-center gap-1.5 text-[13px] text-text-tertiary">
        {page?.group && (
          <li className="flex min-w-0 items-center gap-1.5">
            <span className="truncate">{page.group}</span>
            <span aria-hidden="true" className="text-text-placeholder">/</span>
          </li>
        )}
        {crumbs && crumbs.length > 0 ? (
          crumbs.map((c, i) => {
            const last = i === crumbs.length - 1
            return (
              <li key={i} className="flex min-w-0 items-center gap-1.5">
                {c.href && !last ? (
                  <Link href={c.href} className="truncate rounded-sm hover:text-text-primary hover:underline underline-offset-4">
                    {c.label}
                  </Link>
                ) : (
                  <span aria-current={last ? 'page' : undefined} className={cn('truncate', last && 'font-medium text-text-secondary')}>
                    {c.label}
                  </span>
                )}
                {!last && <span aria-hidden="true" className="text-text-placeholder">/</span>}
              </li>
            )
          })
        ) : (
          <li className="min-w-0">
            {/* Before the page registers its trail (or if it has none): on a sub-page the
                section name links back to the section; on the section itself it's the current page */}
            {page?.href ? (
              <Link href={page.href} className="truncate rounded-sm font-medium text-text-secondary hover:text-text-primary hover:underline underline-offset-4">
                {page.label}
              </Link>
            ) : (
              <span aria-current="page" className="truncate font-medium text-text-secondary">
                {page?.label ?? ''}
              </span>
            )}
          </li>
        )}
      </ol>
    </nav>
  )
}

/** Phone top bar: the property's logo, or its initials on the sidebar black. */
function HeaderMark({ name, logo }: { name: string | null; logo: string | null }) {
  if (!name && !logo) return null
  return (
    <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-md bg-sidebar-bg text-[11px] font-semibold text-white">
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className="size-7 object-cover" />
      ) : (
        initials(name ?? '')
      )}
    </span>
  )
}
