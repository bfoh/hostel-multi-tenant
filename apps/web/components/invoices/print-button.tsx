'use client'

import Link from 'next/link'
import { useIsNativeApp } from '@/components/documents/document-link'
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
  // window.print() does nothing in the phone app.
  if (useIsNativeApp()) return <p className="text-[13px] text-text-tertiary print:hidden">Printing works from a computer. Open Beddilo in a browser there to print.</p>
  return (
    <Button variant={variant} block={block} leadingIcon={<Printer />} onClick={() => window.print()} className="print:hidden">
      {label}
    </Button>
  )
}

/** "More" menu for an invoice: print and open the booking. */
export function InvoiceMoreMenu({ bookingId, label = 'More invoice actions' }: { bookingId: string; label?: string }) {
  // The phone app can't print; there, Download PDF opens the invoice in the
  // phone's browser, which prints and shares it.
  const native = useIsNativeApp()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label={label} icon={<MoreHorizontal />} variant="secondary" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {!native && (
          <DropdownMenuItem icon={<Printer />} onSelect={() => window.print()}>
            Print
          </DropdownMenuItem>
        )}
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
