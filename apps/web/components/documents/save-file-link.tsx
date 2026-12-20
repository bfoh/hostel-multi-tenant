'use client'

import { forwardRef } from 'react'
import { toast } from '@/components/ui/toaster'
import { isNativeApp } from '@/lib/native/document-origin'
import { saveFileFrom } from '@/lib/native/save-file'

/**
 * A download link that also works in the Beddilo phone apps, which ignore
 * the download attribute. In a browser it is a normal download link.
 */
export const SaveFileLink = forwardRef<
  HTMLAnchorElement,
  React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; filename: string }
>(function SaveFileLink({ href, filename, onClick, children, ...props }, ref) {
  return (
    <a
      ref={ref}
      href={href}
      download={filename}
      onClick={(e) => {
        onClick?.(e)
        if (e.defaultPrevented || !isNativeApp()) return
        e.preventDefault()
        saveFileFrom(href, filename).catch((err) =>
          toast.error('Download failed', err instanceof Error ? err.message : 'Try again in a moment.'),
        )
      }}
      {...props}
    >
      {children}
    </a>
  )
})
