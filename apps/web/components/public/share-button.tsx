'use client'

import { useState } from 'react'
import { Share2, Check } from 'lucide-react'

/**
 * Uses the native share sheet where available (mobile browsers, the
 * Capacitor app), falling back to copying the link — never a dead button.
 */
export function ShareButton({ title, className }: { title: string; className?: string }) {
  const [copied, setCopied] = useState(false)

  async function handleShare() {
    const url = typeof window !== 'undefined' ? window.location.href : ''
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, url })
      } catch {
        // User cancelled the share sheet — not an error worth surfacing.
      }
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard blocked — silently no-op rather than throw in the UI.
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      className={`bd-focus flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-inset ring-bd-ink/15 transition-colors hover:bg-bd-lilac hover:ring-bd-ink/25 ${copied ? 'text-bd-violet' : 'text-bd-ink'} ${className ?? ''}`}
      aria-label={copied ? 'Link copied' : 'Share this property'}
      title={copied ? 'Link copied' : 'Share'}
    >
      {copied ? <Check className="h-[18px] w-[18px]" aria-hidden="true" /> : <Share2 className="h-[18px] w-[18px]" aria-hidden="true" />}
    </button>
  )
}
