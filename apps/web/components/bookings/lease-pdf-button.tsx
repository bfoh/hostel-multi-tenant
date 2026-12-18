'use client'

import { useState } from 'react'
import { ScrollText } from 'lucide-react'
import { Button, type ButtonProps } from '@/components/ui/button'
import { toast } from '@/components/ui/toaster'

/** Fetches the booking's lease PDF and opens it in a new tab. */
export async function openLeasePdf(bookingId: string) {
  const res = await fetch(`/api/bookings/${bookingId}/lease`)
  if (!res.ok) throw new Error('Failed')
  const blob = await res.blob()
  window.open(URL.createObjectURL(blob), '_blank')
}

export function LeasePdfButton({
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
      await openLeasePdf(bookingId)
    } catch {
      toast.error('Couldn’t open the lease', 'Try again in a moment.')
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
      leadingIcon={<ScrollText aria-hidden="true" />}
      className={className}
    >
      Lease
    </Button>
  )
}
