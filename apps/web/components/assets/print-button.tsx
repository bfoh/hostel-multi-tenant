'use client'

import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useIsNativeApp } from '@/components/documents/document-link'

export function PrintButton({ block, variant = 'secondary' }: { block?: boolean; variant?: 'primary' | 'secondary' }) {
  // window.print() does nothing in the phone app.
  if (useIsNativeApp()) return <p className="text-[13px] text-text-tertiary print:hidden">Printing works from a computer. Open Beddilo in a browser there to print.</p>
  return (
    <Button variant={variant} block={block} leadingIcon={<Printer />} onClick={() => window.print()}>
      Print label
    </Button>
  )
}
