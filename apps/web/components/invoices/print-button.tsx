'use client'

import Link from 'next/link'
import { ExternalLink, MoreHorizontal, Printer } from 'lucide-react'
import { Button, IconButton } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export function PrintButton({
  block,
  variant = 'primary',
  label = 'Print or save as PDF',
}: {
  block?: boolean
  variant?: 'primary' | 'secondary'
  label?: string
}) {
  return (
    <Button variant={variant} block={block} leadingIcon={<Printer />} onClick={() => window.print()} className="print:hidden">
      {label}
    </Button>
  )
}

/** "More" menu for an invoice: print and open the booking. */
export function InvoiceMoreMenu({ bookingId, label = 'More invoice actions' }: { bookingId: string; label?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label={label} icon={<MoreHorizontal />} variant="secondary" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem icon={<Printer />} onSelect={() => window.print()}>
          Print
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/bookings/${bookingId}`}>
            <ExternalLink />
            <span className="flex-1">View booking</span>
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
