'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'

/**
 * "Copy" beside a code the guest needs later (check-in code, order
 * reference). Says "Copied" for two seconds; screen readers hear it.
 */
export function CopyTextButton({ text, label = 'Copy code', className = '' }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setCopied(true)
          window.setTimeout(() => setCopied(false), 2000)
        } catch {
          /* clipboard blocked: the code stays on screen to read */
        }
      }}
      className={`bd-btn-secondary bd-btn-sm prop-ring ${className}`}
    >
      {copied ? <Check className="h-4 w-4 text-prop-text" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
      <span aria-live="polite">{copied ? 'Copied' : label}</span>
    </button>
  )
}
