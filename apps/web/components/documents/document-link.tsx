'use client'

import { forwardRef, useEffect, useState } from 'react'
import { DOCUMENT_ORIGIN, isAndroidApp, isNativeApp } from '@/lib/native/document-origin'

/** True inside the Beddilo phone app, where window.print() does nothing. */
export function useIsNativeApp(): boolean {
  const [native, setNative] = useState(false)
  useEffect(() => setNative(isNativeApp()), [])
  return native
}

/** A signed document address (lib/documents/link.ts), adjusted for the phone app. */
export function useDocumentHref(href: string): string {
  const [resolved, setResolved] = useState(href)
  useEffect(() => {
    setResolved(href.startsWith('/') && isAndroidApp() ? `${DOCUMENT_ORIGIN}${href}` : href)
  }, [href])
  return resolved
}

/**
 * Opens a PDF in a new tab: a plain link, so no pop-up blocker stops it, and
 * in the phone apps it opens in the phone's browser.
 */
export const DocumentLink = forwardRef<HTMLAnchorElement, React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }>(
  function DocumentLink({ href, children, ...props }, ref) {
    const resolved = useDocumentHref(href)
    return (
      <a ref={ref} href={resolved} target="_blank" rel="noopener noreferrer" {...props}>
        {children}
      </a>
    )
  },
)
