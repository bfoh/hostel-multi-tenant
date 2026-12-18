'use client'

import Link from 'next/link'
import { MoreHorizontal } from 'lucide-react'

import { IconButton } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export interface RowMenuItem {
  label: string
  icon?: React.ReactNode
  href?: string
  onSelect?: () => void
  tone?: 'default' | 'danger'
}

/**
 * The "…" menu at the end of a row. Rarely used or destructive actions
 * (Delete, Reopen) live here so rows don't carry red icons.
 */
export function RowMenu({ label, items, busy }: { label: string; items: RowMenuItem[]; busy?: boolean }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label={label} icon={<MoreHorizontal />} size="sm" variant="ghost" loading={busy} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {items.map((it) =>
          it.href ? (
            <DropdownMenuItem key={it.label} asChild tone={it.tone}>
              <Link href={it.href}>
                {it.icon}
                <span className="flex-1">{it.label}</span>
              </Link>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem key={it.label} icon={it.icon} tone={it.tone} onSelect={it.onSelect}>
              {it.label}
            </DropdownMenuItem>
          ),
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
