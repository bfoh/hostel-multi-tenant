'use client'

import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function PrintButton({ block, variant = 'secondary' }: { block?: boolean; variant?: 'primary' | 'secondary' }) {
  return (
    <Button variant={variant} block={block} leadingIcon={<Printer />} onClick={() => window.print()}>
      Print label
    </Button>
  )
}
