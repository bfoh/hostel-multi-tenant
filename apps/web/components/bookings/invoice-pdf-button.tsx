'use client'

import { useState } from 'react'
import { FileText } from 'lucide-react'
import { Button, type ButtonProps } from '@/components/ui/button'
import { toast } from '@/components/ui/toaster'

/** Fetches the booking's invoice PDF and opens it in a new tab. */
export async function openInvoicePdf(bookingId: string) {
  const res = await fetch(`/api/bookings/${bookingId}/invoice`)
  if (!res.ok) throw new Error('Failed')
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  window.open(url, '_blank')
}

export function InvoicePdfButton({
  bookingId,
  variant = 'secondary',
  size = 'md',
  className,
}: {
  bookingId: string
  variant?: ButtonProps['variant']
  size?: ButtonProps['size']
  className?: string
}) {
  const [loading, setLoading] = useState(false)

  async function open() {
    setLoading(true)
    try {
      await openInvoicePdf(bookingId)
    } catch {
      toast.error('Couldn’t open the invoice', 'Try again in a moment.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button
      variant={variant}
      size={size}
      onClick={open}
      loading={loading}
      leadingIcon={<FileText aria-hidden="true" />}
      className={className}
    >
      Invoice
    </Button>
  )
}
