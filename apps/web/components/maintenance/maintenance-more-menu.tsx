'use client'

import Link from 'next/link'
import { CalendarClock, Gauge, MoreHorizontal } from 'lucide-react'

import { IconButton } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

/** Phone header: the secondary maintenance pages, out of the way. */
export function MaintenanceMoreMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label="More maintenance pages" icon={<MoreHorizontal />} variant="secondary" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href="/maintenance/schedules"><CalendarClock />Preventive schedules</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/maintenance/meters"><Gauge />Meter readings</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
