'use client'

import { forwardRef, useEffect, useState } from 'react'

/**
 * The Android app opens Beddilo's own addresses inside itself, where a PDF
 * can't be shown. This address belongs to the same deployment but is not on
 * the app's list, so the app hands it to Chrome, which views and saves PDFs.
 * (The iPhone app sends every new-tab link to Safari, so it needs nothing.)
 */
const ANDROID_DOCUMENT_ORIGIN = process.env.NEXT_PUBLIC_DOCUMENT_ORIGIN ?? 'https://gh-hostels.vercel.app'

function isAndroidApp(): boolean {
  const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } }).Capacitor
  return !!cap?.isNativePlatform?.() && cap.getPlatform?.() === 'android'
}

/** True inside the Beddilo phone app, where window.print() does nothing. */
export function useIsNativeApp(): boolean {
  const [native, setNative] = useState(false)
  useEffect(() => {
    const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
    setNative(!!cap?.isNativePlatform?.())
  }, [])
  return native
}

/** A signed document address (lib/documents/link.ts), adjusted for the phone app. */
export function useDocumentHref(href: string): string {
  const [resolved, setResolved] = useState(href)
  useEffect(() => {
    setResolved(href.startsWith('/') && isAndroidApp() ? `${ANDROID_DOCUMENT_ORIGIN}${href}` : href)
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
