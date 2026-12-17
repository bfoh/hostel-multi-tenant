'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import type { User } from '@supabase/supabase-js'
import { ChevronDown, LogOut, UserRound, Menu } from 'lucide-react'

import { createClient } from '@/lib/supabase/client'
import { useTenant } from '@/components/providers/tenant-provider'
import { cn } from '@/lib/utils'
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

interface AppHeaderProps {
  user: User
  tenantRole?: string
  /** Opens the full menu (phone). Omit to hide the button. */
  onMenuClick?: () => void
  menuOpen?: boolean
}

const ROLE_LABEL: Record<string, string> = {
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
  const { tenantName } = useTenant()
  const page = pageLabelFor(pathname, tenantRole)

  return (
    <header
      className="sticky top-0 z-30 flex shrink-0 items-center gap-2 border-b border-border bg-surface/95 px-2 backdrop-blur supports-[backdrop-filter]:bg-surface/85 sm:px-4 lg:px-6"
      style={{ paddingTop: 'env(safe-area-inset-top)', height: 'calc(var(--header-h) + env(safe-area-inset-top))' }}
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
        <p className="truncate text-[15px] font-semibold text-text-primary lg:hidden">{tenantName || page?.label || ''}</p>
        <p className="hidden min-w-0 items-center gap-1.5 text-[13px] text-text-tertiary lg:flex">
          {page?.group && (
            <>
              <span className="truncate">{page.group}</span>
              <span aria-hidden="true" className="text-text-placeholder">/</span>
            </>
          )}
          <span className="truncate font-medium text-text-secondary">{page?.label ?? ''}</span>
        </p>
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
          className="flex h-11 shrink-0 items-center gap-2 rounded-md pl-1 pr-1.5 text-sm text-text-secondary transition-colors hover:bg-surface-sunken hover:text-text-primary data-[state=open]:bg-surface-sunken lg:h-9"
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
